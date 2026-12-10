import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import { errText, supabase } from '../lib/supabase';
import { C } from '../theme';
import { Btn, ErrorText, H, Loading, Muted } from '../ui';

type Checkout = { key_id: string; razorpay_order_id: string; amount: number; currency: string; prefill: { name: string; contact: string; email: string } };

// Razorpay's standard checkout, shown inside the app. The result is checked on the server before the order counts as paid.
const page = (c: Checkout) => `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<script src="https://checkout.razorpay.com/v1/checkout.js"></script></head><body style="background:${C.bg}">
<script>
var send = function (m) { window.ReactNativeWebView.postMessage(JSON.stringify(m)); };
var options = ${JSON.stringify({
  key: c.key_id, amount: c.amount, currency: c.currency, order_id: c.razorpay_order_id, name: 'ZEEMAN',
  description: 'Food order', prefill: c.prefill, theme: { color: C.accent },
})};
options.handler = function (r) { send({ type: 'success', payload: r }); };
options.modal = { ondismiss: function () { send({ type: 'dismissed' }); } };
var rzp = new Razorpay(options);
rzp.on('payment.failed', function (r) { send({ type: 'failed', reason: (r.error && r.error.description) || 'Payment failed' }); });
rzp.open();
</script></body></html>`;

export default function PayScreen({ orderId, onDone }: { orderId: number; onDone: (paid: boolean, msg: string) => void }) {
  const [checkout, setCheckout] = useState<Checkout | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const start = async () => {
    setErr(null); setCheckout(null);
    const { data, error } = await supabase.functions.invoke('create-payment', { body: { order_id: orderId } });
    if (error || data?.error) setErr(data?.error ?? errText(error)); else setCheckout(data);
  };
  useEffect(() => { start(); }, [orderId]);

  const onMessage = async (raw: string) => {
    const m = JSON.parse(raw);
    if (m.type === 'success') {
      setVerifying(true);
      const { data, error } = await supabase.functions.invoke('verify-payment', { body: m.payload });
      setVerifying(false);
      if (error || data?.error) onDone(false, 'We could not confirm the payment yet. If money was taken, the order will update automatically within a few minutes.');
      else onDone(true, `Payment received. Order #${orderId} is on its way to the restaurant.`);
    } else if (m.type === 'dismissed') {
      onDone(false, 'Payment was not completed. You can pay from Your orders.');
    } else if (m.type === 'failed') {
      setErr(m.reason);
    }
  };

  if (err) return (
    <View style={{ padding: 16 }}>
      <H size={24}>Payment problem</H><ErrorText text={err} />
      <Btn primary title="Try again" onPress={start} style={{ marginTop: 8 }} />
      <Btn title="Pay later" onPress={() => onDone(false, 'You can finish paying from Your orders.')} style={{ marginTop: 8 }} />
    </View>
  );
  if (!checkout || verifying) return <View><Loading /><Muted style={{ textAlign: 'center' }}>{verifying ? 'Confirming your payment…' : 'Opening secure payment…'}</Muted></View>;

  return <WebView originWhitelist={['*']} source={{ html: page(checkout), baseUrl: 'https://checkout.razorpay.com' }} onMessage={e => onMessage(e.nativeEvent.data)} style={{ flex: 1, backgroundColor: C.bg }} />;
}
