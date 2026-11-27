const endpoint = 'https://api.resend.com/emails';
const emailConfig = () => {
  const { RESEND_API_KEY: key, CHECKOUT_EMAIL_FROM: from, CHECKOUT_NOTIFICATION_EMAIL: to } = process.env;
  return key?.trim() && from?.trim() && to && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) ? { key, from, to } : null;
};

export const checkoutEmailConfigured = () => Boolean(emailConfig());

type Notice = { id: string; total: number; phone: string; address: string; instagramUsername: string | null; items: { name: string; quantity: number }[] };

export async function sendCheckoutNotice({ id, total, phone, address, instagramUsername, items }: Notice) {
  const config = emailConfig();
  if (!config) return false;
  const { key, from, to } = config;
  try {
    const result = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': `checkout-gmail-v1/${id}` },
      body: JSON.stringify({
        from, to: [to], subject: `ETHERNYX — Шилжүүлэг хийсэн тухай: ${id}`,
        text: [
          'Худалдан авагч шилжүүлэг хийсэн гэж мэдэгдлээ. Энэ нь төлбөрийн баталгаа биш.',
          '', `Захиалга / гүйлгээний утга: ${id}`, `Тулгах дүн: ${total.toLocaleString('en-US')} ₮`,
          `Бараа: ${items.map(item => `${item.name} × ${item.quantity}`).join(', ')}`,
          '', `Холбоо барих утас: ${phone}`, `Хүргэлтийн хаяг: ${address}`,
          ...(instagramUsername ? [`Instagram (сэтгэгдэл авах): @${instagramUsername}`] : []),
          '', 'Хүргэлт гаргахаас өмнө банкны хуулга дээрх дүн болон гүйлгээний утгыг тулгана уу.',
        ].join('\n'),
      }),
      signal: AbortSignal.timeout(5000),
    });
    return result.ok;
  } catch { return false; }
}
