import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { HEAT_LABELS, heatLevel, springs } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';

import { T } from './Text';

const ACircle = Animated.createAnimatedComponent(Circle);

/** Countdown ring: progress 0..1, turns error-red under 5 s. */
export function TimerRing({ progress, seconds, size = 66 }: { progress: number; seconds: number; size?: number }) {
  const { t } = useTheme();
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  const p = useSharedValue(progress);
  useEffect(() => { p.set(withTiming(progress, { duration: 250 })); }, [progress, p]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: c * (1 - p.value) }));
  const hot = seconds <= 5;
  return (
    <View style={{ width: size, height: size }} accessibilityLabel={`${seconds} seconds left`}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={t.surfaceTrack} strokeWidth={6} fill="none" />
        <ACircle cx={size / 2} cy={size / 2} r={r} stroke={hot ? t.stateError : t.brandTimer} strokeWidth={6} fill="none"
          strokeLinecap="round" strokeDasharray={c} animatedProps={props} />
      </Svg>
      <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
        <T v="numberS">{seconds}</T>
      </View>
    </View>
  );
}

/** Heat meter: Cold → Fire with a level pill that pops on change. */
export function HeatMeter({ pct }: { pct: number }) {
  const { t } = useTheme();
  const w = useSharedValue(0);
  const pop = useSharedValue(1);
  const level = heatLevel(pct);
  useEffect(() => { w.set(withSpring(Math.max(0, Math.min(100, pct)), springs.meter)); }, [pct, w]);
  useEffect(() => { pop.set(1.35); pop.set(withSpring(1, { mass: 1, stiffness: 500, damping: 12 })); }, [level, pop]);
  const fill = useAnimatedStyle(() => ({ width: `${w.value}%` }));
  const pill = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <View accessibilityLabel={`Heat: ${HEAT_LABELS[level]}`}>
      <Animated.View style={[{ alignSelf: 'flex-end', marginBottom: 8, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: t.accentDripSoft }, pill]}>
        <T v="callout" c="textAccent">{HEAT_LABELS[level]}</T>
      </Animated.View>
      <View style={{ height: 14, borderRadius: 7, backgroundColor: t.surfaceTrack, overflow: 'hidden' }}>
        <Animated.View style={[{ height: '100%', borderRadius: 7, overflow: 'hidden' }, fill]}>
          <LinearGradient colors={['#A1E3FF', '#FFD464', '#FF5E5E', '#E23C64']} locations={[0, 0.45, 0.75, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: 340, height: '100%' }} />
        </Animated.View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
        {HEAT_LABELS.map((l, i) => <T key={l} v="numberS" c={i === level ? 'textAccent' : 'textSecondary'} style={{ fontSize: 12 }}>{l}</T>)}
      </View>
    </View>
  );
}

/** Shimmering placeholder block. */
export function Skeleton({ w, h, r = 12 }: { w: number | `${number}%`; h: number; r?: number }) {
  const { t } = useTheme();
  const o = useSharedValue(0.55);
  useEffect(() => { o.set(withRepeat(withTiming(1, { duration: 900 }), -1, true)); }, [o]);
  const s = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[{ width: w, height: h, borderRadius: r, backgroundColor: t.surfaceTrack }, s]} />;
}
