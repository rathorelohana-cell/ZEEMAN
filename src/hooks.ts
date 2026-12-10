import { useCallback, useEffect, useRef, useState } from 'react';
import { Order } from './data';
import { supabase } from './lib/supabase';

/**
 * Orders this account may see (row level security decides which), kept live:
 * any change to an order reloads the list on every phone that can see it.
 */
export function useLiveOrders(channel: string) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);
  const reload = useCallback(async () => {
    const { data, error: e } = await supabase.from('orders').select('*, restaurants(name, address, phone)')
      .order('created_at', { ascending: false }).limit(100);
    if (!alive.current) return;
    if (e) setError(e.message); else { setOrders((data ?? []) as Order[]); setError(null); }
    setLoading(false);
  }, []);
  useEffect(() => {
    alive.current = true;
    reload();
    const ch = supabase.channel(`orders-${channel}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => reload())
      .subscribe();
    return () => { alive.current = false; supabase.removeChannel(ch); };
  }, [channel, reload]);
  return { orders, loading, error, reload };
}
