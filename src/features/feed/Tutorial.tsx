import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';
import { Modal, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { Confetti } from '@/components/Confetti';
import { Icon } from '@/components/Icon';
import { T } from '@/components/Text';
import type { FeedFit } from '@/lib/types';
import { springs } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';

import { CARD_W } from './DeckCard';

/** Set to "pending" when onboarding finishes; the feed then runs the guided first vote once. */
const KEY = 'dod-tutorial-v1';
export const tutorialStore = {
  start: () => AsyncStorage.setItem(KEY, 'pending').catch(() => {}),
  finish: () => AsyncStorage.setItem(KEY, 'done').catch(() => {}),
  isPending: async () => (await AsyncStorage.getItem(KEY).catch(() => null)) === 'pending',
};

export const PRACTICE_ID = 'practice-fit';

/** Used when the feed is empty during the tutorial, so a new user always has something to swipe. */
export function practiceFit(): FeedFit {
  const photo = require('../../../assets/demo/aarav.jpg');
  return {
    id: PRACTICE_ID, userId: PRACTICE_ID, username: 'aarav.fits', avatarUrl: photo, streak: 7, photoUrl: photo,
    caption: 'Sunday brunch fit', occasion: null, tags: ['Streetwear', 'Oversized'], liveUntil: Date.now() + 30_000, voters: 312,
  };
}

function Nudge({ dir, children, style }: { dir: 1 | -1 | 0; children: React.ReactNode; style: object }) {
  const reduced = useReducedMotion();
  const x = useSharedValue(0);
  useEffect(() => {
    if (reduced || !dir) return;
    x.set(withRepeat(withSequence(withTiming(dir * 10, { duration: 520 }), withTiming(0, { duration: 520 })), -1));
  }, [dir, reduced, x]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return <Animated.View style={[{ position: 'absolute' }, style, st]}>{children}</Animated.View>;
}

function Mark({ label, bg, fg }: { label: string; bg: string; fg: string }) {
  return (
    <View style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, backgroundColor: bg, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 6 }}>
      <T v="bodyStrong" style={{ color: fg }}>{label}</T>
    </View>
  );
}

/** TUT-01: coach marks over the top card. Touches pass through to the card. */
export function CoachMarks({ cardW, cardH }: { cardW: number; cardH: number }) {
  const s = cardW / CARD_W;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center' }]} accessibilityLiveRegion="polite"
      accessibilityLabel="Swipe right for Drip, left for Drop. You have 30 seconds to decide.">
      <View style={{ width: cardW, height: cardH }}>
        <Nudge dir={0} style={{ left: 8 * s, top: 34 * s }}><Mark label="⏱ 30s to decide" bg="#FFD464" fg="#24070F" /></Nudge>
        <Nudge dir={1} style={{ right: -6, top: 236 * s }}><Mark label="Swipe right → Drip" bg="#FF5E5E" fg="#FFFFFF" /></Nudge>
        <Nudge dir={-1} style={{ left: -6, top: 316 * s }}><Mark label="← Swipe left = Drop" bg="#A1E3FF" fg="#24070F" /></Nudge>
      </View>
    </View>
  );
}

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export type TutorialRewardState = { practice: true } | { practice: false; streak: number } | null;

/** TUT-02: first-vote reward, over the feed. */
export function TutorialReward({ reward, onClose }: { reward: TutorialRewardState; onClose: () => void }) {
  const { t } = useTheme();
  const { width, height } = useWindowDimensions();
  const pop = useSharedValue(0.6);
  useEffect(() => { if (reward) { pop.set(0.6); pop.set(withSpring(1, springs.verdictPop)); } }, [reward, pop]);
  const st = useAnimatedStyle(() => ({ opacity: Math.min(1, pop.value * 1.6 - 0.6), transform: [{ scale: pop.value }] }));
  if (!reward) return null;
  const today = (new Date().getDay() + 6) % 7;
  const practice = reward.practice;
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: t.overlayScrim, alignItems: 'center', justifyContent: 'center', padding: 24 }]}>
        <Animated.View accessibilityViewIsModal style={[{ width: '100%', maxWidth: 360, borderRadius: 34, padding: 26, alignItems: 'center',
          backgroundColor: t.surfaceSheet, borderWidth: 1, borderColor: t.glassStroke }, st]}>
          <View style={{ width: 120, height: 120, borderRadius: 60, backgroundColor: t.accentGoldSoft, alignItems: 'center', justifyContent: 'center',
            shadowColor: '#FFB800', shadowOpacity: 0.5, shadowRadius: 30, shadowOffset: { width: 0, height: 0 } }}>
            <Icon name="streak" size={68} active />
          </View>
          <T v="displayL" center style={{ marginTop: 18 }} accessibilityRole="header">
            {practice ? 'You’ve got it' : `Streak ${reward.streak}`}
          </T>
          <T v="body" c="textSecondary" center style={{ marginTop: 8 }}>
            {practice
              ? 'That one was practice. Vote on a real fit to light your streak.'
              : reward.streak > 1 ? 'Nice vote. Come back tomorrow to keep the flame alive.' : 'You voted your first fit. Come back tomorrow to keep the flame alive.'}
          </T>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 18 }} accessibilityLabel={practice ? 'Your week' : 'Today counts toward your streak'}>
            {DAYS.map((d, i) => {
              const lit = !practice && i === today;
              return (
                <View key={i} style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: lit ? t.brandTimer : t.surfaceTrack }}>
                  <T v="micro" c={lit ? 'textOnGold' : 'textSecondary'}>{d}</T>
                </View>
              );
            })}
          </View>
          <Button label="Keep voting" style={{ alignSelf: 'stretch', marginTop: 22 }} onPress={onClose} />
        </Animated.View>
        {!practice ? <Confetti width={width} height={height} originY={0.35} /> : null}
      </View>
    </Modal>
  );
}
