import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { MenuItem, Restaurant, Settings } from './data';

// The cart lives on the phone. Prices shown here are a preview; the server recalculates them when the order is placed.
type CartLine = { item: MenuItem; qty: number };
type Cart = { restaurant: Restaurant | null; lines: Record<string, CartLine> };
const KEY = 'zeeman-cart-v2';
const empty: Cart = { restaurant: null, lines: {} };

function useCartValue() {
  const [cart, setCart] = useState<Cart>(empty);
  const loaded = useRef(false);
  useEffect(() => {
    AsyncStorage.getItem(KEY).then(v => { if (v) setCart(JSON.parse(v)); }).catch(() => {}).finally(() => { loaded.current = true; });
  }, []);
  useEffect(() => { if (loaded.current) AsyncStorage.setItem(KEY, JSON.stringify(cart)).catch(() => {}); }, [cart]);

  const lines = Object.values(cart.lines);
  const count = lines.reduce((a, l) => a + l.qty, 0);
  const subtotal = lines.reduce((a, l) => a + l.item.price * l.qty, 0);
  const preview = (s: Settings | null) => {
    if (!s) return { fee: 0, tax: 0, total: subtotal };
    const fee = subtotal === 0 || subtotal >= s.free_delivery_over ? 0 : s.delivery_fee;
    const tax = Math.round((subtotal * s.tax_percent) / 100);
    return { fee, tax, total: subtotal + fee + tax };
  };
  return {
    restaurant: cart.restaurant, lines, count, subtotal, preview,
    qtyOf: (id: string) => cart.lines[id]?.qty ?? 0,
    /** Returns true when adding this dish replaced a cart from another restaurant. */
    add(r: Restaurant, item: MenuItem, d: number): boolean {
      const reset = !!cart.restaurant && cart.restaurant.id !== r.id && d > 0;
      setCart(p => {
        const base = reset ? {} : { ...p.lines };
        const qty = (base[item.id]?.qty ?? 0) + d;
        if (qty <= 0) delete base[item.id]; else base[item.id] = { item, qty };
        return Object.keys(base).length ? { restaurant: r, lines: base } : empty;
      });
      return reset;
    },
    clear: () => setCart(empty),
  };
}

type CartStore = ReturnType<typeof useCartValue>;
const Ctx = createContext<CartStore | null>(null);
export function CartProvider({ children }: { children: React.ReactNode }) {
  const v = useCartValue();
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
export const useCart = () => useContext(Ctx)!;
