import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import type { Api, AuthChannel } from './api';
import { DEFAULT_NOTIFY } from './api';
import { compressForUpload } from './image';
import { ApiError, type ActivityItem, type FeedFit, type Profile, type Stats } from './types';
import { parseClientConfig } from './version';

WebBrowser.maybeCompleteAuthSession();

function fail(e: { message?: string; code?: string } | null | undefined): never {
  const msg = e?.message ?? 'unknown';
  if (/Network request failed|Failed to fetch/i.test(msg)) throw new ApiError('network', msg);
  throw new ApiError(msg, msg);
}

async function readBytes(uri: string): Promise<ArrayBuffer> {
  const res = await fetch(uri);
  return await res.arrayBuffer();
}

export function createSupabaseApi(url: string, anonKey: string): Api {
  const sb: SupabaseClient = createClient(url, anonKey, {
    auth: {
      storage: Platform.OS === 'web' ? undefined : AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: Platform.OS === 'web',
      flowType: 'pkce',
    },
  });

  const publicUrl = (bucket: string, path: string) => sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  const uid = async () => (await sb.auth.getSession()).data.session?.user.id ?? null;

  const toProfile = (r: any): Profile => ({
    id: r.id,
    username: r.username,
    displayName: r.display_name,
    avatarUrl: r.avatar_url,
    vibes: r.vibes ?? [],
    streakCount: r.streak_count ?? 0,
    onboarded: !!r.onboarded,
    showScore: r.show_score ?? true,
    notify: { ...DEFAULT_NOTIFY, ...(r.notify ?? {}) },
  });

  const fitUrl = (path: string | null) => (path ? publicUrl('fits', path) : null);
  const ms = (iso: string | null) => (iso ? Date.parse(iso) : null);

  return {
    mode: 'supabase',

    async clientConfig() {
      const { data, error } = await sb.rpc('client_config');
      if (error) fail(error);
      return parseClientConfig(data);
    },

    getUserId: uid,
    onAuthChange(cb) {
      const { data } = sb.auth.onAuthStateChange((_e, session) => cb(session?.user.id ?? null));
      return () => data.subscription.unsubscribe();
    },
    async sendCode(to: AuthChannel) {
      const { error } = to.kind === 'email'
        ? await sb.auth.signInWithOtp({ email: to.email, options: { shouldCreateUser: true } })
        : await sb.auth.signInWithOtp({ phone: to.phone });
      if (error) fail(error);
    },
    async verifyCode(to: AuthChannel, token: string) {
      const { error } = to.kind === 'email'
        ? await sb.auth.verifyOtp({ email: to.email, token, type: 'email' })
        : await sb.auth.verifyOtp({ phone: to.phone, token, type: 'sms' });
      if (error) fail(error);
    },
    async signInWithProvider(provider) {
      const redirectTo = Linking.createURL('auth-callback');
      const { data, error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo, skipBrowserRedirect: true } });
      if (error || !data.url) fail(error);
      const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (res.type !== 'success') throw new ApiError('cancelled');
      const code = new URL(res.url).searchParams.get('code');
      if (!code) throw new ApiError('no_code');
      const { error: e2 } = await sb.auth.exchangeCodeForSession(code);
      if (e2) fail(e2);
    },
    async signOut() {
      await sb.auth.signOut();
    },

    async getProfile() {
      const id = await uid();
      if (!id) return null;
      const { data, error } = await sb.from('profiles').select('*').eq('id', id).maybeSingle();
      if (error) fail(error);
      if (data?.deletion_requested_at) {
        // signing back in within 30 days undoes a deletion request
        await sb.rpc('cancel_account_deletion');
      }
      return data ? toProfile(data) : null;
    },
    async completeProfile({ username, displayName, birthdate, vibes }) {
      const { data, error } = await sb.rpc('complete_profile', {
        p_username: username, p_display_name: displayName, p_birthdate: birthdate, p_vibes: vibes,
      });
      if (error) fail(error);
      return toProfile(data);
    },
    async updateProfile(patch) {
      const id = await uid();
      const row: Record<string, unknown> = {};
      if (patch.displayName !== undefined) row.display_name = patch.displayName;
      if (patch.vibes !== undefined) row.vibes = patch.vibes;
      if (patch.showScore !== undefined) row.show_score = patch.showScore;
      if (patch.notify !== undefined) row.notify = patch.notify;
      const { error } = await sb.from('profiles').update(row).eq('id', id!);
      if (error) fail(error);
    },
    async setAvatar(localUri) {
      const id = await uid();
      const small = await compressForUpload(localUri, 512);
      const path = `${id}/avatar-${Crypto.randomUUID()}.jpg`;
      const { error } = await sb.storage.from('avatars').upload(path, await readBytes(small), { contentType: 'image/jpeg' });
      if (error) fail(error);
      const url = publicUrl('avatars', path);
      const { error: e2 } = await sb.from('profiles').update({ avatar_url: url }).eq('id', id!);
      if (e2) fail(e2);
      return url;
    },
    async usernameAvailable(username) {
      const { count, error } = await sb.from('profiles').select('id', { count: 'exact', head: true }).eq('username', username.toLowerCase());
      if (error) return true;
      return (count ?? 0) === 0;
    },
    async stats(): Promise<Stats> {
      const { data, error } = await sb.rpc('my_stats');
      if (error) fail(error);
      return {
        fits: data.fits, avgPct: data.avg_pct, votesGiven: data.votes_given, streak: data.streak,
        streakBest: data.streak_best, votedToday: !!data.voted_today, freezeReady: !!data.freeze_ready,
        credits: data.credits, votesToNextCredit: data.votes_to_next_credit,
        uploadPausedUntil: ms(data.upload_paused_until),
        bestPct: data.best_pct ?? null, bestRank: data.best_rank ?? null, daysPosted: data.days_posted ?? 0,
        followers: data.followers ?? 0, following: data.following ?? 0,
      };
    },
    async myFits() {
      const id = await uid();
      const { data, error } = await sb.from('fits').select('id, photo_path, caption, drip, drop, created_at, live_until, status')
        .eq('user_id', id!).in('status', ['active', 'removed']).order('created_at', { ascending: false }).limit(60);
      if (error) fail(error);
      return (data ?? []).map((f: any) => ({
        id: f.id, photoUrl: publicUrl('fits', f.photo_path), caption: f.caption, drip: f.drip, drop: f.drop,
        createdAt: Date.parse(f.created_at), liveUntil: Date.parse(f.live_until), status: f.status,
      }));
    },

    async feed(limit = 10): Promise<FeedFit[]> {
      const { data, error } = await sb.rpc('feed', { p_limit: limit });
      if (error) fail(error);
      return (data ?? []).map((f: any) => ({
        id: f.id, userId: f.user_id, username: f.username, avatarUrl: f.avatar_url, streak: f.streak_count,
        photoUrl: publicUrl('fits', f.photo_path), caption: f.caption, occasion: f.occasion, tags: f.tags ?? [],
        liveUntil: Date.parse(f.live_until), voters: f.voters,
      }));
    },
    async vote(fitId, value) {
      const { data, error } = await sb.rpc('cast_vote', { p_fit: fitId, p_value: value });
      if (error) fail(error);
      return {
        agreePct: data.agree_pct, drip: data.drip, drop: data.drop, streak: data.streak, streakUp: data.streak_up,
        froze: !!data.froze, milestone: !!data.milestone,
        credits: data.credits, creditEarned: data.credit_earned, votesGiven: data.votes_given,
      };
    },
    async report(fitId, reason, block) {
      const { error } = await sb.rpc('report_fit', { p_fit: fitId, p_reason: reason, p_block: block });
      if (error) fail(error);
    },

    async block(userId) {
      const me = await uid();
      const { error } = await sb.from('blocks').insert({ blocker_id: me, blocked_id: userId });
      if (error && !String(error.message).includes('duplicate')) fail(error);
    },

    async createFit(input) {
      const id = await uid();
      const jpg = await compressForUpload(input.imageUri, 1080);
      const path = `${id}/${Crypto.randomUUID()}.jpg`;
      const { error: upErr } = await sb.storage.from('fits').upload(path, await readBytes(jpg), { contentType: 'image/jpeg' });
      if (upErr) fail(upErr);
      const { data, error } = await sb.rpc('create_fit', {
        p_photo_path: path, p_caption: input.caption, p_occasion: input.occasion, p_tags: input.tags, p_audience: input.audience,
      }).single();
      if (error) {
        await sb.storage.from('fits').remove([path]);
        fail(error);
      }
      const row = data as { id: string; live_until: string };
      return { id: row.id, liveUntil: Date.parse(row.live_until) };
    },
    async fitResult(fitId) {
      const { data, error } = await sb.rpc('fit_result', { p_fit: fitId });
      if (error) fail(error);
      return {
        id: data.id, drip: data.drip, drop: data.drop, total: data.total, pct: data.pct,
        liveUntil: Date.parse(data.live_until), isLive: data.is_live, rankToday: data.rank_today, ranked: data.ranked,
      };
    },
    watchFit(fitId, cb) {
      const ch = sb.channel(`fit-${fitId}`)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'fits', filter: `id=eq.${fitId}` },
          (p: any) => cb({ drip: p.new.drip, drop: p.new.drop }))
        .subscribe();
      return () => { sb.removeChannel(ch); };
    },

    async leaderboard(period = 'today', friends = false) {
      const { data, error } = await sb.rpc('leaderboard', { p_period: period, p_friends: friends, p_limit: 30 });
      if (error) fail(error);
      return (data ?? []).map((r: any) => ({
        fitId: r.fit_id, userId: r.user_id, username: r.username, avatarUrl: r.avatar_url,
        photoUrl: publicUrl('fits', r.photo_path), pct: r.pct, votes: r.votes, fitCount: r.fit_count ?? 1,
      }));
    },

    async profile(username) {
      const { data: p, error } = await sb.rpc('profile_view', { p_username: username });
      if (error) fail(error);
      return {
        id: p.id, username: p.username, displayName: p.display_name, avatarUrl: p.avatar_url, vibes: p.vibes ?? [],
        city: p.city, streak: p.streak, fits: p.fits, avgPct: p.avg_pct, weekRank: p.week_rank,
        followers: p.followers, following: p.following, isMe: p.is_me, isFollowing: p.is_following, followsYou: p.follows_you,
        mutuals: (p.mutuals ?? []).map((m: any) => ({ username: m.username, avatarUrl: m.avatar_url })),
        best: (p.best ?? []).map((b: any) => ({ id: b.id, photoUrl: publicUrl('fits', b.photo_path), caption: b.caption, votes: b.votes, pct: b.pct })),
      };
    },
    async setFollow(userId, on) {
      const { error } = await sb.rpc('set_follow', { p_user: userId, p_on: on });
      if (error) fail(error);
    },
    async activity() {
      const { data, error } = await sb.rpc('my_activity', { p_limit: 40 });
      if (error) fail(error);
      const items: ActivityItem[] = (data?.items ?? []).map((i: any): ActivityItem => {
        const at = Date.parse(i.happened_at);
        if (i.kind === 'follow') return { kind: 'follow', at, userId: i.actor_id, username: i.actor_username, avatarUrl: i.actor_avatar, iFollow: !!i.i_follow };
        if (i.kind === 'removed') return { kind: 'removed', at, fitId: i.fit_id, photoUrl: fitUrl(i.photo_path)!, caption: i.caption };
        return { kind: 'result', at, fitId: i.fit_id, photoUrl: fitUrl(i.photo_path)!, caption: i.caption, pct: i.pct, votes: i.votes };
      });
      return { seenAt: ms(data?.seen_at) ?? 0, items };
    },
    async markActivitySeen() {
      const { error } = await sb.rpc('mark_activity_seen');
      if (error) fail(error);
    },
    async activeDays(from, to) {
      const { data, error } = await sb.rpc('my_active_days', { p_from: from, p_to: to });
      if (error) fail(error);
      return { active: data?.active ?? [], frozen: data?.frozen ?? [] };
    },

    async removedFit(fitId) {
      const { data, error } = await sb.rpc('removed_fit', { p_fit: fitId });
      if (error) fail(error);
      if (!data) return null;
      return { id: data.id, photoUrl: fitUrl(data.photo_path)!, reason: data.reason, removedAt: ms(data.removed_at) };
    },
    async restriction() {
      const { data, error } = await sb.rpc('my_restriction');
      if (error) fail(error);
      if (!data) return null;
      return { until: Date.parse(data.until), reason: data.reason, fitId: data.fit_id, photoUrl: fitUrl(data.photo_path), appealed: !!data.appealed };
    },
    async appeal(message) {
      const { error } = await sb.rpc('appeal_restriction', { p_message: message ?? null });
      if (error) fail(error);
    },

    async requestDeletion() {
      const { error } = await sb.rpc('request_account_deletion');
      if (error) fail(error);
      await sb.auth.signOut();
    },
  };
}
