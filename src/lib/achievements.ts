import type { Stats } from './types';

/** Icon names from the Drip icon set (kept as strings so this file stays free of React imports). */
export type BadgeIcon = 'streak' | 'crown' | 'heart' | 'boost' | 'heat' | 'friends' | 'camera' | 'timer' | 'drip' | 'leaderboard' | 'occasion' | 'eye';

export interface Badge {
  key: string;
  title: string;
  /** what it takes, shown under the title */
  rule: string;
  icon: BadgeIcon;
  tone: 'gold' | 'drip';
  progress: number;
  goal: number;
  /** shown after the remaining count when a bare number would be unclear ("6 points to go") */
  unit?: string;
  earned: boolean;
}

type Def = Omit<Badge, 'progress' | 'earned'> & { value: (s: Stats) => number };

const DEFS: Def[] = [
  { key: 'first_vote', title: 'First Drip', rule: 'Cast your first vote', icon: 'heart', tone: 'drip', goal: 1, value: (s) => s.votesGiven },
  { key: 'first_fit', title: 'Debut', rule: 'Post your first fit', icon: 'camera', tone: 'drip', goal: 1, value: (s) => s.fits },
  { key: 'on_fire', title: 'On Fire', rule: '7-day streak', icon: 'streak', tone: 'gold', goal: 7, value: (s) => s.streakBest },
  { key: 'power_voter', title: 'Power voter', rule: '50 votes', icon: 'boost', tone: 'drip', goal: 50, value: (s) => s.votesGiven },
  { key: 'century', title: 'Century voter', rule: '100 votes', icon: 'timer', tone: 'drip', goal: 100, value: (s) => s.votesGiven },
  { key: 'top_10', title: 'Top 10', rule: 'Rank top 10 in a day', icon: 'leaderboard', tone: 'gold', goal: 1, value: (s) => (s.bestRank !== null && s.bestRank <= 10 ? 1 : 0) },
  { key: 'fit_of_the_day', title: 'Fit of the Day', rule: 'Ranked #1', icon: 'crown', tone: 'gold', goal: 1, value: (s) => (s.bestRank === 1 ? 1 : 0) },
  { key: 'certified', title: 'Certified fire', rule: '95%+ verdict', icon: 'heat', tone: 'drip', goal: 95, unit: 'points', value: (s) => s.bestPct ?? 0 },
  { key: 'squad', title: 'Squad goals', rule: '3 followers', icon: 'friends', tone: 'drip', goal: 3, value: (s) => s.followers },
  { key: 'daily_fit', title: 'Daily fit', rule: 'Post on 7 days', icon: 'occasion', tone: 'drip', goal: 7, value: (s) => s.daysPosted },
  { key: 'unstoppable', title: 'Unstoppable', rule: '30-day streak', icon: 'streak', tone: 'gold', goal: 30, value: (s) => s.streakBest },
  { key: 'tastemaker', title: 'Tastemaker', rule: '1,000 votes', icon: 'eye', tone: 'gold', goal: 1000, value: (s) => s.votesGiven },
];

export function badgesFor(s: Stats): Badge[] {
  return DEFS.map(({ value, ...d }) => {
    const v = Math.max(0, value(s));
    return { ...d, progress: Math.min(v, d.goal), earned: v >= d.goal };
  });
}

/** The unearned badge you're closest to (by share of the goal), for the "Next up" card. */
export function nextBadge(badges: Badge[]): Badge | null {
  const open = badges.filter((b) => !b.earned && b.goal > 1);
  if (!open.length) return null;
  return open.reduce((a, b) => (b.progress / b.goal > a.progress / a.goal ? b : a));
}

export const STREAK_MILESTONES = [7, 30, 100, 365] as const;

export const MILESTONE_BADGE: Record<number, string> = { 7: 'On Fire', 30: 'Unstoppable', 100: 'Centurion', 365: 'Legend' };
