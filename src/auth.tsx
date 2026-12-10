import type { Session } from '@supabase/supabase-js';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Profile } from './data';
import { supabase } from './lib/supabase';

type Auth = { session: Session | null; profile: Profile | null; loading: boolean; reloadProfile: () => Promise<void> };
const Ctx = createContext<Auth>({ session: null, profile: null, loading: true, reloadProfile: async () => {} });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) { setProfile(null); return; }
    const { data } = await supabase.from('profiles').select('*').eq('id', s.user.id).single();
    setProfile(data as Profile | null);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => { setSession(data.session); await loadProfile(data.session); setLoading(false); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); loadProfile(s); });
    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  return <Ctx.Provider value={{ session, profile, loading, reloadProfile: () => loadProfile(session) }}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);
