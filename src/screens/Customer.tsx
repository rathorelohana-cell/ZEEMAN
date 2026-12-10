import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, BackHandler, FlatList, Pressable, RefreshControl, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { useAuth } from '../auth';
import { inr, LABEL, linesText, MenuItem, PAY_LABEL, PayMethod, Restaurant, Settings, timeOf } from '../data';
import { useLiveOrders } from '../hooks';
import { errText, supabase } from '../lib/supabase';
import { useCart } from '../store';
import { C } from '../theme';
import { Badge, Btn, Card, Empty, ErrorText, Field, H, Loading, Muted, Plate, s, Steps, VegMark } from '../ui';
import PayScreen from './PayScreen';

type Route = { name: 'home' } | { name: 'menu'; r: Restaurant } | { name: 'checkout' } | { name: 'orders' } | { name: 'pay'; orderId: number };

export default function Customer() {
  const [stack, setStack] = useState<Route[]>([{ name: 'home' }]);
  const route = stack[stack.length - 1];
  const push = (r: Route) => setStack(p => [...p, r]);
  const back = () => setStack(p => (p.length > 1 ? p.slice(0, -1) : p));
  const goOrders = () => setStack([{ name: 'home' }, { name: 'orders' }]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (stack.length > 1) { back(); return true; } return false; });
    return () => sub.remove();
  }, [stack.length]);
  const cart = useCart();
  return (
    <View style={{ flex: 1 }}>
      {route.name !== 'home' && route.name !== 'pay' && <Pressable onPress={back} style={{ padding: 14 }} accessibilityRole="button"><Text style={{ color: '#b45309', fontWeight: '700', fontSize: 16 }}>← Back</Text></Pressable>}
      {route.name === 'home' && <Home open={r => push({ name: 'menu', r })} orders={() => push({ name: 'orders' })} />}
      {route.name === 'menu' && <Menu r={route.r} />}
      {route.name === 'checkout' && <Checkout placed={(id, online) => online ? setStack([{ name: 'home' }, { name: 'orders' }, { name: 'pay', orderId: id }]) : goOrders()} />}
      {route.name === 'orders' && <Orders pay={id => push({ name: 'pay', orderId: id })} />}
      {route.name === 'pay' && <PayScreen orderId={route.orderId} onDone={(paid, msg) => { Alert.alert(paid ? 'Payment successful' : 'Payment', msg); goOrders(); }} />}
      {cart.count > 0 && (route.name === 'home' || route.name === 'menu') && (
        <View style={{ padding: 12, borderTopWidth: 1, borderColor: C.line, backgroundColor: C.card }}>
          <Btn primary title={`${cart.count} item${cart.count > 1 ? 's' : ''} from ${cart.restaurant?.name} · ${inr(cart.subtotal)}`} onPress={() => push({ name: 'checkout' })} />
        </View>
      )}
    </View>
  );
}

function Home({ open, orders }: { open: (r: Restaurant) => void; orders: () => void }) {
  const [list, setList] = useState<Restaurant[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [cu, setCu] = useState('All');
  const [openOnly, setOpenOnly] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('restaurants').select('*').eq('is_approved', true).order('is_open', { ascending: false }).order('name');
    if (error) setErr(errText(error)); else { setList(data as Restaurant[]); setErr(null); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const { orders: mine } = useLiveOrders('customer-home');
  const active = mine.filter(o => !['delivered', 'rejected', 'cancelled'].includes(o.status)).length;
  const cuisines = useMemo(() => ['All', ...new Set((list ?? []).map(r => r.cuisine).filter(Boolean))], [list]);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (list ?? []).filter(r => (cu === 'All' || r.cuisine === cu) && (!openOnly || r.is_open)
      && (!t || r.name.toLowerCase().includes(t) || r.cuisine.toLowerCase().includes(t)));
  }, [list, q, cu, openOnly]);
  return (
    <FlatList
      data={shown}
      keyExtractor={r => r.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
      contentContainerStyle={{ padding: 16, paddingTop: 0 }}
      ListHeaderComponent={
        <View>
          <View style={{ backgroundColor: C.saffron, marginHorizontal: -16, padding: 16, paddingTop: 4, marginBottom: 12 }}>
            <H size={30}>Hungry? Dinner is a few taps away.</H>
            <TextInput value={q} onChangeText={setQ} placeholder="Search restaurants or cuisines" placeholderTextColor={C.muted} style={[s.input, { borderWidth: 0, marginTop: 12 }]} accessibilityLabel="Search" />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Switch value={openOnly} onValueChange={setOpenOnly} accessibilityLabel="Open now only" /><Text style={{ fontWeight: '600', color: C.ink }}>Open now only</Text>
            </View>
          </View>
          {active > 0 && <Card style={{ padding: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontWeight: '700', color: C.ink }}>{active} order{active > 1 ? 's' : ''} in progress</Text>
            <Btn small primary title="Track" onPress={orders} />
          </Card>}
          {cuisines.length > 2 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 12 }}>
            {cuisines.map(c => <Btn key={c} small title={c} onPress={() => setCu(c)} style={cu === c ? { backgroundColor: C.saffron, borderColor: C.saffron } : undefined} />)}
          </ScrollView>}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <H size={22}>Restaurants near you</H>
            <Pressable onPress={orders} accessibilityRole="button"><Text style={{ color: '#b45309', fontWeight: '700' }}>My orders</Text></Pressable>
          </View>
          <ErrorText text={err} />
        </View>
      }
      ListEmptyComponent={list === null && !err ? <Loading /> : <Empty text={list?.length ? 'No restaurants match. Try another search.' : 'No restaurants have joined yet. Check back soon.'} />}
      renderItem={({ item: r, index }) => (
        <Pressable onPress={() => open(r)} accessibilityRole="button" accessibilityLabel={r.name}>
          <Card style={!r.is_open ? { opacity: 0.6 } : undefined}>
            <Plate hue={r.hue} seed={index + 1} />
            <View style={{ padding: 12 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <H size={20} style={{ flex: 1 }}>{r.name}</H>
                {r.is_open ? (r.rating ? <Text style={s.rate}>{r.rating} ★</Text> : <Badge text="New" />) : <Badge text="Closed" />}
              </View>
              <Muted>{[r.cuisine, `${r.eta_minutes} min`, `${inr(r.cost_for_two)} for two`].filter(Boolean).join(' · ')}</Muted>
            </View>
          </Card>
        </Pressable>
      )}
    />
  );
}

function Menu({ r }: { r: Restaurant }) {
  const cart = useCart();
  const [items, setItems] = useState<MenuItem[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [vegOnly, setVegOnly] = useState(false);
  useEffect(() => {
    supabase.from('menu_items').select('*').eq('restaurant_id', r.id).order('sort_order').order('name')
      .then(({ data, error }) => { if (error) setErr(errText(error)); else setItems(data as MenuItem[]); });
  }, [r.id]);
  const add = (i: MenuItem, d: number) => { if (cart.add(r, i, d)) Alert.alert('New cart started', `Your cart now has dishes from ${r.name} only.`); };
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 0 }}>
      <Card><Plate hue={r.hue} seed={3} height={150} />
        <View style={{ padding: 14 }}><H size={30}>{r.name}</H>
          <Muted>{[r.cuisine, `${r.eta_minutes} min`, `${inr(r.cost_for_two)} for two`].filter(Boolean).join(' · ')}</Muted>
          {!!r.address && <Muted>{r.address}</Muted>}
          {!r.is_open && <Text style={{ color: C.bad, fontWeight: '700', marginTop: 6 }}>Closed right now. You can look at the menu, but ordering opens when they do.</Text>}
        </View>
      </Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <H size={24}>Menu</H>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Switch value={vegOnly} onValueChange={setVegOnly} accessibilityLabel="Veg only" /><Text>Veg only</Text></View>
      </View>
      <ErrorText text={err} />
      {items === null && !err && <Loading />}
      {items?.length === 0 && <Empty text="This restaurant has not added dishes yet." />}
      {items?.filter(i => !vegOnly || i.is_veg).map(i => {
        const qty = cart.qtyOf(i.id);
        return (
          <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderColor: C.line, gap: 12 }}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}><VegMark veg={i.is_veg} /><Text style={{ fontSize: 17, fontWeight: '700', color: C.ink, flexShrink: 1 }}>{i.name}</Text></View>
              {!!i.description && <Muted>{i.description}</Muted>}<Text style={{ fontWeight: '600', color: C.ink }}>{inr(i.price)}</Text>
            </View>
            {!i.is_available ? <Badge text="Sold out" /> : !r.is_open ? null : qty ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Btn small title="−" onPress={() => add(i, -1)} /><Text style={{ fontWeight: '700', minWidth: 20, textAlign: 'center' }}>{qty}</Text><Btn small title="+" onPress={() => add(i, 1)} />
              </View>
            ) : <Btn small title="Add" onPress={() => add(i, 1)} />}
          </View>
        );
      })}
    </ScrollView>
  );
}

function Checkout({ placed }: { placed: (orderId: number, online: boolean) => void }) {
  const cart = useCart();
  const { profile } = useAuth();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [name, setName] = useState(profile?.full_name ?? '');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [note, setNote] = useState('');
  const [pay, setPay] = useState<PayMethod>('online');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { supabase.from('settings').select('*').single().then(({ data }) => setSettings(data as Settings)); }, []);
  if (!cart.count || !cart.restaurant) return <Empty text="Your cart is empty." />;
  const b = cart.preview(settings);
  const ok = name.trim() && address.trim() && phone.trim();
  const submit = async () => {
    setBusy(true); setErr(null);
    const { data, error } = await supabase.rpc('place_order', {
      p_restaurant_id: cart.restaurant!.id, p_items: cart.lines.map(l => ({ id: l.item.id, qty: l.qty })),
      p_pay_method: pay, p_name: name.trim(), p_address: address.trim(), p_phone: phone.trim(), p_note: note.trim(),
    });
    setBusy(false);
    if (error) { setErr(errText(error)); return; }
    cart.clear();
    if (pay === 'cod') Alert.alert('Order placed', `Order #${data.id} is on its way to the restaurant. Please keep ${inr(data.total)} ready in cash.`);
    placed(data.id, pay === 'online');
  };
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 0 }} keyboardShouldPersistTaps="handled">
      <H size={32}>Checkout</H><Muted>From {cart.restaurant.name}</Muted>
      <Card style={{ padding: 16, marginTop: 12 }}>
        <Field label="Name" value={name} onChangeText={setName} autoComplete="name" />
        <Field label="Delivery address" value={address} onChangeText={setAddress} multiline placeholder="Flat, building, street, area, city" autoComplete="street-address" />
        <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
        <Field label="Note for the restaurant" value={note} onChangeText={setNote} placeholder="Less spicy, please" />
      </Card>
      <Card style={{ padding: 16 }}>
        <H size={20}>Payment</H>
        {([['online', 'Pay online (UPI, card, netbanking, wallet)'], ['cod', 'Cash on delivery']] as [PayMethod, string][]).map(([k, l]) => (
          <Pressable key={k} onPress={() => setPay(k)} accessibilityRole="radio" accessibilityState={{ checked: pay === k }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: pay === k ? C.accent : C.line, borderRadius: 12, padding: 12, marginTop: 8 }}>
            <View style={[s.dot, pay === k && { borderColor: C.accent, backgroundColor: C.accent }]} /><Text style={{ fontSize: 16, color: C.ink, flex: 1 }}>{l}</Text>
          </Pressable>
        ))}
      </Card>
      <Card style={{ padding: 16 }}>
        <H size={20}>Bill</H>
        {cart.lines.map(l => <View key={l.item.id} style={s.row}><Text style={{ flex: 1, color: C.ink }}>{l.qty} × {l.item.name}</Text><Text>{inr(l.item.price * l.qty)}</Text></View>)}
        <View style={s.row}><Text>Item total</Text><Text>{inr(cart.subtotal)}</Text></View>
        <View style={s.row}><Text>Delivery fee{settings && !b.fee ? ` (free over ${inr(settings.free_delivery_over)})` : ''}</Text><Text>{inr(b.fee)}</Text></View>
        <View style={s.row}><Text>Taxes{settings ? ` (${settings.tax_percent}%)` : ''}</Text><Text>{inr(b.tax)}</Text></View>
        <View style={[s.row, { borderTopWidth: 1, borderColor: C.line, marginTop: 6, paddingTop: 8 }]}><Text style={{ fontWeight: '800', fontSize: 18 }}>To pay</Text><Text style={{ fontWeight: '800', fontSize: 18 }}>{inr(b.total)}</Text></View>
        <ErrorText text={err} />
        <Btn primary busy={busy} title={pay === 'online' ? `Continue to pay ${inr(b.total)}` : 'Place order'} disabled={!ok} onPress={submit} style={{ marginTop: 12 }} />
      </Card>
    </ScrollView>
  );
}

function Orders({ pay }: { pay: (id: number) => void }) {
  const { orders, loading, error, reload } = useLiveOrders('customer-orders');
  const cancel = (id: number) => Alert.alert('Cancel this order?', 'You can cancel until the restaurant accepts it.', [
    { text: 'Keep order', style: 'cancel' },
    { text: 'Cancel order', style: 'destructive', onPress: async () => { const { error: e } = await supabase.rpc('customer_cancel_order', { p_order_id: id }); if (e) Alert.alert('Could not cancel', errText(e)); } },
  ]);
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 0 }} refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />}>
      <H size={32} style={{ marginBottom: 12 }}>Your orders</H>
      <ErrorText text={error} />
      {loading ? <Loading /> : !orders.length && <Empty text="No orders yet." />}
      {orders.map(o => (
        <Card key={o.id} style={{ padding: 14 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <H size={18} style={{ flex: 1 }}>{o.restaurants?.name ?? 'Restaurant'}</H><Badge text={LABEL[o.status]} />
          </View>
          <Muted>#{o.id} · {timeOf(o.created_at)} · {inr(o.total)} · {PAY_LABEL[o.payment_status]}</Muted>
          <Text style={{ marginTop: 4, color: C.ink }}>{linesText(o)}</Text>
          <Steps order={o} />
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {o.status === 'awaiting_payment' && <Btn small primary title={`Pay ${inr(o.total)}`} onPress={() => pay(o.id)} />}
            {(o.status === 'awaiting_payment' || o.status === 'placed') && <Btn small title="Cancel order" onPress={() => cancel(o.id)} />}
          </View>
        </Card>
      ))}
    </ScrollView>
  );
}
