import React from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';
import { findItem, findRestaurant, inr, LABEL, Order, RESTAURANTS, RIDER_PAYOUT } from '../data';
import { RIDER_ME, useStore } from '../store';
import { C } from '../theme';
import { Badge, Btn, Card, H, Muted } from '../ui';

const Stat = ({ label, value }: { label: string; value: string }) => (
  <Card style={{ padding: 12, flex: 1, minWidth: 100 }}><Muted>{label}</Muted><H size={24}>{value}</H></Card>
);
const lineText = (o: Order) => o.items.map(l => `${l.qty} × ${findItem(l.id).name}`).join(', ');

export function RestaurantApp() {
  const st = useStore();
  const r = findRestaurant(st.myRestaurant);
  const orders = st.orders.filter(o => o.restaurantId === r.id).reverse();
  const live = orders.filter(o => o.status === 'placed' || o.status === 'accepted').length;
  const sales = orders.filter(o => o.status !== 'rejected').reduce((a, o) => a + o.subtotal, 0);
  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <H size={32}>Restaurant partner</H>
      <Muted style={{ marginTop: 6 }}>Signed in as (sample login, tap to switch)</Muted>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 8 }}>
        {RESTAURANTS.map(x => <Btn key={x.id} small title={x.name} onPress={() => st.setMyRestaurant(x.id)} style={x.id === r.id ? { backgroundColor: C.saffron, borderColor: C.saffron } : undefined} />)}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
        <Stat label="New and preparing" value={String(live)} /><Stat label="Orders" value={String(orders.length)} /><Stat label="Sales" value={inr(sales)} />
      </View>
      <H size={22} style={{ marginVertical: 8 }}>Orders</H>
      {!orders.length && <Muted style={{ textAlign: 'center', padding: 20 }}>No orders yet. Place one from the Customer app.</Muted>}
      {orders.map(o => (
        <Card key={o.id} style={{ padding: 14 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}><H size={17} style={{ flex: 1 }}>#{o.id} · {o.name}</H><Badge text={LABEL[o.status]} /></View>
          <Text style={{ marginVertical: 6, color: C.ink }}>{lineText(o)}</Text>
          {!!o.note && <Muted>Note: {o.note}</Muted>}
          <Muted>{o.time} · {inr(o.subtotal)}</Muted>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            {o.status === 'placed' && <><Btn primary title="Accept and cook" onPress={() => st.setStatus(o.id, 'accepted')} /><Btn title="Decline" onPress={() => st.setStatus(o.id, 'rejected')} /></>}
            {o.status === 'accepted' && <Btn primary title="Mark ready for pickup" onPress={() => st.setStatus(o.id, 'ready')} />}
          </View>
        </Card>
      ))}
      <H size={22} style={{ marginVertical: 8 }}>Menu availability</H>
      <Card style={{ padding: 14 }}>
        {r.menu.map(i => (
          <View key={i.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 }}>
            <Text style={{ flex: 1, color: C.ink, fontSize: 16 }}>{i.name}</Text>
            <Switch value={!st.soldOut.includes(i.id)} onValueChange={() => st.toggleSoldOut(i.id)} accessibilityLabel={`${i.name} available`} />
          </View>
        ))}
        <Muted style={{ fontSize: 12 }}>Switch a dish off to show it as sold out to customers.</Muted>
      </Card>
    </ScrollView>
  );
}

export function RiderApp() {
  const st = useStore();
  const pool = st.orders.filter(o => o.status === 'ready' && !o.rider);
  const mine = st.orders.filter(o => o.rider === RIDER_ME && o.status === 'picked');
  const done = st.orders.filter(o => o.rider === RIDER_ME && o.status === 'delivered');
  const Job = ({ o, children }: { o: Order; children: React.ReactNode }) => (
    <Card style={{ padding: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}><H size={17} style={{ flex: 1 }}>{findRestaurant(o.restaurantId).name} → {o.name}</H><Badge text={`${inr(RIDER_PAYOUT)} payout`} /></View>
      <Muted style={{ marginTop: 4 }}>Pickup: {findRestaurant(o.restaurantId).name}</Muted>
      <Muted>Drop: {o.address}</Muted>
      <Muted>#{o.id} · {o.pay === 'cod' ? `Collect cash ${inr(o.total)}` : 'Prepaid'}</Muted>
      <View style={{ marginTop: 10 }}>{children}</View>
    </Card>
  );
  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <H size={32}>Delivery partner</H>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 12 }}>
        <Switch value={st.riderOnline} onValueChange={st.setOnline} accessibilityLabel="Online" />
        <Text style={{ fontWeight: '600', color: C.ink }}>{st.riderOnline ? 'You are online and receiving orders' : 'You are offline'}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
        <Stat label="Deliveries" value={String(done.length)} /><Stat label="Earnings" value={inr(done.length * RIDER_PAYOUT)} /><Stat label="Waiting" value={String(pool.length)} />
      </View>
      <H size={22} style={{ marginVertical: 8 }}>Current delivery</H>
      {mine.length ? mine.map(o => <Job key={o.id} o={o}><Btn primary title="Mark delivered" onPress={() => st.setStatus(o.id, 'delivered')} /></Job>)
        : <Muted style={{ textAlign: 'center', padding: 16 }}>No active delivery.</Muted>}
      <H size={22} style={{ marginVertical: 8 }}>Available pickups</H>
      {!st.riderOnline ? <Muted style={{ textAlign: 'center', padding: 16 }}>Go online to see pickups.</Muted>
        : pool.length ? pool.map(o => <Job key={o.id} o={o}><Btn primary title="Accept and pick up" onPress={() => st.setStatus(o.id, 'picked', RIDER_ME)} /></Job>)
        : <Muted style={{ textAlign: 'center', padding: 16 }}>Nothing ready yet. Orders show here once a restaurant marks them ready.</Muted>}
      <Muted style={{ fontSize: 12 }}>Flat {inr(RIDER_PAYOUT)} payout per delivery is a placeholder.</Muted>
    </ScrollView>
  );
}
