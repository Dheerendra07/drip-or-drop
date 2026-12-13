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
}

export interface Stats {
  fits: number;
  avgPct: number;
  votesGiven: number;
  streak: number;
  streakBest: number;
  credits: number;
  votesToNextCredit: number;
  uploadPausedUntil: number | null;
}

export interface BoardEntry {
  fitId: string;
  userId: string;
  username: string;
  avatarUrl: string | null;
  photoUrl: Photo;
  pct: number;
  votes: number;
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
    network: 'You’re offline. Check your connection and try again.',
  };
  for (const k of Object.keys(map)) if (code.includes(k)) return map[k];
  return 'Something glitched. Give it another go.';
}
