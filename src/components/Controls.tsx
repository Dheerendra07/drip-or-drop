import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { haptic } from '@/lib/haptics';
import { springs } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

import { Icon, type AnyIcon } from './Icon';
import { Pressy } from './Pressy';
import { T } from './Text';

export function Chip({ label, selected, onPress, icon }: { label: string; selected?: boolean; onPress?: () => void; icon?: AnyIcon }) {
  const { t } = useTheme();
  return (
    <Pressy onPress={() => { haptic.tick(); onPress?.(); }} hitSlop={{ top: 4, bottom: 4 }}
      accessibilityRole="checkbox" accessibilityState={{ checked: !!selected }} accessibilityLabel={label}
      style={{ height: 36, paddingHorizontal: 14, borderRadius: radius.full, flexDirection: 'row', alignItems: 'center', gap: 6,
        backgroundColor: selected ? t.accentDripSoft : t.glassFill, borderWidth: 1, borderColor: selected ? t.brandDrip : t.glassStroke }}>
      {icon ? <Icon name={icon} size={16} color={selected ? t.textAccent : t.iconDefault} active={selected} /> : null}
      <T v="callout" c={selected ? 'textAccent' : 'textPrimary'}>{label}</T>
    </Pressy>
  );
}

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const { t } = useTheme();
  const p = useSharedValue(value ? 1 : 0);
  useEffect(() => { p.set(withSpring(value ? 1 : 0, springs.lensSettle)); }, [value, p]);
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(p.value, [0, 1], [t.surfaceTrack, t.brandDrip]) }));
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: 2 + p.value * 20 }, { scaleX: 1 + 0.12 * Math.sin(p.value * Math.PI) }] }));
  return (
    <Pressable onPress={() => { haptic.tick(); onChange(!value); }} hitSlop={8}
      accessibilityRole="switch" accessibilityState={{ checked: value }} accessibilityLabel={label}>
      <Animated.View style={[{ width: 52, height: 32, borderRadius: 16, justifyContent: 'center', borderWidth: 1, borderColor: t.glassStroke }, track]}>
        <Animated.View style={[{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 }, knob]} />
      </Animated.View>
    </Pressable>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: readonly { key: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const { t } = useTheme();
  const [w, setW] = useState(0);
  const idx = Math.max(0, options.findIndex((o) => o.key === value));
  const x = useSharedValue(0);
  const segW = w / options.length;
  useEffect(() => { x.set(withSpring(idx * segW, springs.lensSettle)); }, [idx, segW, x]);
  const lens = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width - 8)} accessibilityRole="tablist"
      style={{ height: 44, borderRadius: radius.full, padding: 4, flexDirection: 'row', backgroundColor: t.surfaceTrack, borderWidth: 1, borderColor: t.strokeSubtle }}>
      {w > 0 ? <Animated.View style={[{ position: 'absolute', left: 4, top: 4, bottom: 4, width: segW, borderRadius: radius.full, backgroundColor: t.glassLens, borderWidth: 1, borderColor: t.glassStroke }, lens]} /> : null}
      {options.map((o) => (
        <Pressable key={o.key} style={styles.seg} onPress={() => { haptic.tick(); onChange(o.key); }}
          accessibilityRole="tab" accessibilityState={{ selected: o.key === value }}>
          <T v="callout" c={o.key === value ? 'textPrimary' : 'textSecondary'}>{o.label}</T>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ seg: { flex: 1, alignItems: 'center', justifyContent: 'center' } });
