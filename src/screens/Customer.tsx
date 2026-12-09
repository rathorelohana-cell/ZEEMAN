import React, { useEffect, useMemo, useState } from 'react';
import { Alert, BackHandler, FlatList, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { findItem, findRestaurant, FREE_DELIVERY_OVER, FLOW, inr, LABEL, PayMethod, RESTAURANTS } from '../data';
import { useStore } from '../store';
import { C } from '../theme';
import { Badge, Btn, Card, H, Muted, Plate, s, Steps, VegMark } from '../ui';

type Route = { name: 'home' } | { name: 'menu'; id: string } | { name: 'checkout' } | { name: 'orders' };

export default function Customer() {
  const [stack, setStack] = useState<Route[]>([{ name: 'home' }]);
  const route = stack[stack.length - 1];
  const push = (r: Route) => setStack(p => [...p, r]);
  const back = () => setStack(p => (p.length > 1 ? p.slice(0, -1) : p));
  const reset = (r: Route) => setStack([{ name: 'home' }, ...(r.name === 'home' ? [] : [r])]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (stack.length > 1) { back(); return true; } return false; });
    return () => sub.remove();
  }, [stack.length]);
  const { bill } = useStore();
  return (
    <View style={{ flex: 1 }}>
      {route.name !== 'home' && <Pressable onPress={back} style={{ padding: 14 }} accessibilityRole="button"><Text style={{ color: '#b45309', fontWeight: '700', fontSize: 16 }}>← Back</Text></Pressable>}
      {route.name === 'home' && <Home open={id => push({ name: 'menu', id })} orders={() => push({ name: 'orders' })} />}
      {route.name === 'menu' && <Menu id={route.id} />}
      {route.name === 'checkout' && <Checkout done={() => reset({ name: 'orders' })} />}
      {route.name === 'orders' && <Orders />}
      {bill.count > 0 && route.name !== 'checkout' && (
        <View style={{ padding: 12, borderTopWidth: 1, borderColor: C.line, backgroundColor: C.card }}>
          <Btn primary title={`${bill.count} item${bill.count > 1 ? 's' : ''} · Checkout ${inr(bill.total)}`} onPress={() => push({ name: 'checkout' })} />
        </View>
      )}
    </View>
  );
}

function Home({ open, orders }: { open: (id: string) => void; orders: () => void }) {
  const st = useStore();
  const [q, setQ] = useState('');
  const [cu, setCu] = useState('All');
  const [vegOnly, setVegOnly] = useState(false);
  const cuisines = ['All', ...new Set(RESTAURANTS.map(r => r.cuisine))];
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return RESTAURANTS.filter(r => (cu === 'All' || r.cuisine === cu)
      && (!t || r.name.toLowerCase().includes(t) || r.cuisine.toLowerCase().includes(t) || r.menu.some(i => i.name.toLowerCase().includes(t)))
      && (!vegOnly || r.menu.some(i => i.veg)));
  }, [q, cu, vegOnly]);
  const active = st.orders.filter(o => o.status !== 'delivered' && o.status !== 'rejected').length;
  return (
    <FlatList
      data={list}
      keyExtractor={r => r.id}
      contentContainerStyle={{ padding: 16, paddingTop: 0 }}
      ListHeaderComponent={
        <View>
          <View style={{ backgroundColor: C.saffron, marginHorizontal: -16, padding: 16, paddingTop: 4, marginBottom: 12 }}>
            <H size={30}>Hungry? Dinner is a few taps away.</H>
            <TextInput value={q} onChangeText={setQ} placeholder="Search restaurants or dishes" placeholderTextColor={C.muted} style={[s.input, { borderWidth: 0, marginTop: 12 }]} accessibilityLabel="Search" />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Switch value={vegOnly} onValueChange={setVegOnly} accessibilityLabel="Veg only" /><Text style={{ fontWeight: '600', color: C.ink }}>Veg only</Text>
            </View>
          </View>
          {active > 0 && <Card style={{ padding: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontWeight: '700', color: C.ink }}>{active} order{active > 1 ? 's' : ''} in progress</Text>
            <Btn small primary title="Track" onPress={orders} />
          </Card>}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 12 }}>
            {cuisines.map(c => <Btn key={c} small title={c} onPress={() => setCu(c)} style={cu === c ? { backgroundColor: C.ink, borderColor: C.ink } : undefined} />)}
          </ScrollView>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <H size={22}>{list.length} restaurants near you</H>
            {st.orders.length > 0 && <Pressable onPress={orders}><Text style={{ color: '#b45309', fontWeight: '700' }}>My orders</Text></Pressable>}
          </View>
        </View>
      }
      ListEmptyComponent={<Muted style={{ textAlign: 'center', padding: 30 }}>No restaurants match. Try another search or cuisine.</Muted>}
      ListFooterComponent={<Muted style={{ fontSize: 12 }}>Sample restaurants, dishes and prices for the prototype.</Muted>}
      renderItem={({ item: r, index }) => (
        <Pressable onPress={() => open(r.id)} accessibilityRole="button" accessibilityLabel={r.name}>
          <Card>
            <Plate hue={r.hue} seed={index + 1} />
            <View style={{ padding: 12 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <H size={20} style={{ flex: 1 }}>{r.name}</H><Text style={s.rate}>{r.rating} ★</Text>
              </View>
              <Muted>{r.cuisine} · {r.eta} min · {inr(r.costForTwo)} for two</Muted>
            </View>
          </Card>
        </Pressable>
      )}
    />
  );
}

function Menu({ id }: { id: string }) {
  const r = findRestaurant(id);
  const st = useStore();
  const add = (iid: string, d: number) => { if (st.addToCart(iid, d)) Alert.alert('New cart started', `Your cart now has dishes from ${r.name} only.`); };
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 0 }}>
      <Card><Plate hue={r.hue} seed={RESTAURANTS.indexOf(r) + 1} height={150} />
        <View style={{ padding: 14 }}><H size={30}>{r.name}</H><Muted>{r.rating} ★ · {r.cuisine} · {r.eta} min · {inr(r.costForTwo)} for two</Muted></View>
      </Card>
      <H size={24}>Menu</H>
      {r.menu.map(i => {
        const qty = st.cart[i.id] || 0;
        const out = st.soldOut.includes(i.id);
        return (
          <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderColor: C.line, gap: 12 }}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}><VegMark veg={i.veg} /><Text style={{ fontSize: 17, fontWeight: '700', color: C.ink, flexShrink: 1 }}>{i.name}</Text></View>
              <Muted>{i.desc}</Muted><Text style={{ fontWeight: '600', color: C.ink }}>{inr(i.price)}</Text>
            </View>
            {out ? <Badge text="Sold out" /> : qty ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Btn small title="−" onPress={() => add(i.id, -1)} /><Text style={{ fontWeight: '700', minWidth: 20, textAlign: 'center' }}>{qty}</Text><Btn small title="+" onPress={() => add(i.id, 1)} />
              </View>
            ) : <Btn small title="Add" onPress={() => add(i.id, 1)} />}
          </View>
        );
      })}
    </ScrollView>
  );
}

function Checkout({ done }: { done: () => void }) {
  const st = useStore();
  const b = st.bill;
  const [name, setName] = useState('Jeevan');
  const [address, setAddress] = useState('Flat 302, Lakeview Apartments, Indiranagar, Bengaluru');
  const [phone, setPhone] = useState('98765 43210');
  const [note, setNote] = useState('');
  const [pay, setPay] = useState<PayMethod>('upi');
  const [paying, setPaying] = useState(false);
  if (!b.count) return <Muted style={{ textAlign: 'center', padding: 30 }}>Your cart is empty.</Muted>;
  const ok = name.trim() && address.trim() && phone.trim();
  const submit = () => {
    setPaying(true);
    setTimeout(() => { // mock payment, no money moves
      const o = st.placeOrder({ name: name.trim(), address: address.trim(), phone: phone.trim(), note: note.trim(), pay });
      Alert.alert('Order placed', `Payment successful (mock). Order #${o.id} is on its way to the restaurant.`);
      done();
    }, 900);
  };
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 0 }} keyboardShouldPersistTaps="handled">
      <H size={32}>Checkout</H>
      <Card style={{ padding: 16, marginTop: 12 }}>
        <Text style={s.label}>Name</Text><TextInput style={s.input} value={name} onChangeText={setName} autoComplete="name" />
        <Text style={s.label}>Address</Text><TextInput style={[s.input, { minHeight: 64 }]} value={address} onChangeText={setAddress} multiline />
        <Text style={s.label}>Phone</Text><TextInput style={s.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <Text style={s.label}>Note for the restaurant</Text><TextInput style={s.input} value={note} onChangeText={setNote} placeholder="Less spicy, please" placeholderTextColor={C.muted} />
      </Card>
      <Card style={{ padding: 16 }}>
        <H size={20}>Payment (mock, no money moves)</H>
        {([['upi', 'UPI'], ['card', 'Credit or debit card'], ['cod', 'Cash on delivery']] as [PayMethod, string][]).map(([k, l]) => (
          <Pressable key={k} onPress={() => setPay(k)} accessibilityRole="radio" accessibilityState={{ checked: pay === k }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: pay === k ? C.accent : C.line, borderRadius: 12, padding: 12, marginTop: 8 }}>
            <View style={[s.dot, pay === k && { borderColor: C.accent, backgroundColor: C.accent }]} /><Text style={{ fontSize: 16, color: C.ink }}>{l}</Text>
          </Pressable>
        ))}
      </Card>
      <Card style={{ padding: 16 }}>
        <H size={20}>Bill</H>
        {b.lines.map(l => <View key={l.item.id} style={s.row}><Text style={{ flex: 1, color: C.ink }}>{l.qty} × {l.item.name}</Text><Text>{inr(l.item.price * l.qty)}</Text></View>)}
        <View style={s.row}><Text>Item total</Text><Text>{inr(b.subtotal)}</Text></View>
        <View style={s.row}><Text>Delivery fee{b.fee ? '' : ` (free over ${inr(FREE_DELIVERY_OVER)})`}</Text><Text>{inr(b.fee)}</Text></View>
        <View style={s.row}><Text>Taxes (5%)</Text><Text>{inr(b.tax)}</Text></View>
        <View style={[s.row, { borderTopWidth: 1, borderColor: C.line, marginTop: 6, paddingTop: 8 }]}><Text style={{ fontWeight: '800', fontSize: 18 }}>To pay</Text><Text style={{ fontWeight: '800', fontSize: 18 }}>{inr(b.total)}</Text></View>
        <Btn primary title={paying ? 'Processing payment…' : 'Pay and place order'} disabled={!ok || paying} onPress={submit} style={{ marginTop: 12 }} />
        <Muted style={{ fontSize: 12, marginTop: 6 }}>Fees, tax and free-delivery threshold are placeholders.</Muted>
      </Card>
    </ScrollView>
  );
}

function Orders() {
  const st = useStore();
  const list = [...st.orders].reverse();
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 0 }}>
      <H size={32} style={{ marginBottom: 12 }}>Your orders</H>
      {!list.length && <Muted style={{ textAlign: 'center', padding: 30 }}>No orders yet.</Muted>}
      {list.map(o => {
        const live = o.status !== 'delivered' && o.status !== 'rejected';
        return (
          <Card key={o.id} style={{ padding: 14 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <H size={18} style={{ flex: 1 }}>{findRestaurant(o.restaurantId).name}</H><Badge text={LABEL[o.status]} />
            </View>
            <Muted>#{o.id} · {o.time} · {inr(o.total)} · {o.pay.toUpperCase()}</Muted>
            <Text style={{ marginTop: 4, color: C.ink }}>{o.items.map(l => `${l.qty} × ${findItem(l.id).name}`).join(', ')}</Text>
            <Steps order={o} />
            {live && <>
              <Btn small title="Simulate next step" onPress={() => st.setStatus(o.id, FLOW[FLOW.indexOf(o.status) + 1])} />
              <Muted style={{ fontSize: 12, marginTop: 6 }}>In real use the restaurant and rider move the order along. Switch to their apps below, or simulate here.</Muted>
            </>}
          </Card>
        );
      })}
    </ScrollView>
  );
}
