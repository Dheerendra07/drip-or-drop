import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming, withDelay, Easing } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { HeatMeter, TimerRing } from '@/components/Meters';
import { Glows } from '@/components/Screen';
import { T } from '@/components/Text';
import { api } from '@/lib';
import { haptic } from '@/lib/haptics';
import { verdictFor } from '@/lib/verdict';
import { springs } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';

/** Number that chases its target on a spring (k120 c18), in JS so it can render as text. */
function useSpringNumber(target: number, k = 120, c = 18) {
  const [v, setV] = useState(target);
  const s = useRef({ x: target, v: 0 });
  useEffect(() => {
    let raf = 0; let last = Date.now();
    const step = () => {
      const now = Date.now(); let dt = Math.min(0.05, (now - last) / 1000); last = now;
      while (dt > 0) { const h = Math.min(dt, 0.008); const a = -k * (s.current.x - target) - c * s.current.v; s.current.v += a * h; s.current.x += s.current.v * h; dt -= h; }
      setV(s.current.x);
      if (Math.abs(s.current.x - target) > 0.05 || Math.abs(s.current.v) > 0.05) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, k, c]);
  return v;
}

function Bubble({ drip, x, onDone }: { drip: boolean; x: number; onDone: () => void }) {
  const { t } = useTheme();
  const y = useSharedValue(0), o = useSharedValue(0), s = useSharedValue(0.3);
  useEffect(() => {
    o.set(withTiming(1, { duration: 150 }));
    s.set(withSpring(1, { mass: 1, stiffness: 500, damping: 16 }));
    y.set(withTiming(-150, { duration: 1300, easing: Easing.out(Easing.quad) }));
    o.set(withDelay(700, withTiming(0, { duration: 600 })));
    const id = setTimeout(onDone, 1400);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const st = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateY: y.value }, { translateX: Math.sin(y.value / 25) * 8 }, { scale: s.value }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x, top: 0, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
      backgroundColor: drip ? t.accentDripSoft : t.accentDropSoft, borderWidth: 1, borderColor: drip ? 'rgba(255,94,94,0.4)' : 'rgba(56,182,232,0.4)' }, st]}>
      <Icon name={drip ? 'drip' : 'drop'} size={26} active />
    </Animated.View>
  );
}

const CONFETTI = ['#FF5E5E', '#FFD464', '#A1E3FF', '#E23C64', '#FECF6A'];
function Confetti({ width, height }: { width: number; height: number }) {
  const [parts] = useState(() => Array.from({ length: 36 }, (_, i) => ({ i, a: Math.random() * Math.PI * 2, v: 260 + Math.random() * 420, r: Math.random() * 360, c: CONFETTI[i % 5] })));
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>{parts.map((p) => <Piece key={p.i} p={p} cx={width / 2} cy={height * 0.5} />)}</View>;
}
function Piece({ p, cx, cy }: { p: { a: number; v: number; r: number; c: string }; cx: number; cy: number }) {
  const t = useSharedValue(0);
  useEffect(() => { t.set(withTiming(1, { duration: 2200, easing: Easing.linear })); }, [t]);
  const st = useAnimatedStyle(() => {
    const s = t.value * 2.2;
    const x = Math.cos(p.a) * p.v * (1 - Math.exp(-s * 1.6)) / 1.6;
    const y = Math.sin(p.a) * p.v * (1 - Math.exp(-s * 1.6)) / 1.6 - 300 * s + 450 * s * s;
    return { opacity: 1 - t.value, transform: [{ translateX: cx + x }, { translateY: cy + y }, { rotate: `${p.r + s * 400}deg` }, { scaleY: Math.cos(s * 8) }] };
  });
  return <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: 8, height: 14, borderRadius: 2, backgroundColor: p.c }, st]} />;
}

/** UP-07 → RES-01 → RES-02/03: going live, live results, verdict. */
export default function Live() {
  const { t } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { id, until, photo } = useLocalSearchParams<{ id: string; until: string; photo?: string }>();
  const [liveUntil] = useState(() => Number(until) || Date.now() + 30000);
  const [now, setNow] = useState(() => Date.now());
  const [counts, setCounts] = useState({ drip: 0, drop: 0 });
  const [final, setFinal] = useState<{ pct: number; total: number; rank: number; ranked: boolean } | null>(null);
  const [bubbles, setBubbles] = useState<{ k: number; drip: boolean; x: number }[]>([]);
  const prev = useRef({ drip: 0, drop: 0 });
  const key = useRef(0);
  const intro = useSharedValue(0);
  const pop = useSharedValue(1);
  const badge = useSharedValue(0);

  const left = Math.max(0, liveUntil - now);
  const total = counts.drip + counts.drop;
  const livePct = total ? (100 * counts.drip) / total : 0;
  const shown = useSpringNumber(final ? final.pct : livePct);

  const apply = (c: { drip: number; drop: number }) => {
    const dDrip = Math.max(0, c.drip - prev.current.drip), dDrop = Math.max(0, c.drop - prev.current.drop);
    prev.current = c;
    setCounts(c);
    const add: typeof bubbles = [];
    for (let i = 0; i < Math.min(4, dDrip); i++) add.push({ k: key.current++, drip: true, x: Math.random() < 0.5 ? 20 + Math.random() * 60 : width - 70 - Math.random() * 60 });
    for (let i = 0; i < Math.min(2, dDrop); i++) add.push({ k: key.current++, drip: false, x: Math.random() < 0.5 ? 20 + Math.random() * 60 : width - 70 - Math.random() * 60 });
    if (add.length) setBubbles((b) => [...b.slice(-10), ...add]);
  };

  useEffect(() => {
    intro.set(withSpring(1, springs.verdictPop));
    api.fitResult(id).then((r) => apply({ drip: r.drip, drop: r.drop })).catch(() => {});
    const off = api.watchFit(id, apply);
    // polling fallback in case realtime is blocked on the network
    const poll = setInterval(() => api.fitResult(id).then((r) => apply({ drip: r.drip, drop: r.drop })).catch(() => {}), 3000);
    const tick = setInterval(() => setNow(Date.now()), 200);
    return () => { off(); clearInterval(poll); clearInterval(tick); };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // last 5 s ticks, then the verdict
  const lastSec = useRef(99);
  useEffect(() => {
    const s = Math.ceil(left / 1000);
    if (s <= 5 && s > 0 && s !== lastSec.current) { lastSec.current = s; haptic.tick(); }
    if (left === 0 && !final) {
      const id2 = setTimeout(async () => {
        try {
          const r = await api.fitResult(id);
          apply({ drip: r.drip, drop: r.drop });
          setFinal({ pct: r.pct, total: r.total, rank: r.rankToday, ranked: r.ranked });
          pop.set(1.3); pop.set(withSpring(1, springs.verdictPop));
          badge.set(withDelay(350, withSpring(1, springs.badgeDrop)));
          haptic.reward();
        } catch { setFinal({ pct: Math.round(livePct), total, rank: 0, ranked: false }); }
      }, 1200);
      return () => clearTimeout(id2);
    }
  }, [left === 0, Math.ceil(left / 1000)]); // eslint-disable-line react-hooks/exhaustive-deps

  const photoStyle = useAnimatedStyle(() => ({ opacity: intro.value, transform: [{ scale: 0.9 + 0.1 * intro.value }] }));
  const numStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const badgeStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, badge.value * 2), transform: [{ translateY: (1 - badge.value) * -60 }, { rotate: `${(1 - badge.value) * -22 + 8}deg` }] }));

  const v = final ? verdictFor(final.pct, final.total) : null;
  const photoW = Math.min(230, width * 0.58);
  const hot = left <= 5000;

  return (
    <View style={{ flex: 1, backgroundColor: t.bgBase, paddingTop: insets.top }}>
      <Glows />
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, height: 56, gap: 10 }}>
        <IconButton icon="close" label={final ? 'Close' : 'Close, your fit stays live'} onPress={() => router.replace('/(tabs)')} />
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {!final ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#FF5E5E' }} /> : null}
          <T v="bodyStrong">{final ? 'Your verdict' : 'Your fit is being judged'}</T>
        </View>
        {!final ? <TimerRing progress={left / 30000} seconds={Math.ceil(left / 1000)} size={56} /> : <View style={{ width: 56 }} />}
      </View>

      <View style={{ alignItems: 'center', marginTop: 8 }}>
        <Animated.View style={photoStyle}>
          <Image source={photo || undefined} contentFit="cover" style={{ width: photoW, height: photoW * 1.25, borderRadius: 28, backgroundColor: t.surfaceTrack,
            borderWidth: hot && !final ? 3 : 0, borderColor: t.stateError }} />
          {final?.ranked && final.rank <= 10 ? (
            <Animated.View style={[{ position: 'absolute', right: -24, top: 18, flexDirection: 'row', gap: 5, alignItems: 'center', paddingVertical: 7, paddingLeft: 8, paddingRight: 12,
              borderRadius: 999, backgroundColor: t.brandTimer }, badgeStyle]}>
              <Icon name="crown" size={18} color={t.textOnGold} /><T v="callout" c="textOnGold">{final.rank === 1 ? 'Fit of the Day' : `#${final.rank} today`}</T>
            </Animated.View>
          ) : null}
        </Animated.View>
        <View pointerEvents="none" style={{ position: 'absolute', top: photoW * 1.25 - 20, left: 0, right: 0 }}>
          {bubbles.map((b) => <Bubble key={b.k} drip={b.drip} x={b.x} onDone={() => setBubbles((all) => all.filter((x) => x.k !== b.k))} />)}
        </View>
      </View>

      <View style={{ flex: 1, paddingHorizontal: 24, justifyContent: 'center' }}>
        <Animated.View style={[{ alignItems: 'center' }, numStyle]} accessibilityLiveRegion="polite" accessibilityLabel={`${Math.round(shown)} percent Drip`}>
          <T v="displayXL" style={{ fontSize: 88, lineHeight: 92, color: shown > 70 ? t.textAccent : t.textPrimary }}>{total || final ? `${Math.round(shown)}%` : '—'}</T>
        </Animated.View>
        {v ? (
          <View style={{ alignItems: 'center', gap: 6 }}>
            <T v="title" center>{v.title}</T>
            <T v="callout" c="textSecondary" center>{v.body}</T>
          </View>
        ) : (
          <T v="callout" c="textSecondary" center>{total ? `Drip so far · ${counts.drip} of ${total} votes` : 'Waiting for the first votes…'}</T>
        )}
        <View style={{ marginTop: 18 }}><HeatMeter pct={final ? final.pct : livePct} /></View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          {[[counts.drip, 'Drip', 'textAccent'], [counts.drop, 'Drop', 'textDrop'], [total, 'votes', 'textPrimary']].map(([n, l, c]) => (
            <View key={l as string} style={{ flex: 1, padding: 12, borderRadius: 20, backgroundColor: t.surfaceCard, borderWidth: 1, borderColor: t.strokeSubtle }}>
              <T v="numberM" c={c as 'textAccent'}>{n}</T><T v="caption" c="textSecondary">{l}</T>
            </View>
          ))}
        </View>
      </View>

      <View style={{ paddingHorizontal: 24, paddingBottom: Math.max(insets.bottom, 16), paddingTop: 8 }}>
        {final ? (
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Button kind="secondary" label="Share" icon="share" style={{ flex: 1 }}
              onPress={() => Share.share({ message: `My fit got ${final.pct}% Drip on Drip or Drop 🔥 Rate fits in 30 seconds.` }).catch(() => {})} />
            <Button label="Done" style={{ flex: 1.4 }} onPress={() => router.replace('/(tabs)')} />
          </View>
        ) : (
          <T v="caption" c="textSecondary" center>{Math.ceil(left / 1000)} seconds left · keep the app open for the reveal</T>
        )}
      </View>
      {final && final.pct >= 70 && final.total >= 3 ? <Confetti width={width} height={height} /> : null}
    </View>
  );
}
