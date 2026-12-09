import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Customer from './src/screens/Customer';
import { RestaurantApp, RiderApp } from './src/screens/Partner';
import { StoreProvider } from './src/store';
import { C } from './src/theme';

type Role = 'customer' | 'restaurant' | 'rider';
const ROLES: [Role, string][] = [['customer', 'Customer'], ['restaurant', 'Restaurant'], ['rider', 'Rider']];

export default function App() {
  const [role, setRole] = useState<Role>('customer');
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <StatusBar style="dark" />
        <SafeAreaView edges={['top']} style={{ backgroundColor: C.saffron }}>
          <View style={{ paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: C.saffron, fontWeight: '900', fontSize: 18 }}>Z</Text>
            </View>
            <Text style={{ fontSize: 26, fontWeight: '900', color: C.ink, letterSpacing: 0.5 }}>ZEEMAN</Text>
          </View>
        </SafeAreaView>
        <View style={{ flex: 1, backgroundColor: C.bg }}>
          {role === 'customer' ? <Customer /> : role === 'restaurant' ? <RestaurantApp /> : <RiderApp />}
        </View>
        {/* Prototype switch between the three apps. In production these become three separate apps or logins. */}
        <SafeAreaView edges={['bottom']} style={{ backgroundColor: C.ink }}>
          <View style={{ flexDirection: 'row' }} accessibilityRole="tablist">
            {ROLES.map(([k, l]) => (
              <Pressable key={k} onPress={() => setRole(k)} accessibilityRole="tab" accessibilityState={{ selected: role === k }}
                style={{ flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', borderTopWidth: 3, borderColor: role === k ? C.saffron : 'transparent' }}>
                <Text style={{ color: role === k ? C.saffron : '#d8c8b6', fontWeight: '700', fontSize: 15 }}>{l}</Text>
              </Pressable>
            ))}
          </View>
        </SafeAreaView>
      </StoreProvider>
    </SafeAreaProvider>
  );
}
