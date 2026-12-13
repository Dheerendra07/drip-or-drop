import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Api } from './api';
import { DEFAULT_NOTIFY } from './api';
import type { BoardEntry, FeedFit, MyFit, Photo, Profile, Vote } from './types';
import { ApiError } from './types';

/**
 * In-memory backend so the whole app runs with no account and no keys.
 * Used automatically when EXPO_PUBLIC_SUPABASE_URL is empty. Any 6-digit code signs you in.
 */
const PHOTOS = {
  zoya: require('../../assets/demo/zoya.jpg'),
  aarav: require('../../assets/demo/aarav.jpg'),
  mei: require('../../assets/demo/mei.jpg'),
  kofi: require('../../assets/demo/kofi.jpg'),
} as const;

type Person = keyof typeof PHOTOS;
const PEOPLE: { who: Person; username: string; caption: string; occasion: string; tags: string[]; drip: number; streak: number }[] = [
  { who: 'zoya', username: 'zoya.wears', caption: 'Night out in Bandra', occasion: 'Party', tags: ['Streetwear', 'Cargo'], drip: 0.9, streak: 12 },
  { who: 'aarav', username: 'aarav.fits', caption: 'Sunday brunch fit', occasion: 'Casual', tags: ['Minimal', 'Knit'], drip: 0.82, streak: 7 },
  { who: 'mei', username: 'mei.daily', caption: 'Office, but make it soft', occasion: 'Office', tags: ['Old money', 'Blazer'], drip: 0.74, streak: 3 },
  { who: 'kofi', username: 'kofi.drip', caption: 'Retro road trip', occasion: 'Travel', tags: ['Vintage', 'Baggy'], drip: 0.88, streak: 21 },
];

const KEY = 'dod-demo-v1';
const ME = 'demo-user';
const MAX_FEED = 12;
export const DEMO_WINDOW_MS = 30_000;

interface DemoFit { id: string; person: number; liveUntil: number; dripP: number; drip: number; drop: number }
interface Mine { id: string; photo: Photo; caption: string | null; drip: number; drop: number; createdAt: number; liveUntil: number }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const rid = () => Math.random().toString(36).slice(2, 10);

export function createDemoApi(): Api {
  let signedIn = false;
  let profile: Profile = {
    id: ME, username: null, displayName: null, avatarUrl: null, vibes: [], streakCount: 6, onboarded: false,
    showScore: true, notify: { ...DEFAULT_NOTIFY },
  };
  let votesGiven = 9;
  let credits = 2;
  let votedToday = false;
  let served = 0;
  const feedFits: DemoFit[] = [];
  const voted = new Set<string>();
  const mine: Mine[] = [
    { id: 'm1', photo: PHOTOS.aarav, caption: 'Sunday brunch fit', drip: 271, drop: 41, createdAt: Date.now() - 864e5, liveUntil: Date.now() - 864e5 },
    { id: 'm2', photo: PHOTOS.kofi, caption: 'Thrift haul', drip: 190, drop: 23, createdAt: Date.now() - 2 * 864e5, liveUntil: Date.now() - 2 * 864e5 },
    { id: 'm3', photo: PHOTOS.mei, caption: 'Soft tailoring', drip: 120, drop: 66, createdAt: Date.now() - 3 * 864e5, liveUntil: Date.now() - 3 * 864e5 },
  ];
  const authListeners = new Set<(id: string | null) => void>();

  const persist = () => AsyncStorage.setItem(KEY, JSON.stringify({ signedIn, profile })).catch(() => {});
  const ready = AsyncStorage.getItem(KEY).then((raw) => {
    if (!raw) return;
    const s = JSON.parse(raw);
    signedIn = !!s.signedIn;
    profile = { ...profile, ...s.profile };
  }).catch(() => {});

  function topUpFeed() {
    const now = Date.now();
    for (let i = feedFits.length - 1; i >= 0; i--) if (feedFits[i].liveUntil < now) feedFits.splice(i, 1);
    while (feedFits.filter((f) => !voted.has(f.id)).length < 4 && served < MAX_FEED) {
      const person = served % PEOPLE.length;
      feedFits.push({
        id: `f${served}-${rid()}`, person, liveUntil: now + 14_000 + Math.random() * 16_000,
        dripP: PEOPLE[person].drip, drip: 20 + Math.floor(Math.random() * 60), drop: 5 + Math.floor(Math.random() * 20),
      });
      served++;
    }
  }

  const api: Api = {
    mode: 'demo',
    async getUserId() { await ready; return signedIn ? ME : null; },
    onAuthChange(cb) { authListeners.add(cb); return () => authListeners.delete(cb); },
    async sendCode() { await sleep(500); },
    async verifyCode(_to, code) {
      await sleep(500);
      if (!/^\d{6}$/.test(code)) throw new ApiError('invalid_code', 'Enter the 6-digit code');
      signedIn = true; persist(); authListeners.forEach((l) => l(ME));
    },
    async signInWithProvider() {
      await sleep(400);
      signedIn = true; persist(); authListeners.forEach((l) => l(ME));
    },
    async signOut() {
      signedIn = false; profile = { ...profile, onboarded: false }; persist(); authListeners.forEach((l) => l(null));
    },

    async getProfile() { await ready; return signedIn ? profile : null; },
    async completeProfile({ username, displayName, birthdate, vibes }) {
      await sleep(400);
      const age = (Date.now() - Date.parse(birthdate)) / (365.25 * 864e5);
      if (!(age >= 18)) throw new ApiError('too_young');
      if (PEOPLE.some((p) => p.username === username.toLowerCase())) throw new ApiError('username_taken');
      profile = { ...profile, username: username.toLowerCase(), displayName, vibes, onboarded: true };
      persist();
      return profile;
    },
    async updateProfile(patch) { profile = { ...profile, ...patch }; persist(); },
    async setAvatar(uri) { profile = { ...profile, avatarUrl: uri }; persist(); return uri; },
    async usernameAvailable(u) { await sleep(150); return !PEOPLE.some((p) => p.username === u.toLowerCase()); },
    async stats() {
      const totals = mine.map((m) => (100 * m.drip) / Math.max(1, m.drip + m.drop));
      return {
        fits: mine.length, avgPct: Math.round(totals.reduce((a, b) => a + b, 0) / Math.max(1, totals.length)),
        votesGiven, streak: profile.streakCount, streakBest: Math.max(12, profile.streakCount), credits,
        votesToNextCredit: 10 - (votesGiven % 10), uploadPausedUntil: null,
      };
    },
    async myFits(): Promise<MyFit[]> {
      return mine.map((m) => ({ id: m.id, photoUrl: m.photo, caption: m.caption, drip: m.drip, drop: m.drop, createdAt: m.createdAt, liveUntil: m.liveUntil }));
    },

    async feed(limit = 10): Promise<FeedFit[]> {
      await sleep(250);
      topUpFeed();
      return feedFits.filter((f) => !voted.has(f.id) && f.liveUntil > Date.now()).slice(0, limit).map((f) => {
        const p = PEOPLE[f.person];
        return {
          id: f.id, userId: p.who, username: p.username, avatarUrl: PHOTOS[p.who], streak: p.streak,
          photoUrl: PHOTOS[p.who], caption: p.caption, occasion: p.occasion, tags: p.tags,
          liveUntil: f.liveUntil, voters: 200 + Math.floor(Math.random() * 200),
        };
      });
    },
    async vote(fitId, value: Vote) {
      const f = feedFits.find((x) => x.id === fitId);
      if (!f) throw new ApiError('fit_not_found');
      if (f.liveUntil < Date.now()) throw new ApiError('fit_closed');
      voted.add(fitId);
      if (value === 1) f.drip++; else f.drop++;
      votesGiven++;
      const earned = votesGiven % 10 === 0 && credits < 5;
      if (earned) credits++;
      const streakUp = !votedToday;
      if (!votedToday) { votedToday = true; profile = { ...profile, streakCount: profile.streakCount + 1 }; }
      const total = f.drip + f.drop;
      return {
        agreePct: Math.round((100 * (value === 1 ? f.drip : f.drop)) / total), drip: f.drip, drop: f.drop,
        streak: profile.streakCount, streakUp, credits, creditEarned: earned, votesGiven,
      };
    },
    async report(fitId) { voted.add(fitId); await sleep(300); },
    async block(userId) {
      for (const f of feedFits) if (PEOPLE[f.person].who === userId) voted.add(f.id);
      await sleep(200);
    },

    async createFit(input) {
      await sleep(900);
      if (credits < 1) throw new ApiError('no_credits');
      credits--;
      const id = `mine-${rid()}`;
      const liveUntil = Date.now() + DEMO_WINDOW_MS;
      mine.unshift({ id, photo: input.imageUri, caption: input.caption || null, drip: 0, drop: 0, createdAt: Date.now(), liveUntil });
      return { id, liveUntil };
    },
    async fitResult(fitId) {
      const m = mine.find((x) => x.id === fitId);
      if (!m) throw new ApiError('fit_not_found');
      const total = m.drip + m.drop;
      const pct = Math.round((100 * m.drip) / Math.max(1, total));
      return { id: m.id, drip: m.drip, drop: m.drop, total, pct, liveUntil: m.liveUntil, isLive: m.liveUntil > Date.now(), rankToday: pct > 85 ? 4 : pct > 70 ? 18 : 64, ranked: total >= 50 };
    },
    watchFit(fitId, cb) {
      // simulate a crowd: bursts of votes, mostly Drip, until the window ends
      let alive = true;
      const tick = () => {
        if (!alive) return;
        const m = mine.find((x) => x.id === fitId);
        if (!m || m.liveUntil < Date.now()) return;
        const n = Math.random() < 0.25 ? 3 + Math.floor(Math.random() * 5) : 1 + Math.floor(Math.random() * 2);
        const elapsed = 1 - (m.liveUntil - Date.now()) / DEMO_WINDOW_MS;
        for (let i = 0; i < n; i++) { if (Math.random() < 0.7 + 0.18 * elapsed) m.drip++; else m.drop++; }
        cb({ drip: m.drip, drop: m.drop });
        setTimeout(tick, 180 + Math.random() * 420);
      };
      setTimeout(tick, 600);
      return () => { alive = false; };
    },

    async leaderboard(): Promise<BoardEntry[]> {
      await sleep(250);
      const rows: BoardEntry[] = PEOPLE.map((p, i) => ({
        fitId: `b${i}`, userId: p.who, username: p.username, avatarUrl: PHOTOS[p.who], photoUrl: PHOTOS[p.who],
        pct: Math.round(p.drip * 100) + 4, votes: 300 + i * 41,
      }));
      if (profile.username) rows.push({ fitId: 'me', userId: ME, username: profile.username, avatarUrl: profile.avatarUrl, photoUrl: mine[0].photo, pct: 78, votes: 212 });
      return rows.sort((a, b) => b.pct - a.pct);
    },

    async requestDeletion() { await sleep(400); await api.signOut(); },
  };
  return api;
}
