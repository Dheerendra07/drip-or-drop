import type {
  ActiveDays, Activity, BoardEntry, BoardPeriod, ClientConfig, FeedFit, FitResult, MyFit, NewFit, NotifyPrefs, Profile,
  PublicProfile, RemovedFit, ReportReason, Restriction, Stats, Vote, VoteResult,
} from './types';

export type AuthChannel = { kind: 'email'; email: string } | { kind: 'phone'; phone: string };
export type Unsubscribe = () => void;

/** Everything the screens need from a backend. Implemented by Supabase and by an in-memory demo. */
export interface Api {
  readonly mode: 'supabase' | 'demo';

  /** works signed out: minimum app version, store links (SYS-06) */
  clientConfig(): Promise<ClientConfig>;

  // auth
  getUserId(): Promise<string | null>;
  onAuthChange(cb: (userId: string | null) => void): Unsubscribe;
  sendCode(to: AuthChannel): Promise<void>;
  verifyCode(to: AuthChannel, code: string): Promise<void>;
  signInWithProvider(provider: 'apple' | 'google'): Promise<void>;
  signOut(): Promise<void>;

  // profile
  getProfile(): Promise<Profile | null>;
  completeProfile(input: { username: string; displayName: string; birthdate: string; vibes: string[] }): Promise<Profile>;
  updateProfile(patch: Partial<Pick<Profile, 'displayName' | 'vibes' | 'showScore' | 'notify'>>): Promise<void>;
  setAvatar(localUri: string): Promise<string>;
  usernameAvailable(username: string): Promise<boolean>;
  stats(): Promise<Stats>;
  myFits(): Promise<MyFit[]>;

  // voting
  feed(limit?: number): Promise<FeedFit[]>;
  vote(fitId: string, value: Vote): Promise<VoteResult>;
  report(fitId: string, reason: ReportReason, block: boolean): Promise<void>;
  block(userId: string): Promise<void>;

  // uploading + results
  createFit(input: NewFit): Promise<{ id: string; liveUntil: number }>;
  fitResult(fitId: string): Promise<FitResult>;
  watchFit(fitId: string, cb: (r: { drip: number; drop: number }) => void): Unsubscribe;

  // board
  leaderboard(period?: BoardPeriod, friends?: boolean): Promise<BoardEntry[]>;

  // people
  profile(username: string): Promise<PublicProfile>;
  setFollow(userId: string, on: boolean): Promise<void>;
  activity(): Promise<Activity>;
  markActivitySeen(): Promise<void>;
  /** YYYY-MM-DD, at most 62 days apart */
  activeDays(from: string, to: string): Promise<ActiveDays>;

  // moderation
  removedFit(fitId: string): Promise<RemovedFit | null>;
  restriction(): Promise<Restriction | null>;
  appeal(message?: string): Promise<void>;

  // account
  requestDeletion(): Promise<void>;
}

export const DEFAULT_NOTIFY: NotifyPrefs = { results: true, friends: true, board: true, streak: true, weekly: false };

export const VIBES = ['Streetwear', 'Minimal', 'Desi', 'Old money', 'Y2K', 'Vintage', 'Gym fits', 'Sneakerhead', 'Office', 'Party', 'Boho', 'Techwear'] as const;
export const OCCASIONS = ['Casual', 'Date night', 'Office', 'Wedding', 'Party', 'Campus', 'Travel', 'Gym'] as const;
