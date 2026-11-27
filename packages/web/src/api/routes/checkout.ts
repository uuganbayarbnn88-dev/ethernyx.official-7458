import { createHash, randomBytes, randomInt } from 'node:crypto';
import { and, eq, isNull, lt, or, sql } from 'drizzle-orm';
import { ORPCError } from '@orpc/server';
import { z } from 'zod';
import { base } from '../__core/app';
import { db } from '../database';
import { notificationLimits, orders } from '../database/schema';
import { checkoutEmailConfigured, sendCheckoutNotice } from '../services/checkout-email';
import { products, deliveryFee } from '../../shared/checkout-catalog';
import { checkoutReceiptIdPattern } from '../../shared/checkout-reference';
import { instagramUsernamePattern } from '../../shared/checkout-instagram';

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const receipt = z.object({ id: z.string().regex(checkoutReceiptIdPattern), token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) });
const receiptMatch = ({ id, token }: z.infer<typeof receipt>) => and(eq(orders.id, id), eq(orders.receiptTokenHash, hashToken(token)));
async function receiptStatus(input: z.infer<typeof receipt>) {
  const [order] = await db.select({ notificationAcceptedAt: orders.notificationAcceptedAt })
    .from(orders).where(receiptMatch(input)).limit(1);
  if (!order) throw new ORPCError('NOT_FOUND');
  return { state: order.notificationAcceptedAt ? 'notified' : 'awaiting' } as const;
}

export const checkout = {
  create: base.input(z.object({
    phone: z.string().trim().regex(/^(?:\+976\s?)?\d{8}$/),
    address: z.string().trim().min(8).max(350),
    instagramUsername: z.string().trim().max(31).refine(value => !value || instagramUsernamePattern.test(value)).optional(),
    items: z.array(z.object({ id: z.string().max(24), quantity: z.number().int().min(1).max(20) })).min(1).max(products.length),
  })).handler(async ({ input }) => {
    // Do not ask buyers to transfer when the merchant notification is not configured.
    if (!checkoutEmailConfigured()) throw new ORPCError('SERVICE_UNAVAILABLE');
    if (new Set(input.items.map(item => item.id)).size !== input.items.length) throw new ORPCError('BAD_REQUEST');
    const items = input.items.map(item => {
      const product = products.find(p => p.id === item.id);
      if (!product) throw new ORPCError('BAD_REQUEST');
      return { name: product.name, quantity: item.quantity, unitPrice: product.price };
    });
    const total = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, deliveryFee);
    const token = randomBytes(32).toString('base64url');
    const receiptTokenHash = hashToken(token);
    const instagramUsername = input.instagramUsername?.replace(/^@/, '').toLowerCase() || null;
    // The database reserves each reference atomically, even during concurrent checkouts.
    for (let attempt = 0; attempt < 8; attempt++) {
      const id = String(randomInt(100_000, 1_000_000));
      const [order] = await db.insert(orders)
        .values({ id, receiptTokenHash, phone: input.phone, address: input.address, instagramUsername, items, total, createdAt: Date.now() })
        .onConflictDoNothing({ target: orders.id }).returning({ id: orders.id });
      if (order) return { id: order.id, total, token };
    }
    throw new ORPCError('SERVICE_UNAVAILABLE');
  }),
  status: base.input(receipt).handler(({ input }) => receiptStatus(input)),
  report: base.input(receipt).handler(async ({ input }) => {
    const current = await receiptStatus(input);
    if (current.state === 'notified') return current;
    if (!checkoutEmailConfigured()) throw new ORPCError('SERVICE_UNAVAILABLE');
    const where = receiptMatch(input);
    const now = Date.now();
    // Claim a short per-order lease so timeouts are retryable without parallel sends.
    const [order] = await db.update(orders).set({ transferReportedAt: now })
      .where(and(where, isNull(orders.notificationAcceptedAt),
        or(isNull(orders.transferReportedAt), lt(orders.transferReportedAt, now - 30_000))))
      .returning({ total: orders.total, phone: orders.phone, address: orders.address, instagramUsername: orders.instagramUsername, items: orders.items });
    if (!order) {
      const latest = await receiptStatus(input);
      if (latest.state === 'notified') return latest;
      throw new ORPCError('TOO_MANY_REQUESTS');
    }
    const bucket = Math.floor(now / 600_000);
    const allowed = await db.insert(notificationLimits).values({ bucket, attempts: 1 }).onConflictDoUpdate({
      target: notificationLimits.bucket,
      set: { attempts: sql`${notificationLimits.attempts} + 1` },
      where: lt(notificationLimits.attempts, 12),
    }).returning({ bucket: notificationLimits.bucket });
    if (!allowed.length) throw new ORPCError('TOO_MANY_REQUESTS');
    await db.delete(notificationLimits).where(lt(notificationLimits.bucket, bucket - 1));
    if (!await sendCheckoutNotice({ id: input.id, ...order })) throw new ORPCError('SERVICE_UNAVAILABLE');
    await db.update(orders).set({ notificationAcceptedAt: Date.now() }).where(where);
    return { state: 'notified' } as const;
  }),
};
