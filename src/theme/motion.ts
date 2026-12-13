// Spring specs from the handoff (mass 1, stiffness k, damping c).
// Same numbers as the coded motion lab and the Figma "Motion & springs" board.
import type { WithSpringConfig } from 'react-native-reanimated';

const s = (stiffness: number, damping: number): WithSpringConfig => ({ mass: 1, stiffness, damping });

export const springs = {
  cardSnapBack: s(520, 30),
  cardThrow: s(140, 18),
  nextCardRise: s(300, 24),
  press: s(700, 22),
  lensFollow: s(900, 48),
  lensSettle: s(420, 24),
  sheetOpen: s(260, 22),
  sheetClose: s(460, 36),
  stagger: s(420, 22),
  liveScore: s(120, 18),
  meter: s(160, 20),
  verdictPop: s(300, 14),
  badgeDrop: s(260, 12),
  toast: s(320, 24),
} as const;

/** Swipe vote thresholds. */
export const VOTE_DISTANCE = 100;
export const VOTE_VELOCITY = 700;
export const THROW_MIN_VELOCITY = 1400;
export const THROW_TARGET = 560;

/** Pure helpers (unit-tested). */
export function voteDirection(translationX: number, velocityX: number): 1 | -1 | 0 {
  'worklet';
  if (translationX > VOTE_DISTANCE || velocityX > VOTE_VELOCITY) return 1;
  if (translationX < -VOTE_DISTANCE || velocityX < -VOTE_VELOCITY) return -1;
  return 0;
}

export function lensStretch(velocity: number): number {
  'worklet';
  return 1 + Math.min(Math.abs(velocity) / 2200, 0.4);
}

export function magnify(distance: number): number {
  'worklet';
  return 1 + 0.3 * Math.max(0, 1 - distance / 70);
}

export function heatLevel(pct: number): 0 | 1 | 2 | 3 {
  if (pct > 80) return 3;
  if (pct > 60) return 2;
  if (pct > 35) return 1;
  return 0;
}

export const HEAT_LABELS = ['Cold', 'Warm', 'Hot', 'Fire'] as const;
