// Creates a Razorpay order for one of the signed-in customer's ZEEMAN orders.
// The amount always comes from the database, never from the app.
import { admin, asUser, cors, env, json, razorpay } from '../_shared/razorpay.ts';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const { order_id } = await req.json();
    const user = asUser(req);
    const { data: auth } = await user.auth.getUser();
    if (!auth.user) return json({ error: 'Please sign in again' }, 401);

    // Row level security makes sure this is the caller's own order.
    const { data: order } = await user.from('orders').select('*').eq('id', order_id).single();
    if (!order) return json({ error: 'Order not found' }, 404);
    if (order.pay_method !== 'online' || order.status !== 'awaiting_payment' || order.payment_status === 'paid') {
      return json({ error: 'This order does not need payment' }, 400);
    }

    let rzpOrderId: string = order.razorpay_order_id;
    if (!rzpOrderId) {
      const rzp = await razorpay('/orders', {
        method: 'POST',
        body: JSON.stringify({ amount: order.total * 100, currency: 'INR', receipt: `zeeman-${order.id}`, notes: { zeeman_order_id: String(order.id) } }),
      });
      rzpOrderId = rzp.id;
      const { error } = await admin().from('orders').update({ razorpay_order_id: rzpOrderId }).eq('id', order.id);
      if (error) throw error;
    }
    return json({
      key_id: env('RAZORPAY_KEY_ID'), razorpay_order_id: rzpOrderId, amount: order.total * 100, currency: 'INR',
      prefill: { name: order.customer_name, contact: order.phone, email: auth.user.email ?? '' },
    });
  } catch (e) {
    console.error(e);
    return json({ error: e instanceof Error ? e.message : 'Payment could not be started' }, 500);
  }
});
