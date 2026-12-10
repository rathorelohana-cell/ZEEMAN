import React from 'react';
import { Alert, RefreshControl, ScrollView, Switch, Text, View } from 'react-native';
import { useAuth } from '../auth';
import { inr, linesText, Order } from '../data';
import { useLiveOrders } from '../hooks';
import { errText, supabase } from '../lib/supabase';
import { C } from '../theme';
import { Badge, Btn, Card, Empty, ErrorText, H, Loading, Muted } from '../ui';

export default function RiderApp() {
  const { profile, reloadProfile } = useAuth();
  const { orders, loading, error, reload } = useLiveOrders('rider');
  if (!profile) return <Loading />;
  const mine = orders.filter(o => o.rider_id === profile.id && o.status === 'picked');
  const pool = orders.filter(o => o.status === 'ready' && !o.rider_id);
  const done = orders.filter(o => o.rider_id === profile.id && o.status === 'delivered');
  const today = new Date().toDateString();
  const todayDone = done.filter(o => new Date(o.created_at).toDateString() === today);

  const setOnline = async (v: boolean) => {
    const { error: e } = await supabase.from('profiles').update({ is_online: v }).eq('id', profile.id);
    if (e) Alert.alert('Could not update', errText(e)); else reloadProfile();
  };
  const call = async (fn: string, o: Order) => {
    const { error: e } = await supabase.rpc(fn, { p_order_id: o.id });
    if (e) Alert.alert('Could not update', errText(e));
  };

  const Job = ({ o, children }: { o: Order; children?: React.ReactNode }) => (
    <Card style={{ padding: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}><H size={17} style={{ flex: 1 }}>{o.restaurants?.name} → {o.customer_name}</H><Badge text={`${inr(o.rider_payout)} payout`} /></View>
      <Text style={{ marginTop: 6, color: C.ink }}>Pickup: {o.restaurants?.address}{o.restaurants?.phone ? ` · ${o.restaurants.phone}` : ''}</Text>
      <Text style={{ color: C.ink }}>Drop: {o.address}{o.rider_id ? ` · ${o.phone}` : ''}</Text>
      <Muted>#{o.id} · {linesText(o)}</Muted>
      <Text style={{ fontWeight: '700', color: o.pay_method === 'cod' ? C.accent : C.ok, marginTop: 4 }}>{o.pay_method === 'cod' ? `Collect cash ${inr(o.total)}` : 'Prepaid, nothing to collect'}</Text>
      {children && <View style={{ marginTop: 10 }}>{children}</View>}
    </Card>
  );

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }} refreshControl={<RefreshControl refreshing={false} onRefresh={() => { reload(); reloadProfile(); }} />}>
      <H size={30}>Delivery partner</H>
      {!profile.is_verified && <Card style={{ padding: 12, backgroundColor: '#fff3cd', marginTop: 8 }}><Text style={{ color: C.ink }}>Your account is waiting for verification. You can look around, and you can take deliveries once ZEEMAN verifies your ID and licence.</Text></Card>}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 12 }}>
        <Switch value={profile.is_online} onValueChange={setOnline} accessibilityLabel="Online" />
        <Text style={{ fontWeight: '700', color: profile.is_online ? C.ok : C.muted }}>{profile.is_online ? 'Online and receiving orders' : 'Offline'}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Card style={{ padding: 12, flex: 1 }}><Muted>Today's trips</Muted><H size={24}>{todayDone.length}</H></Card>
        <Card style={{ padding: 12, flex: 1 }}><Muted>Today's earnings</Muted><H size={24}>{inr(todayDone.reduce((a, o) => a + o.rider_payout, 0))}</H></Card>
        <Card style={{ padding: 12, flex: 1 }}><Muted>All time</Muted><H size={24}>{inr(done.reduce((a, o) => a + o.rider_payout, 0))}</H></Card>
      </View>
      <ErrorText text={error} />
      <H size={22} style={{ marginVertical: 8 }}>Current delivery</H>
      {mine.length ? mine.map(o => <Job key={o.id} o={o}><Btn primary title={o.pay_method === 'cod' ? 'Cash collected, mark delivered' : 'Mark delivered'} onPress={() => call('rider_mark_delivered', o)} /></Job>)
        : <Empty text="No active delivery." />}
      <H size={22} style={{ marginVertical: 8 }}>Available pickups</H>
      {loading ? <Loading /> : !profile.is_online ? <Empty text="Go online to see pickups." />
        : pool.length ? pool.map(o => <Job key={o.id} o={o}><Btn primary disabled={!profile.is_verified || mine.length > 0} title={mine.length ? 'Finish your current delivery first' : 'Accept and pick up'} onPress={() => call('rider_accept_order', o)} /></Job>)
        : <Empty text="Nothing ready right now. New pickups appear here instantly." />}
    </ScrollView>
  );
}
