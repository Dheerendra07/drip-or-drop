import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '@/lib/haptics';
import { lensStretch, magnify, springs } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';
import { orbGradient } from '@/theme/tokens';

import { Icon } from './Icon';
import { Pressy } from './Pressy';
import { T } from './Text';

const TABS = [
  { route: 'index', icon: 'home', label: 'Home' },
  { route: 'explore', icon: 'explore', label: 'Explore' },
  { route: 'top', icon: 'leaderboard', label: 'Top fits' },
  { route: 'you', icon: 'profile', label: 'You' },
] as const;
const ITEM = 70;
const PAD = 7;
const CAP_W = PAD * 2 + ITEM * TABS.length;
const clamp = (v: number) => { 'worklet'; return Math.max(2, Math.min(CAP_W - ITEM - 2, v)); };

/** SDK 58 custom tab bar props: navigate with navigateToTab(routeKey). */
interface Props { state: { index: number; routes: { name: string; key: string }[] }; navigateToTab: (routeKey: string) => void }

function TabItem({ i, x, active, icon, label, onPress }: { i: number; x: { value: number }; active: boolean; icon: (typeof TABS)[number]['icon']; label: string; onPress: (i: number) => void }) {
  const { t } = useTheme();
  const s = useAnimatedStyle(() => {
    const d = Math.abs(PAD + i * ITEM + ITEM / 2 - (x.value + ITEM / 2));
    const m = magnify(d);
    return { transform: [{ translateY: -3 * (m - 1) / 0.3 }, { scale: m }] };
  });
  return (
    <Pressable onPress={() => onPress(i)} style={{ position: 'absolute', left: PAD + i * ITEM, top: 0, width: ITEM, height: 70, alignItems: 'center', justifyContent: 'center', gap: 3 }}
      accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: active }}>
      <Animated.View style={s}><Icon name={icon} size={24} active={active} color={active ? t.brandDrip : t.iconDefault} /></Animated.View>
      <T v="micro" c={active ? 'textPrimary' : 'textSecondary'} style={{ fontFamily: active ? 'Inter_600SemiBold' : undefined }}>{label}</T>
    </Pressable>
  );
}

export function LiquidTabBar({ state, navigateToTab }: Props) {
  const { t, name } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const current = TABS.findIndex((tab) => tab.route === state.routes[state.index]?.name);
  const [dragHover, setHover] = useState<number | null>(null);
  const hover = dragHover ?? current;
  const x = useSharedValue(PAD + Math.max(0, current) * ITEM);
  const vel = useSharedValue(0);
  const dragging = useSharedValue(0);
  const didDrag = useSharedValue(0);

  useEffect(() => {
    if (!dragging.get()) x.set(withSpring(PAD + Math.max(0, current) * ITEM, springs.lensSettle));
  }, [current, x, dragging]);

  const go = (i: number) => {
    setHover(null);
    const route = state.routes.find((r) => r.name === TABS[i].route);
    if (i !== current && route) { haptic.tick(); navigateToTab(route.key); }
  };

  const tap = (i: number) => {
    if (didDrag.get()) return; // the release of a drag can also fire a press (web)
    x.set(withSpring(PAD + i * ITEM, springs.lensSettle));
    go(i);
  };

  // drag the lens along the bar; taps are handled by each tab's Pressable
  const pan = usePanGesture({
    minDistance: 8,
    onBegin: () => { 'worklet'; didDrag.set(0); },
    onActivate: () => { 'worklet'; dragging.set(1); didDrag.set(1); },
    onUpdate: (e) => { 'worklet'; if (!dragging.get()) { dragging.set(1); didDrag.set(1); } x.set(withSpring(clamp(e.x - ITEM / 2), springs.lensFollow)); vel.set(e.velocityX); },
    // finalize always fires (deactivate can be skipped on web), so the snap + navigate lives here
    onFinalize: () => {
      'worklet';
      if (dragging.get()) {
        // snap to the tab nearest the lens (event coords can be missing on web)
        const i = Math.max(0, Math.min(TABS.length - 1, Math.round((x.get() - PAD) / ITEM)));
        x.set(withSpring(PAD + i * ITEM, springs.lensSettle));
        scheduleOnRN(go, i);
      }
      dragging.set(0); vel.set(0);
    },
  });

  useAnimatedReaction(() => Math.round((x.value - PAD) / ITEM), (i, prev) => {
    if (prev !== null && i !== prev && dragging.value) scheduleOnRN(setHover, Math.max(0, Math.min(TABS.length - 1, i)));
  });

  const stretch = useDerivedValue(() => withSpring(lensStretch(vel.value), { mass: 1, stiffness: 600, damping: 30 }));
  const lens = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { scaleX: stretch.value }, { scaleY: 1 - (stretch.value - 1) * 0.45 }] }));

  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: Math.max(insets.bottom, 12) + 4, height: 70, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <GestureDetector gesture={pan}>
        <View style={{ width: CAP_W, height: 70, borderRadius: 35, overflow: 'hidden', borderWidth: 1, borderColor: t.glassStroke }}>
          <BlurView intensity={40} tint={name === 'dark' ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: t.glassFill }]} />
          <Animated.View style={[{ position: 'absolute', top: 7, left: 0, width: ITEM, height: 56, borderRadius: 28, backgroundColor: t.glassLens, borderWidth: 1, borderColor: t.glassStroke }, lens]} />
          {TABS.map((tab, i) => <TabItem key={tab.route} i={i} x={x} active={i === hover} icon={tab.icon} label={tab.label} onPress={tap} />)}
        </View>
      </GestureDetector>
      <Pressy onPress={() => { haptic.press(); router.push('/create'); }} scaleTo={0.86} accessibilityLabel="Drop a fit"
        style={{ width: 62, height: 62, borderRadius: 31, shadowColor: '#FF5E5E', shadowOpacity: 0.6, shadowRadius: 16, shadowOffset: { width: 0, height: 10 }, elevation: 10 }}>
        <LinearGradient colors={orbGradient} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={{ flex: 1, borderRadius: 31, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="add" size={30} color="#fff" />
        </LinearGradient>
      </Pressy>
    </View>
  );
}

export const TAB_BAR_SPACE = 104;
