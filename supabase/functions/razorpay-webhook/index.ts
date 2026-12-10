// Razorpay calls this when a payment is captured, even if the customer closed the app mid-payment.
// Set it up in Razorpay Dashboard > Webhooks with events payment.captured and order.paid.
import { admin, env, hmacHex, safeEqual } from '../_shared/razorpay.ts';

Deno.serve(async req => {
  const raw = await req.text();
  const expected = await hmacHex(env('RAZORPAY_WEBHOOK_SECRET'), raw);
  if (!safeEqual(expected, req.headers.get('x-razorpay-signature') ?? '')) return new Response('bad signature', { status: 400 });

  const event = JSON.parse(raw);
  if (event.event === 'payment.captured' || event.event === 'order.paid') {
    const p = event.payload?.payment?.entity;
    if (p?.order_id) {
      const { error } = await admin().rpc('mark_order_paid', { p_razorpay_order_id: p.order_id, p_payment_id: p.id });
      if (error) { console.error(error); return new Response('db error', { status: 500 }); }
    }
  }
  return new Response('ok');
});
