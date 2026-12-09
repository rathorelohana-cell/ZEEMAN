import React from 'react';
import { Pressable, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { FLOW, LABEL, Order } from './data';
import { C } from './theme';

export function Btn({ title, onPress, primary, disabled, style, small }: { title: string; onPress: () => void; primary?: boolean; disabled?: boolean; style?: ViewStyle; small?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled}
      style={({ pressed }) => [s.btn, primary && s.pri, small && { minHeight: 40, paddingHorizontal: 12 }, disabled && { opacity: 0.45 }, pressed && { opacity: 0.75 }, style]}>
      <Text style={[s.btnT, primary && { color: '#fff' }]}>{title}</Text>
    </Pressable>
  );
}

export const H = ({ children, size = 28, style }: { children: React.ReactNode; size?: number; style?: TextStyle }) =>
  <Text style={[{ fontSize: size, fontWeight: '800', color: C.ink, lineHeight: size * 1.15 }, style]}>{children}</Text>;
export const Muted = ({ children, style }: { children: React.ReactNode; style?: TextStyle }) =>
  <Text style={[{ color: C.muted, fontSize: 14 }, style]}>{children}</Text>;

export function Plate({ hue, seed, height = 130 }: { hue: number; seed: number; height?: number }) {
  const a = (seed * 47) % 360;
  return (
    <Svg width="100%" height={height} viewBox="0 0 300 130" preserveAspectRatio="xMidYMid slice">
      <Rect width="300" height="130" fill={`hsl(${hue}, 70%, 55%)`} />
      <Circle cx={230 - seed * 9} cy={-10} r={70} fill={`hsl(${hue}, 80%, 68%)`} />
      <Ellipse cx={150} cy={108} rx={96} ry={16} fill="rgba(0,0,0,0.2)" />
      <Circle cx={150} cy={70} r={52} fill={C.bg} />
      <Circle cx={150} cy={70} r={40} fill={`hsl(${hue}, 55%, 42%)`} />
      {[0, 1, 2, 3, 4].map(k => {
        const t = ((a + k * 72) * Math.PI) / 180;
        return <Circle key={k} cx={150 + 22 * Math.cos(t)} cy={70 + 22 * Math.sin(t)} r={6 + (k % 3) * 2} fill={`hsl(${(hue + 40 + k * 25) % 360}, 75%, ${55 + k * 4}%)`} />;
      })}
      <Path d="M118 44a40 40 0 0 1 30-14" stroke="rgba(255,255,255,0.7)" strokeWidth={4} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

export const VegMark = ({ veg }: { veg: boolean }) => (
  <View accessibilityLabel={veg ? 'Veg' : 'Non-veg'} style={[s.veg, { borderColor: veg ? C.ok : C.bad }]}>
    <View style={[s.vegDot, { backgroundColor: veg ? C.ok : C.bad }]} />
  </View>
);

export const Badge = ({ text, bg = C.line, color = C.ink }: { text: string; bg?: string; color?: string }) =>
  <Text style={[s.badge, { backgroundColor: bg, color }]}>{text}</Text>;

export function Steps({ order }: { order: Order }) {
  if (order.status === 'rejected') return <Muted style={{ marginTop: 8 }}>The restaurant could not take this order. A full refund is shown as issued.</Muted>;
  const k = FLOW.indexOf(order.status);
  return (
    <View style={{ marginTop: 10 }}>
      {FLOW.map((st, i) => {
        const done = i < k || order.status === 'delivered';
        const now = i === k && !done;
        return (
          <View key={st} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
            <View style={[s.dot, done && { backgroundColor: C.ok, borderColor: C.ok }, now && { borderColor: C.accent }]} />
            <Text style={{ color: done || now ? C.ink : C.muted, fontWeight: now ? '700' : '400' }}>
              {LABEL[st]}{st === 'picked' && order.rider && k >= 3 ? ` · ${order.rider}` : ''}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

export const Card = ({ children, style }: { children: React.ReactNode; style?: ViewStyle }) => <View style={[s.card, style]}>{children}</View>;

export const s = StyleSheet.create({
  btn: { minHeight: 46, borderRadius: 12, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  pri: { backgroundColor: C.accent, borderColor: C.accent },
  btnT: { fontSize: 16, fontWeight: '600', color: C.ink },
  veg: { width: 14, height: 14, borderWidth: 2, borderRadius: 3, alignItems: 'center', justifyContent: 'center', marginRight: 6 },
  vegDot: { width: 6, height: 6, borderRadius: 3 },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2, fontSize: 13, fontWeight: '600', overflow: 'hidden' },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 3, borderColor: C.line, backgroundColor: C.card, marginRight: 12 },
  card: { backgroundColor: C.card, borderRadius: 18, borderWidth: 1, borderColor: C.line, overflow: 'hidden', marginBottom: 14 },
  input: { minHeight: 46, borderRadius: 12, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, paddingHorizontal: 12, fontSize: 16, color: C.ink, marginTop: 4, marginBottom: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, gap: 10 },
  rate: { backgroundColor: C.ok, color: '#fff', borderRadius: 8, paddingHorizontal: 7, fontWeight: '700', fontSize: 13, overflow: 'hidden' },
  label: { fontSize: 14, fontWeight: '600', color: C.ink },
});
