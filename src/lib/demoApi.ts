import AsyncStorage from '@react-native-async-storage/async-storage';

import { STREAK_MILESTONES } from './achievements';
import type { Api } from './api';
import { DEFAULT_NOTIFY } from './api';
import type { ActivityItem, BoardEntry, FeedFit, MyFit, Photo, Profile, PublicProfile, Vote } from './types';
import { ApiError } from './types';
import { DEFAULT_CONFIG, DEFAULT_WHATS_NEW } from './version';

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
const PEOPLE: { who: Person; username: string; name: string; caption: string; occasion: string; tags: string[]; drip: number; streak: number; fits: number; followers: number }[] = [
  { who: 'zoya', username: 'zoya.wears', name: 'Zoya', caption: 'Night out in Bandra', occasion: 'Party', tags: ['Streetwear', 'Cargo'], drip: 0.9, streak: 12, fits: 38, followers: 214 },
  { who: 'aarav', username: 'aarav.fits', name: 'Aarav', caption: 'Sunday brunch fit', occasion: 'Casual', tags: ['Minimal', 'Knit'], drip: 0.82, streak: 7, fits: 24, followers: 96 },
  { who: 'mei', username: 'mei.daily', name: 'Mei', caption: 'Office, but make it soft', occasion: 'Office', tags: ['Old money', 'Blazer'], drip: 0.74, streak: 3, fits: 17, followers: 58 },
  { who: 'kofi', username: 'kofi.drip', name: 'Kofi', caption: 'Retro road trip', occasion: 'Travel', tags: ['Vintage', 'Baggy'], drip: 0.88, streak: 21, fits: 41, followers: 302 },
];

const KEY = 'dod-demo-v1';
const ME = 'demo-user';
const MAX_FEED = 12;
const DAY = 864e5;
export const DEMO_WINDOW_MS = 30_000;

interface DemoFit { id: string; person: number; liveUntil: number; dripP: number; drip: number; drop: number }
interface Mine { id: string; photo: Photo; caption: string | null; drip: number; drop: number; createdAt: number; liveUntil: number }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const rid = () => Math.random().toString(36).slice(2, 10);
/** local calendar day, YYYY-MM-DD */
const iso = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const weekStart = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };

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
  let activitySeen = Date.now() - 2 * 3600e3;
  let appealed = false;
  const feedFits: DemoFit[] = [];
  const voted = new Set<string>();
  const following = new Set<Person>(['zoya']);
  const followers: { who: Person; at: number }[] = [
    { who: 'kofi', at: Date.now() - 3600e3 },
    { who: 'mei', at: Date.now() - 26 * 3600e3 },
  ];
  // the current 6-day streak (yesterday back) with one day covered by a freeze, plus some older days
  const frozenDays = [iso(Date.now() - 4 * DAY)];
  const pastDays = [1, 2, 3, 5, 6, 7, 10, 11, 12, 15, 16, 19].map((n) => iso(Date.now() - n * DAY));
  const mine: Mine[] = [
    { id: 'm1', photo: PHOTOS.aarav, caption: 'Sunday brunch fit', drip: 271, drop: 41, createdAt: Date.now() - DAY, liveUntil: Date.now() - DAY },
    { id: 'm2', photo: PHOTOS.kofi, caption: 'Thrift haul', drip: 190, drop: 23, createdAt: Date.now() - 2 * DAY, liveUntil: Date.now() - 2 * DAY },
    { id: 'm3', photo: PHOTOS.mei, caption: 'Soft tailoring', drip: 120, drop: 66, createdAt: Date.now() - 3 * DAY, liveUntil: Date.now() - 3 * DAY },
  ];
  const authListeners = new Set<(id: string | null) => void>();

  const persist = () => AsyncStorage.setItem(KEY, JSON.stringify({ signedIn, profile })).catch(() => {});
  const ready = AsyncStorage.getItem(KEY).then((raw) => {
    if (!raw) return;
    const s = JSON.parse(raw);
    signedIn = !!s.signedIn;
    profile = { ...profile, ...s.profile };
  }).catch(() => {});

  const pctOf = (m: { drip: number; drop: number }) => Math.round((100 * m.drip) / Math.max(1, m.drip + m.drop));
  const person = (username: string) => PEOPLE.find((p) => p.username === username.toLowerCase());

  function topUpFeed() {
    const now = Date.now();
    for (let i = feedFits.length - 1; i >= 0; i--) if (feedFits[i].liveUntil < now) feedFits.splice(i, 1);
    while (feedFits.filter((f) => !voted.has(f.id)).length < 4 && served < MAX_FEED) {
      const p = served % PEOPLE.length;
      feedFits.push({
        id: `f${served}-${rid()}`, person: p, liveUntil: now + 14_000 + Math.random() * 16_000,
        dripP: PEOPLE[p].drip, drip: 20 + Math.floor(Math.random() * 60), drop: 5 + Math.floor(Math.random() * 20),
      });
      served++;
    }
  }

  const api: Api = {
    mode: 'demo',
    async clientConfig() { return { ...DEFAULT_CONFIG, whatsNew: DEFAULT_WHATS_NEW }; },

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
      const age = (Date.now() - Date.parse(birthdate)) / (365.25 * DAY);
      if (!(age >= 18)) throw new ApiError('too_young');
      if (person(username)) throw new ApiError('username_taken');
      profile = { ...profile, username: username.toLowerCase(), displayName, vibes, onboarded: true };
      persist();
      return profile;
    },
    async updateProfile(patch) { profile = { ...profile, ...patch }; persist(); },
    async setAvatar(uri) { profile = { ...profile, avatarUrl: uri }; persist(); return uri; },
    async usernameAvailable(u) { await sleep(150); return !person(u); },
    async stats() {
      const closed = mine.filter((m) => m.liveUntil <= Date.now());
      const totals = mine.map(pctOf);
      const voted3 = closed.filter((m) => m.drip + m.drop >= 3).map(pctOf);
      return {
        fits: mine.length, avgPct: Math.round(totals.reduce((a, b) => a + b, 0) / Math.max(1, totals.length)),
        votesGiven, streak: profile.streakCount, streakBest: Math.max(12, profile.streakCount), votedToday,
        freezeReady: !frozenDays.some((d) => Date.parse(`${d}T12:00:00`) >= weekStart(Date.now())),
        credits, votesToNextCredit: 10 - (votesGiven % 10), uploadPausedUntil: null,
        bestPct: voted3.length ? Math.max(...voted3) : null, bestRank: closed.some((m) => pctOf(m) > 85) ? 4 : null,
        daysPosted: new Set(mine.map((m) => iso(m.createdAt))).size, followers: followers.length, following: following.size,
      };
    },
    async myFits(): Promise<MyFit[]> {
      return mine.map((m) => ({ id: m.id, photoUrl: m.photo, caption: m.caption, drip: m.drip, drop: m.drop, createdAt: m.createdAt, liveUntil: m.liveUntil, status: 'active' }));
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
      let bonus = 0;
      const earned = votesGiven % 10 === 0 && credits < 5;
      if (earned) bonus++;
      const streakUp = !votedToday;
      let milestone = false;
      if (!votedToday) {
        votedToday = true;
        profile = { ...profile, streakCount: profile.streakCount + 1 };
        milestone = (STREAK_MILESTONES as readonly number[]).includes(profile.streakCount);
        if (milestone) bonus++;
      }
      credits = Math.max(credits, Math.min(5, credits + bonus));
      const total = f.drip + f.drop;
      return {
        agreePct: Math.round((100 * (value === 1 ? f.drip : f.drop)) / total), drip: f.drip, drop: f.drop,
        streak: profile.streakCount, streakUp, froze: false, milestone, credits, creditEarned: earned, votesGiven,
      };
    },
    async report(fitId) { voted.add(fitId); await sleep(300); },
    async block(userId) {
      for (const f of feedFits) if (PEOPLE[f.person].who === userId) voted.add(f.id);
      following.delete(userId as Person);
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
      const pct = pctOf(m);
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

    async leaderboard(period = 'today', friends = false): Promise<BoardEntry[]> {
      await sleep(250);
      const week = period === 'week';
      let rows: BoardEntry[] = PEOPLE.map((p, i) => ({
        fitId: `b${i}`, userId: p.who, username: p.username, avatarUrl: PHOTOS[p.who], photoUrl: PHOTOS[p.who],
        pct: Math.round(p.drip * 100) + (week ? 6 - i : 4), votes: (week ? 900 : 300) + i * 41, fitCount: week ? 2 + (i % 4) : 1,
      }));
      if (profile.username) {
        rows.push({ fitId: 'me', userId: ME, username: profile.username, avatarUrl: profile.avatarUrl, photoUrl: mine[0].photo, pct: week ? 87 : 78, votes: week ? 640 : 212, fitCount: week ? mine.length : 1 });
      }
      if (friends) rows = rows.filter((r) => r.userId === ME || following.has(r.userId as Person));
      return rows.sort((a, b) => b.pct - a.pct);
    },

    async profile(username): Promise<PublicProfile> {
      await sleep(250);
      if (profile.username && username.toLowerCase() === profile.username) {
        const s = await api.stats();
        return {
          id: ME, username: profile.username, displayName: profile.displayName, avatarUrl: profile.avatarUrl, vibes: profile.vibes, city: null,
          streak: s.streak, fits: s.fits, avgPct: s.avgPct, weekRank: 3, followers: s.followers, following: s.following,
          isMe: true, isFollowing: false, followsYou: false, mutuals: [],
          best: mine.map((m) => ({ id: m.id, photoUrl: m.photo, caption: m.caption, votes: m.drip + m.drop, pct: pctOf(m) })),
        };
      }
      const p = person(username);
      if (!p) throw new ApiError('user_not_found');
      const i = PEOPLE.indexOf(p);
      const base = Math.round(p.drip * 100) + 7;
      return {
        id: p.who, username: p.username, displayName: p.name, avatarUrl: PHOTOS[p.who], vibes: p.tags, city: null,
        streak: p.streak, fits: p.fits, avgPct: Math.round(p.drip * 100) - 2, weekRank: i + 1,
        followers: p.followers + (following.has(p.who) ? 1 : 0), following: 80 + i * 13,
        isMe: false, isFollowing: following.has(p.who), followsYou: followers.some((f) => f.who === p.who),
        mutuals: p.who === 'zoya' ? [] : [{ username: 'zoya.wears', avatarUrl: PHOTOS.zoya }],
        best: Array.from({ length: 6 }, (_, k) => ({ id: `${p.who}-${k}`, photoUrl: PHOTOS[p.who], caption: p.caption, votes: 400 - k * 30, pct: Math.min(99, base - k * 3) })),
      };
    },
    async setFollow(userId, on) {
      await sleep(150);
      if (on) following.add(userId as Person); else following.delete(userId as Person);
    },
    async activity() {
      await sleep(200);
      const items: ActivityItem[] = [
        ...mine.filter((m) => m.liveUntil <= Date.now()).map((m): ActivityItem => ({
          kind: 'result', at: m.liveUntil, fitId: m.id, photoUrl: m.photo, caption: m.caption, pct: pctOf(m), votes: m.drip + m.drop,
        })),
        ...followers.map(({ who, at }): ActivityItem => ({
          kind: 'follow', at, userId: who, username: PEOPLE.find((p) => p.who === who)!.username, avatarUrl: PHOTOS[who], iFollow: following.has(who),
        })),
      ];
      return { seenAt: activitySeen, items: items.sort((a, b) => b.at - a.at) };
    },
    async markActivitySeen() { activitySeen = Date.now(); },
    async activeDays(from, to) {
      const active = [...pastDays, ...(votedToday ? [iso(Date.now())] : [])].filter((d) => d >= from && d <= to);
      return { active, frozen: frozenDays.filter((d) => d >= from && d <= to) };
    },

    async removedFit(fitId) {
      if (fitId !== 'demo-removed') return null;
      return { id: fitId, photoUrl: PHOTOS.mei, reason: 'multiple_people', removedAt: Date.now() - 3600e3 };
    },
    async restriction() { return null; },
    async appeal() {
      await sleep(400);
      if (appealed) throw new ApiError('already_appealed');
      appealed = true;
    },

    async requestDeletion() { await sleep(400); await api.signOut(); },
  };
  return api;
}
