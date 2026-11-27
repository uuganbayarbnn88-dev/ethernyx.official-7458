import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const orders = sqliteTable('checkout_orders', {
  id: text().primaryKey(),
  phone: text().notNull(),
  address: text().notNull(),
  items: text({ mode: 'json' }).$type<{ name: string; quantity: number; unitPrice: number }[]>().notNull(),
  total: integer().notNull(),
  createdAt: integer().notNull(),
  paidAt: integer(),
  bankReference: text().unique(),
  receiptTokenHash: text(),
  transferReportedAt: integer(),
  notificationAcceptedAt: integer(),
  instagramUsername: text(),
});

export const loginLimits = sqliteTable('checkout_login_limits', {
  bucket: integer().primaryKey(),
  attempts: integer().notNull(),
});

export const notificationLimits = sqliteTable('checkout_notification_limits', {
  bucket: integer().primaryKey(),
  attempts: integer().notNull(),
});
