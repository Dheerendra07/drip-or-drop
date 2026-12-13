import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

const COLORS = ['#FF5E5E', '#FFD464', '#A1E3FF', '#E23C64', '#FECF6A'];

/** One burst of brand-coloured confetti from a point (default: centre). Skipped under Reduce Motion. */
export function Confetti({ width, height, originY = 0.5, count = 36 }: { width: number; height: number; originY?: number; count?: number }) {
  const reduced = useReducedMotion();
  const [parts] = useState(() => Array.from({ length: count }, (_, i) => ({
    i, a: Math.random() * Math.PI * 2, v: 260 + Math.random() * 420, r: Math.random() * 360, c: COLORS[i % COLORS.length],
  })));
  if (reduced) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {parts.map((p) => <Piece key={p.i} p={p} cx={width / 2} cy={height * originY} />)}
    </View>
  );
}

function Piece({ p, cx, cy }: { p: { a: number; v: number; r: number; c: string }; cx: number; cy: number }) {
  const t = useSharedValue(0);
  useEffect(() => { t.set(withTiming(1, { duration: 2200, easing: Easing.linear })); }, [t]);
  const st = useAnimatedStyle(() => {
    const s = t.value * 2.2;
    const x = (Math.cos(p.a) * p.v * (1 - Math.exp(-s * 1.6))) / 1.6;
    const y = (Math.sin(p.a) * p.v * (1 - Math.exp(-s * 1.6))) / 1.6 - 300 * s + 450 * s * s;
    return { opacity: 1 - t.value, transform: [{ translateX: cx + x }, { translateY: cy + y }, { rotate: `${p.r + s * 400}deg` }, { scaleY: Math.cos(s * 8) }] };
  });
  return <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: 8, height: 14, borderRadius: 2, backgroundColor: p.c }, st]} />;
}
