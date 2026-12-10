import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, Switch, Text, View } from 'react-native';
import { useAuth } from '../auth';
import { inr, LABEL, linesText, MenuItem, Order, PAY_LABEL, Restaurant, Status, timeOf } from '../data';
import { useLiveOrders } from '../hooks';
import { errText, supabase } from '../lib/supabase';
import { C } from '../theme';
import { Badge, Btn, Card, Empty, ErrorText, Field, H, Loading, Muted, VegMark } from '../ui';

export default function RestaurantApp() {
  const { profile } = useAuth();
  const [r, setR] = useState<Restaurant | null | undefined>(undefined);
  const [tab, setTab] = useState<'orders' | 'menu' | 'profile'>('orders');
  const load = useCallback(async () => {
    const { data } = await supabase.from('restaurants').select('*').eq('owner_id', profile!.id).maybeSingle();
    setR(data as Restaurant | null);
  }, [profile]);
  useEffect(() => { load(); }, [load]);
  if (r === undefined) return <Loading />;
  if (r === null) return <ScrollView contentContainerStyle={{ padding: 16 }}><H size={30}>Set up your restaurant</H><Muted style={{ marginBottom: 10 }}>Customers see your restaurant once ZEEMAN approves it.</Muted><RestaurantForm onSaved={load} /></ScrollView>;
  const toggleOpen = async (v: boolean) => {
    const { error } = await supabase.from('restaurants').update({ is_open: v }).eq('id', r.id);
    if (error) Alert.alert('Could not update', errText(error)); else setR({ ...r, is_open: v });
  };
  return (
    <View style={{ flex: 1 }}>
      <View style={{ padding: 16, paddingBottom: 8, gap: 6 }}>
        <H size={26}>{r.name}</H>
        {!r.is_approved && <Card style={{ padding: 12, backgroundColor: '#fff3cd', marginBottom: 4 }}><Text style={{ color: C.ink }}>Waiting for approval. Add your menu now, and customers will see you once ZEEMAN approves your restaurant.</Text></Card>}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Switch value={r.is_open} onValueChange={toggleOpen} accessibilityLabel="Accepting orders" />
          <Text style={{ fontWeight: '700', color: r.is_open ? C.ok : C.muted }}>{r.is_open ? 'Open and accepting orders' : 'Closed'}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['orders', 'menu', 'profile'] as const).map(t => <Btn key={t} small title={t === 'orders' ? 'Orders' : t === 'menu' ? 'Menu' : 'Details'} onPress={() => setTab(t)} style={tab === t ? { backgroundColor: C.saffron, borderColor: C.saffron } : undefined} />)}
        </View>
      </View>
      {tab === 'orders' && <Orders />}
      {tab === 'menu' && <MenuEditor restaurantId={r.id} />}
      {tab === 'profile' && <ScrollView contentContainerStyle={{ padding: 16 }}><RestaurantForm existing={r} onSaved={load} /></ScrollView>}
    </View>
  );
}

function RestaurantForm({ existing, onSaved }: { existing?: Restaurant; onSaved: () => void }) {
  const { profile } = useAuth();
  const [f, setF] = useState({
    name: existing?.name ?? '', cuisine: existing?.cuisine ?? '', address: existing?.address ?? '', phone: existing?.phone ?? profile?.phone ?? '',
    eta: String(existing?.eta_minutes ?? 30), cost: String(existing?.cost_for_two ?? 300),
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (v: string) => setF(p => ({ ...p, [k]: v }));
  const save = async () => {
    setBusy(true); setErr(null);
    const row = { name: f.name.trim(), cuisine: f.cuisine.trim(), address: f.address.trim(), phone: f.phone.trim(), eta_minutes: parseInt(f.eta, 10) || 30, cost_for_two: parseInt(f.cost, 10) || 0 };
    const { error } = existing
      ? await supabase.from('restaurants').update(row).eq('id', existing.id)
      : await supabase.from('restaurants').insert({ ...row, owner_id: profile!.id });
    setBusy(false);
    if (error) setErr(errText(error)); else { if (existing) Alert.alert('Saved'); onSaved(); }
  };
  return (
    <Card style={{ padding: 16 }}>
      <Field label="Restaurant name" value={f.name} onChangeText={set('name')} />
      <Field label="Cuisine" value={f.cuisine} onChangeText={set('cuisine')} placeholder="North Indian, Pizza, Biryani…" />
      <Field label="Address" value={f.address} onChangeText={set('address')} multiline />
      <Field label="Phone for riders" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
      <Field label="Usual delivery time (minutes)" value={f.eta} onChangeText={set('eta')} keyboardType="number-pad" />
      <Field label="Cost for two (₹)" value={f.cost} onChangeText={set('cost')} keyboardType="number-pad" />
      <ErrorText text={err} />
      <Btn primary busy={busy} title={existing ? 'Save changes' : 'Create restaurant'} disabled={f.name.trim().length < 2 || !f.address.trim()} onPress={save} />
    </Card>
  );
}

function Orders() {
  const { orders, loading, error, reload } = useLiveOrders('restaurant');
  const move = async (o: Order, st: Status) => {
    const { error: e } = await supabase.rpc('restaurant_update_order', { p_order_id: o.id, p_status: st });
    if (e) Alert.alert('Could not update', errText(e));
  };
  const today = new Date().toDateString();
  const todays = orders.filter(o => new Date(o.created_at).toDateString() === today && !['rejected', 'cancelled'].includes(o.status));
  const live = orders.filter(o => o.status === 'placed' || o.status === 'accepted');
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4 }} refreshControl={<RefreshControl refreshing={false} onRefresh={reload} />}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Card style={{ padding: 12, flex: 1 }}><Muted>Need action</Muted><H size={24}>{live.length}</H></Card>
        <Card style={{ padding: 12, flex: 1 }}><Muted>Today's orders</Muted><H size={24}>{todays.length}</H></Card>
        <Card style={{ padding: 12, flex: 1 }}><Muted>Today's sales</Muted><H size={24}>{inr(todays.reduce((a, o) => a + o.subtotal, 0))}</H></Card>
      </View>
      <ErrorText text={error} />
      {loading ? <Loading /> : !orders.length && <Empty text="No orders yet. New orders appear here instantly." />}
      {orders.map(o => (
        <Card key={o.id} style={{ padding: 14, borderColor: o.status === 'placed' ? C.accent : C.line, borderWidth: o.status === 'placed' ? 2 : 1 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}><H size={17} style={{ flex: 1 }}>#{o.id} · {o.customer_name}</H><Badge text={LABEL[o.status]} /></View>
          <Text style={{ marginVertical: 6, color: C.ink, fontSize: 16 }}>{linesText(o)}</Text>
          {!!o.note && <Text style={{ color: C.accent, fontWeight: '600' }}>Note: {o.note}</Text>}
          <Muted>{timeOf(o.created_at)} · Items {inr(o.subtotal)} · {PAY_LABEL[o.payment_status]}</Muted>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            {o.status === 'placed' && <><Btn primary title="Accept and cook" onPress={() => move(o, 'accepted')} /><Btn title="Decline" onPress={() => Alert.alert('Decline this order?', 'The customer will be told and refunded if they paid.', [{ text: 'Keep', style: 'cancel' }, { text: 'Decline', style: 'destructive', onPress: () => move(o, 'rejected') }])} /></>}
            {o.status === 'accepted' && <Btn primary title="Mark ready for pickup" onPress={() => move(o, 'ready')} />}
          </View>
        </Card>
      ))}
    </ScrollView>
  );
}

const blank = { id: '', name: '', description: '', price: '', is_veg: true };
function MenuEditor({ restaurantId }: { restaurantId: string }) {
  const [items, setItems] = useState<MenuItem[] | null>(null);
  const [edit, setEdit] = useState<typeof blank | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('menu_items').select('*').eq('restaurant_id', restaurantId).order('sort_order').order('name');
    if (error) setErr(errText(error)); else setItems(data as MenuItem[]);
  }, [restaurantId]);
  useEffect(() => { load(); }, [load]);
  const save = async () => {
    if (!edit) return;
    const price = parseInt(edit.price, 10);
    if (!edit.name.trim() || !(price > 0)) { setErr('Enter a dish name and a price above ₹0.'); return; }
    setBusy(true); setErr(null);
    const row = { name: edit.name.trim(), description: edit.description.trim(), price, is_veg: edit.is_veg };
    const { error } = edit.id
      ? await supabase.from('menu_items').update(row).eq('id', edit.id)
      : await supabase.from('menu_items').insert({ ...row, restaurant_id: restaurantId, sort_order: items?.length ?? 0 });
    setBusy(false);
    if (error) setErr(errText(error)); else { setEdit(null); load(); }
  };
  const toggle = async (i: MenuItem) => {
    setItems(p => p?.map(x => x.id === i.id ? { ...x, is_available: !x.is_available } : x) ?? null);
    const { error } = await supabase.from('menu_items').update({ is_available: !i.is_available }).eq('id', i.id);
    if (error) { Alert.alert('Could not update', errText(error)); load(); }
  };
  const remove = (i: MenuItem) => Alert.alert(`Delete ${i.name}?`, 'Past orders keep their details.', [
    { text: 'Keep', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: async () => { await supabase.from('menu_items').delete().eq('id', i.id); setEdit(null); load(); } },
  ]);
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4 }} keyboardShouldPersistTaps="handled">
      {edit ? (
        <Card style={{ padding: 16 }}>
          <H size={20} style={{ marginBottom: 8 }}>{edit.id ? 'Edit dish' : 'New dish'}</H>
          <Field label="Dish name" value={edit.name} onChangeText={v => setEdit({ ...edit, name: v })} />
          <Field label="Description" value={edit.description} onChangeText={v => setEdit({ ...edit, description: v })} multiline />
          <Field label="Price (₹)" value={edit.price} onChangeText={v => setEdit({ ...edit, price: v.replace(/[^0-9]/g, '') })} keyboardType="number-pad" />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <Switch value={edit.is_veg} onValueChange={v => setEdit({ ...edit, is_veg: v })} accessibilityLabel="Vegetarian" /><Text>{edit.is_veg ? 'Vegetarian' : 'Non-vegetarian'}</Text>
          </View>
          <ErrorText text={err} />
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Btn primary busy={busy} title="Save dish" onPress={save} />
            <Btn title="Cancel" onPress={() => { setEdit(null); setErr(null); }} />
            {!!edit.id && <Btn title="Delete" onPress={() => remove(items!.find(x => x.id === edit.id)!)} />}
          </View>
        </Card>
      ) : <Btn primary title="Add a dish" onPress={() => setEdit(blank)} style={{ marginBottom: 12 }} />}
      <ErrorText text={!edit ? err : null} />
      {items === null ? <Loading /> : !items.length && <Empty text="No dishes yet. Add your first dish so customers can order." />}
      {items?.map(i => (
        <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line, gap: 10 }}>
          <Pressable style={{ flex: 1 }} onPress={() => setEdit({ id: i.id, name: i.name, description: i.description, price: String(i.price), is_veg: i.is_veg })} accessibilityRole="button" accessibilityHint="Edit dish">
            <View style={{ flexDirection: 'row', alignItems: 'center' }}><VegMark veg={i.is_veg} /><Text style={{ fontSize: 16, fontWeight: '700', color: C.ink, flexShrink: 1 }}>{i.name}</Text></View>
            <Muted>{inr(i.price)} · tap to edit</Muted>
          </Pressable>
          <Text style={{ color: i.is_available ? C.ok : C.muted, fontSize: 13 }}>{i.is_available ? 'In stock' : 'Sold out'}</Text>
          <Switch value={i.is_available} onValueChange={() => toggle(i)} accessibilityLabel={`${i.name} in stock`} />
        </View>
      ))}
    </ScrollView>
  );
}
