// Checks Razorpay's signature after checkout, then marks the order paid so the restaurant sees it.
import { admin, asUser, cors, env, hmacHex, json, safeEqual } from '../_shared/razorpay.ts';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json();
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) return json({ error: 'Missing payment details' }, 400);

    // The order must belong to the caller.
    const { data: order } = await asUser(req).from('orders').select('id').eq('razorpay_order_id', razorpay_order_id).single();
    if (!order) return json({ error: 'Order not found' }, 404);

    const expected = await hmacHex(env('RAZORPAY_KEY_SECRET'), `${razorpay_order_id}|${razorpay_payment_id}`);
    if (!safeEqual(expected, String(razorpay_signature))) return json({ error: 'Payment could not be verified' }, 400);

    const { data, error } = await admin().rpc('mark_order_paid', { p_razorpay_order_id: razorpay_order_id, p_payment_id: razorpay_payment_id });
    if (error) throw error;
    return json({ ok: true, order: data });
  } catch (e) {
    console.error(e);
    return json({ error: e instanceof Error ? e.message : 'Payment could not be verified' }, 500);
  }
});
