import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useImperativeHandle, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation, interpolate, useAnimatedReaction, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Rect } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { Avatar } from '@/components/Avatar';
import { T } from '@/components/Text';
import type { FeedFit, Vote } from '@/lib/types';
import { springs, THROW_MIN_VELOCITY, THROW_TARGET, voteDirection } from '@/theme/motion';

export const CARD_W = 361;
export const CARD_H = 540;
const PERIM = 2 * (CARD_W + CARD_H - 5 * 2) - (4 - Math.PI) * 2 * 32;

export interface CardHandle { throwCard: (dir: Vote) => void }

interface Props {
  fit: FeedFit;
  depth: number;
  now: number;
  width: number;
  /** shared with the deck so cards underneath + vote buttons react to the drag */
  topX: SharedValue<number>;
  rise: SharedValue<number>;
  onVote: (fit: FeedFit, v: Vote) => void;
  onGone: (fit: FeedFit) => void;
  onMissed: (fit: FeedFit) => void;
  onOpenActions: (fit: FeedFit) => void;
  ref?: Ref<CardHandle>;
}

function fmt(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `00:${String(s).padStart(2, '0')}`;
}

export const DeckCard = memo(function DeckCard({ fit, depth, now, width, topX, rise, onVote, onGone, onMissed, onOpenActions, ref }: Props) {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const missed = useSharedValue(0);
  const gone = useSharedValue(0);
  const isTop = depth === 0;
  const scale = width / CARD_W;
  const left = fit.liveUntil - now;
  const hot = left <= 5000;

  // keep the deck informed about the top card's drag
  useAnimatedReaction(() => (isTop ? x.value : null), (v) => { if (v !== null) topX.set(v); });

  // a card that leaves the screen is done
  useAnimatedReaction(() => Math.abs(x.value) > THROW_TARGET - 60 || y.value < -700, (out, prev) => {
    if (out && !prev && !gone.value) { gone.set(1); scheduleOnRN(onGone, fit); }
  });

  // animates the throw; safe to call from the UI thread (gesture) or JS (buttons, VoiceOver)
  const animateThrow = (dir: Vote, velocity: number) => {
    'worklet';
    x.set(withSpring(dir * THROW_TARGET, { ...springs.cardThrow, velocity: dir * Math.max(Math.abs(velocity), THROW_MIN_VELOCITY) }));
    y.set(withSpring(y.value + 40, springs.cardThrow));
    rise.set(withSpring(1, springs.nextCardRise));
  };
  const throwFromGesture = (dir: Vote, velocity: number) => {
    'worklet';
    if (gone.value) return;
    animateThrow(dir, velocity);
    scheduleOnRN(onVote, fit, dir);
  };
  const throwCard = (dir: Vote) => {
    if (gone.value || left <= 0) return;
    animateThrow(dir, 0);
    onVote(fit, dir);
  };

  useImperativeHandle(ref, () => ({ throwCard: (dir: Vote) => throwCard(dir) }));

  // time ran out on the top card: “Missed it”, then float away
  useEffect(() => {
    if (!isTop || left > 0 || gone.value) return;
    missed.set(withTiming(1, { duration: 250 }));
    const id = setTimeout(() => { onMissed(fit); y.set(withSpring(-900, springs.cardThrow)); rise.set(withSpring(1, springs.nextCardRise)); }, 900);
    return () => clearTimeout(id);
  }, [isTop, left <= 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const pan = usePanGesture({
    enabled: isTop && left > 0,
    minDistance: 6,
    onUpdate: (e) => { 'worklet'; x.set(e.translationX); y.set(e.translationY * 0.5); },
    onDeactivate: (e) => {
      'worklet';
      const dir = voteDirection(e.translationX, e.velocityX);
      if (dir !== 0) throwFromGesture(dir, e.velocityX);
      else { x.set(withSpring(0, { ...springs.cardSnapBack, velocity: e.velocityX })); y.set(withSpring(0, springs.cardSnapBack)); }
    },
  });
  const tap = useTapGesture({ enabled: isTop, onActivate: () => { 'worklet'; scheduleOnRN(onOpenActions, fit); } });
  const gesture = useCompetingGestures(pan, tap);

  const cardStyle = useAnimatedStyle(() => {
    if (isTop) {
      return {
        opacity: 1 - missed.value * 0.15,
        transform: [{ translateX: x.value }, { translateY: y.value }, { rotate: `${x.value / 18}deg` }, { scale }],
      };
    }
    const p = Math.max(Math.min(1, Math.abs(topX.value) / 150), rise.value);
    const fromY = depth === 1 ? 16 : 30, toY = depth === 1 ? 0 : 16;
    const fromS = depth === 1 ? 0.94 : 0.88, toS = depth === 1 ? 1 : 0.94;
    return {
      opacity: depth === 1 ? 0.75 + 0.25 * p : 0.45 + 0.3 * p,
      transform: [{ translateY: fromY + (toY - fromY) * p }, { scale: (fromS + (toS - fromS) * p) * scale }],
    };
  });
  const dripStamp = useAnimatedStyle(() => {
    const p = interpolate(x.value, [0, 90], [0, 1], Extrapolation.CLAMP);
    return { opacity: p, transform: [{ rotate: '-14deg' }, { scale: 1.4 - 0.4 * p }] };
  });
  const dropStamp = useAnimatedStyle(() => {
    const p = interpolate(x.value, [0, -90], [0, 1], Extrapolation.CLAMP);
    return { opacity: p, transform: [{ rotate: '14deg' }, { scale: 1.4 - 0.4 * p }] };
  });
  const missStyle = useAnimatedStyle(() => ({ opacity: missed.value }));

  const progress = Math.max(0, Math.min(1, left / 30000));
  const card = (
    <Animated.View
      style={[styles.card, { width: CARD_W, height: CARD_H, marginLeft: -CARD_W / 2, transformOrigin: 'top' }, cardStyle]}
      accessible={isTop}
      accessibilityLabel={`${fit.caption ?? 'Outfit'} by ${fit.username}. ${Math.ceil(left / 1000)} seconds left.`}
      accessibilityHint="Swipe right for Drip, left for Drop, or use the buttons below. Tap for more options."
      accessibilityActions={[{ name: 'drip', label: 'Drip' }, { name: 'drop', label: 'Drop' }, { name: 'activate', label: 'More options' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'drip') throwCard(1);
        else if (e.nativeEvent.actionName === 'drop') throwCard(-1);
        else onOpenActions(fit);
      }}>
      <Image source={fit.photoUrl} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} recyclingKey={fit.id} />
      <LinearGradient colors={['rgba(16,3,7,0)', 'rgba(16,3,7,0.88)']} style={styles.shade} />
      {isTop ? (
        <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
          <Rect x={2.5} y={2.5} width={CARD_W - 5} height={CARD_H - 5} rx={32} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth={5} />
          <Rect x={2.5} y={2.5} width={CARD_W - 5} height={CARD_H - 5} rx={32} fill="none" stroke={hot ? '#FF6B6B' : '#FFD464'} strokeWidth={5}
            strokeLinecap="round" strokeDasharray={`${PERIM}`} strokeDashoffset={PERIM * (1 - progress)} opacity={hot ? 0.6 + 0.4 * Math.abs(Math.sin(now / 160)) : 1} />
        </Svg>
      ) : null}
      <View style={[styles.pill, { left: 16, backgroundColor: hot ? 'rgba(196,30,58,0.9)' : 'rgba(20,4,9,0.5)' }]}>
        <T v="numberS" style={{ color: '#fff' }}>{fmt(left)}</T>
      </View>
      <View style={[styles.pill, { right: 16 }]}>
        <View style={styles.live} />
        <T v="numberS" style={{ color: '#fff', fontSize: 13 }}>{fit.voters} voting</T>
      </View>
      <Animated.View style={[styles.stamp, { left: 22, backgroundColor: '#E23C64' }, dripStamp]}><T v="displayL" style={{ color: '#fff' }}>DRIP</T></Animated.View>
      <Animated.View style={[styles.stamp, { right: 22, backgroundColor: '#1A6E99' }, dropStamp]}><T v="displayL" style={{ color: '#fff' }}>DROP</T></Animated.View>
      <View style={styles.info}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Avatar src={fit.avatarUrl} size={32} name={fit.username} />
          <T v="bodyStrong" style={{ color: '#fff' }}>@{fit.username}</T>
        </View>
        {fit.caption ? <T v="title" style={{ color: '#fff', marginTop: 8 }} numberOfLines={2}>{fit.caption}</T> : null}
        {fit.tags.length || fit.occasion ? (
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
            {[fit.occasion, ...fit.tags].filter(Boolean).slice(0, 3).map((tag) => (
              <View key={tag} style={styles.tag}><T v="caption" style={{ color: '#fff' }}>{tag}</T></View>
            ))}
          </View>
        ) : null}
      </View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.miss, missStyle]}><T v="displayL" style={{ color: '#fff' }}>Missed it</T></Animated.View>
    </Animated.View>
  );
  return isTop ? <GestureDetector gesture={gesture}>{card}</GestureDetector> : card;
});

const styles = StyleSheet.create({
  card: { position: 'absolute', top: 0, left: '50%', borderRadius: 34, overflow: 'hidden', backgroundColor: '#140409',
    shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 30, shadowOffset: { width: 0, height: 24 }, elevation: 12 },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '56%' },
  pill: { position: 'absolute', top: 16, height: 32, paddingHorizontal: 12, borderRadius: 999, flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(20,4,9,0.5)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' },
  live: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#FF5E5E' },
  stamp: { position: 'absolute', top: 72, paddingHorizontal: 16, paddingVertical: 4, borderRadius: 14, borderWidth: 4, borderColor: '#fff' },
  info: { position: 'absolute', left: 18, right: 18, bottom: 18 },
  tag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(36,7,15,0.58)' },
  miss: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(16,3,7,0.55)' },
});
