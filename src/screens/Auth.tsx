import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Role } from '../data';
import { errText, supabase } from '../lib/supabase';
import { C } from '../theme';
import { Btn, Card, ErrorText, Field, H, Muted } from '../ui';

const ROLES: [Role, string, string][] = [
  ['customer', 'Order food', 'Browse restaurants and get food delivered'],
  ['restaurant', 'Run a restaurant', 'Receive orders and manage your menu'],
  ['rider', 'Deliver with ZEEMAN', 'Pick up and deliver orders, earn per trip'],
];

export default function AuthScreen() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [role, setRole] = useState<Role>('customer');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const submit = async () => {
    setErr(null); setInfo(null); setBusy(true);
    try {
      if (mode === 'in') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else {
        if (!name.trim() || !phone.trim()) throw new Error('Please enter your name and phone number.');
        if (password.length < 8) throw new Error('Use a password of at least 8 characters.');
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(), password, options: { data: { role, full_name: name.trim(), phone: phone.trim() } },
        });
        if (error) throw error;
        if (!data.session) setInfo('Check your email to confirm your account, then sign in.');
      }
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        <H size={30}>{mode === 'in' ? 'Welcome back' : 'Create your account'}</H>
        <Muted style={{ marginBottom: 14 }}>{mode === 'in' ? 'Sign in to order, cook or deliver.' : 'Tell us how you will use ZEEMAN.'}</Muted>
        {mode === 'up' && ROLES.map(([k, t, d]) => (
          <Pressable key={k} onPress={() => setRole(k)} accessibilityRole="radio" accessibilityState={{ checked: role === k }}>
            <Card style={{ padding: 14, borderColor: role === k ? C.accent : C.line, borderWidth: role === k ? 2 : 1, marginBottom: 8 }}>
              <Text style={{ fontWeight: '700', fontSize: 16, color: C.ink }}>{t}</Text><Muted>{d}</Muted>
            </Card>
          </Pressable>
        ))}
        <Card style={{ padding: 16, marginTop: 6 }}>
          {mode === 'up' && <>
            <Field label="Full name" value={name} onChangeText={setName} autoComplete="name" />
            <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
          </>}
          <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === 'in' ? 'current-password' : 'new-password'} />
          <ErrorText text={err} />
          {info && <Text style={{ color: C.ok, marginVertical: 6 }}>{info}</Text>}
          <Btn primary busy={busy} title={mode === 'in' ? 'Sign in' : 'Create account'} onPress={submit} disabled={!email || !password} />
        </Card>
        <View style={{ alignItems: 'center' }}>
          <Btn title={mode === 'in' ? 'New to ZEEMAN? Create an account' : 'Already have an account? Sign in'} onPress={() => { setMode(mode === 'in' ? 'up' : 'in'); setErr(null); setInfo(null); }} style={{ borderWidth: 0, backgroundColor: 'transparent' }} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
