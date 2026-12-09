import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { DELIVERY_FEE, findItem, FREE_DELIVERY_OVER, Order, PayMethod, Status, TAX_RATE } from './data';

type State = {
  cart: Record<string, number>; cartRestaurant: string | null; orders: Order[];
  soldOut: string[]; myRestaurant: string; riderOnline: boolean;
};
const initial: State = { cart: {}, cartRestaurant: null, orders: [], soldOut: [], myRestaurant: 'r1', riderOnline: true };
const KEY = 'zeeman-v1';
export const RIDER_ME = 'You (Rider)';

function useStoreValue() {
  const [s, setS] = useState<State>(initial);
  const loaded = useRef(false);
  useEffect(() => {
    AsyncStorage.getItem(KEY).then(v => { if (v) setS({ ...initial, ...JSON.parse(v) }); }).catch(() => {}).finally(() => { loaded.current = true; });
  }, []);
  useEffect(() => { if (loaded.current) AsyncStorage.setItem(KEY, JSON.stringify(s)).catch(() => {}); }, [s]);

  const lines = Object.entries(s.cart).map(([id, qty]) => ({ item: findItem(id), qty }));
  const subtotal = lines.reduce((a, l) => a + l.item.price * l.qty, 0);
  const fee = subtotal === 0 || subtotal >= FREE_DELIVERY_OVER ? 0 : DELIVERY_FEE;
  const tax = Math.round(subtotal * TAX_RATE);
  const bill = { lines, subtotal, fee, tax, total: subtotal + fee + tax, count: lines.reduce((a, l) => a + l.qty, 0) };

  const actions = {
    /** Adds or removes one of a dish. A dish from another restaurant starts a new cart; returns true when that happened. */
    addToCart(id: string, d: number): boolean {
      const rid = id.split('-')[0];
      let reset = false;
      setS(p => {
        let cart = { ...p.cart };
        if (p.cartRestaurant && p.cartRestaurant !== rid && d > 0) { cart = {}; reset = true; }
        cart[id] = (cart[id] || 0) + d;
        if (cart[id] <= 0) delete cart[id];
        return { ...p, cart, cartRestaurant: Object.keys(cart).length ? rid : null };
      });
      return reset;
    },
    placeOrder(info: { name: string; address: string; phone: string; note: string; pay: PayMethod }): Order {
      const o: Order = {
        id: String(1001 + s.orders.length), restaurantId: s.cartRestaurant!, items: lines.map(l => ({ id: l.item.id, qty: l.qty })),
        subtotal, total: bill.total, ...info, status: 'placed', rider: null,
        time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      };
      setS(p => ({ ...p, orders: [...p.orders, o], cart: {}, cartRestaurant: null }));
      return o;
    },
    setStatus(id: string, status: Status, rider?: string) {
      setS(p => ({ ...p, orders: p.orders.map(o => o.id !== id ? o : { ...o, status, rider: rider ?? (status === 'picked' && !o.rider ? 'Ravi (Rider)' : o.rider) }) }));
    },
    toggleSoldOut(id: string) { setS(p => ({ ...p, soldOut: p.soldOut.includes(id) ? p.soldOut.filter(x => x !== id) : [...p.soldOut, id] })); },
    setMyRestaurant(id: string) { setS(p => ({ ...p, myRestaurant: id })); },
    setOnline(v: boolean) { setS(p => ({ ...p, riderOnline: v })); },
  };
  return { ...s, bill, ...actions };
}

type Store = ReturnType<typeof useStoreValue>;
const Ctx = createContext<Store | null>(null);
export function StoreProvider({ children }: { children: React.ReactNode }) {
  const v = useStoreValue();
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
export const useStore = () => useContext(Ctx)!;
