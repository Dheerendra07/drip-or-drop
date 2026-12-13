export type Vote = 1 | -1;

/** Remote URL, local file uri, or a bundled image (require()). */
export type Photo = string | number;

export interface Profile {
  id: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  vibes: string[];
  streakCount: number;
  onboarded: boolean;
  showScore: boolean;
  notify: NotifyPrefs;
}

export interface NotifyPrefs {
  results: boolean;
  friends: boolean;
  board: boolean;
  streak: boolean;
  weekly: boolean;
}

export interface FeedFit {
  id: string;
  userId: string;
  username: string;
  avatarUrl: Photo | null;
  streak: number;
  photoUrl: Photo;
  caption: string | null;
  occasion: string | null;
  tags: string[];
  /** epoch ms */
  liveUntil: number;
  voters: number;
}

export interface VoteResult {
  agreePct: number;
  drip: number;
  drop: number;
  streak: number;
  streakUp: boolean;
  /** a weekly streak freeze covered yesterday */
  froze: boolean;
  /** streak just hit 7 / 30 / 100 / 365 (comes with a bonus upload) */
  milestone: boolean;
  credits: number;
  creditEarned: boolean;
  votesGiven: number;
}

export interface FitResult {
  id: string;
  drip: number;
  drop: number;
  total: number;
  pct: number;
  liveUntil: number;
  isLive: boolean;
  rankToday: number;
  ranked: boolean;
}

export interface MyFit {
  id: string;
  photoUrl: Photo;
  caption: string | null;
  drip: number;
  drop: number;
  createdAt: number;
  liveUntil: number;
  /** removed = taken down after reports (RES-05) */
  status: 'active' | 'removed';
}

export interface Stats {
  fits: number;
  avgPct: number;
  votesGiven: number;
  streak: number;
  streakBest: number;
  votedToday: boolean;
  /** this week's streak freeze is unused */
  freezeReady: boolean;
  credits: number;
  votesToNextCredit: number;
  uploadPausedUntil: number | null;
  /** best Drip % on a fit with 3+ votes */
  bestPct: number | null;
  /** best daily rank on a ranked fit (1 = Fit of the Day) */
  bestRank: number | null;
  daysPosted: number;
  followers: number;
  following: number;
}

export type BoardPeriod = 'today' | 'week';

export interface BoardEntry {
  fitId: string;
  userId: string;
  username: string;
  avatarUrl: Photo | null;
  photoUrl: Photo;
  pct: number;
  votes: number;
  /** ranked fits this person has in the period */
  fitCount: number;
}

export interface PublicProfile {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: Photo | null;
  vibes: string[];
  city: string | null;
  streak: number;
  fits: number;
  /** null when they hide their score */
  avgPct: number | null;
  weekRank: number | null;
  followers: number;
  following: number;
  isMe: boolean;
  isFollowing: boolean;
  followsYou: boolean;
  mutuals: { username: string; avatarUrl: Photo | null }[];
  best: { id: string; photoUrl: Photo; caption: string | null; votes: number; pct: number | null }[];
}

export type ActivityItem =
  | { kind: 'result'; at: number; fitId: string; photoUrl: Photo; caption: string | null; pct: number; votes: number }
  | { kind: 'removed'; at: number; fitId: string; photoUrl: Photo; caption: string | null }
  | { kind: 'follow'; at: number; userId: string; username: string; avatarUrl: Photo | null; iFollow: boolean };

export interface Activity {
  seenAt: number;
  items: ActivityItem[];
}

/** YYYY-MM-DD strings (server days) */
export interface ActiveDays {
  active: string[];
  frozen: string[];
}

export interface Restriction {
  until: number;
  reason: string | null;
  fitId: string | null;
  photoUrl: Photo | null;
  appealed: boolean;
}

export interface RemovedFit {
  id: string;
  photoUrl: Photo;
  reason: string | null;
  removedAt: number | null;
}

export interface ClientConfig {
  minVersion: string;
  latestVersion: string;
  storeUrlIos: string;
  storeUrlAndroid: string;
  whatsNew: { title: string; body: string }[];
}

export interface NewFit {
  /** local file uri (already cropped to 4:5) */
  imageUri: string;
  caption: string;
  occasion: string | null;
  tags: string[];
  audience: 'everyone' | 'nearby';
}

export type ReportReason = 'nudity' | 'hate' | 'harassment' | 'spam' | 'minor' | 'not_me' | 'other';

export class ApiError extends Error {
  code: string;
  constructor(code: string, message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

/** Human copy for server error codes. */
export function errorCopy(e: unknown): string {
  const code = e instanceof ApiError ? e.code : String((e as Error)?.message ?? e);
  const map: Record<string, string> = {
    too_young: 'Drip or Drop is for people 18 and over.',
    username_taken: 'That username is taken, try another.',
    no_credits: 'No uploads left today. Vote on 10 fits to earn one.',
    uploads_paused: 'Uploads are paused on your account for now.',
    fit_closed: 'Too late, that fit just closed.',
    user_not_found: 'That profile isn’t available.',
    already_appealed: 'You’ve already appealed. We’ll get back to you in the app.',
    network: 'You’re offline. Check your connection and try again.',
  };
  for (const k of Object.keys(map)) if (code.includes(k)) return map[k];
  return 'Something glitched. Give it another go.';
}
