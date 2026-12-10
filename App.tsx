import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './src/auth';
import { isConfigured, supabase } from './src/lib/supabase';
import AuthScreen from './src/screens/Auth';
import Customer from './src/screens/Customer';
import RestaurantApp from './src/screens/RestaurantApp';
import RiderApp from './src/screens/RiderApp';
import { CartProvider } from './src/store';
import { C } from './src/theme';
import { H, Loading, Muted } from './src/ui';

function Body() {
  const { session, profile, loading } = useAuth();
  if (!isConfigured) return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <H size={26}>Almost there</H>
      <Muted style={{ marginTop: 8 }}>This copy of ZEEMAN is not connected to its database yet. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY to a .env file, as the README explains, then restart.</Muted>
    </ScrollView>
  );
  if (loading || (session && !profile)) return <Loading />;
  if (!session || !profile) return <AuthScreen />;
  if (profile.role === 'restaurant') return <RestaurantApp />;
  if (profile.role === 'rider') return <RiderApp />;
  return <Customer />;
}

function Header() {
  const { session } = useAuth();
  return (
    <SafeAreaView edges={['top']} style={{ backgroundColor: C.saffron }}>
      <View style={{ paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: C.saffron, fontWeight: '900', fontSize: 18 }}>Z</Text>
        </View>
        <Text style={{ fontSize: 26, fontWeight: '900', color: C.ink, letterSpacing: 0.5, flex: 1 }}>ZEEMAN</Text>
        {session && <Pressable accessibilityRole="button" hitSlop={10} onPress={() => Alert.alert('Sign out?', '', [{ text: 'Stay', style: 'cancel' }, { text: 'Sign out', onPress: () => supabase.auth.signOut() }])}>
          <Text style={{ fontWeight: '700', color: C.ink }}>Sign out</Text>
        </Pressable>}
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <CartProvider>
          <StatusBar style="dark" />
          <Header />
          <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: C.bg }}>
            <Body />
          </SafeAreaView>
        </CartProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
