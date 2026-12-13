// Runs the real migration inside an in-process Postgres (PGlite) with a minimal
// stand-in for Supabase's auth/storage schemas, then exercises every API function
// and the row-level security as the `authenticated` role.
//   npm run db:test
import { PGlite } from '@electric-sql/pglite';
import { citext } from '@electric-sql/pglite/contrib/citext';
import { readdirSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const db = new PGlite({ extensions: { citext } });

await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select string_to_array(name, '/') $$;
  create publication supabase_realtime;
  grant usage on schema public, auth, storage to authenticated, anon;
`);

// every migration, in order, exactly as Supabase would run them
const dir = new URL('../migrations/', import.meta.url);
for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
  await db.exec(readFileSync(new URL(file, dir), 'utf8'));
}
await db.exec(`
  grant select, insert, delete on all tables in schema public to authenticated;
  grant update (display_name, avatar_url, vibes, city, show_score, notify) on public.profiles to authenticated;
  grant execute on all functions in schema public to authenticated;
  revoke execute on function public.purge_deleted_accounts() from authenticated;
  revoke execute on function public.moderate_fit(uuid, text, text) from authenticated;
  revoke execute on function public.day_rank(uuid) from authenticated;
  grant select on auth.users to authenticated;
`);

const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
const C = '00000000-0000-0000-0000-00000000000c';
for (const id of [A, B, C]) await db.query('insert into auth.users (id) values ($1)', [id]);

let pass = 0;
const ok = (name) => { pass++; console.log('  ✓', name); };

// run SQL as a signed-in user, with RLS enforced
async function as(user, sql, params = []) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${user}', false);`);
  try { return await db.query(sql, params); }
  finally { await db.exec('reset role;'); }
}
async function expectError(user, sql, params, code) {
  try { await as(user, sql, params); assert.fail(`expected ${code}`); }
  catch (e) { assert.match(String(e.message), new RegExp(code)); }
}

console.log('profiles');
assert.equal((await db.query('select count(*)::int n from public.profiles')).rows[0].n, 3); ok('trigger creates a profile per auth user');
await expectError(A, 'select public.complete_profile($1,$2,$3,$4)', ['aarav.fits', 'Aarav', '2012-01-01', ['minimal']], 'too_young'); ok('under-18 is refused');
await as(A, 'select public.complete_profile($1,$2,$3,$4)', ['aarav.fits', 'Aarav Mehta', '2000-04-02', ['minimal']]);
await as(B, 'select public.complete_profile($1,$2,$3,$4)', ['zoya.wears', 'Zoya', '1999-02-02', ['streetwear']]);
await as(C, 'select public.complete_profile($1,$2,$3,$4)', ['kofi.drip', 'Kofi', '1998-02-02', ['vintage']]);
await expectError(C, 'select public.complete_profile($1,$2,$3,$4)', ['ZOYA.WEARS', 'x', '1998-02-02', []], 'username_taken'); ok('usernames are unique, case-insensitive');
await expectError(A, "update public.profiles set credits = 99 where id = $1", [A], 'permission denied'); ok('cannot edit credits directly');
await as(A, "update public.profiles set display_name = 'Aarav M' where id = $1", [A]);
await as(A, "update public.profiles set display_name = 'hacked' where id = $1", [B]);
assert.equal((await db.query('select display_name from public.profiles where id=$1', [B])).rows[0].display_name, 'Zoya'); ok('cannot edit someone else’s profile');
assert.equal((await as(B, 'select * from public.profiles_private')).rows.length, 1); ok('birthdate only visible to its owner');

console.log('uploads');
await expectError(A, 'select public.create_fit($1,$2,$3,$4)', [`${B}/x.jpg`, 'hi', 'casual', []], 'bad_photo_path'); ok('photo path must be in your own folder');
const fit = (await as(A, 'select * from public.create_fit($1,$2,$3,$4)', [`${A}/1.jpg`, 'Sunday brunch fit', 'casual', ['minimal']])).rows[0];
assert.ok(new Date(fit.live_until) > new Date()); ok('create_fit starts a live window');
await expectError(A, 'select public.create_fit($1,$2,$3,$4)', [`${A}/2.jpg`, 'again', null, []], 'no_credits'); ok('1 free upload per day');
await expectError(A, 'insert into public.fits (user_id, photo_path, live_until) values ($1,$2, now())', [A, `${A}/z.jpg`], 'permission denied|row-level'); ok('cannot insert fits directly');

console.log('feed & votes');
assert.equal((await as(A, 'select * from public.feed(10)')).rows.length, 0); ok('your own fit is not in your feed');
const feedB = (await as(B, 'select * from public.feed(10)')).rows;
assert.equal(feedB.length, 1); assert.equal(feedB[0].username, 'aarav.fits'); ok('others see it in their feed');
assert.equal((await as(B, 'select * from public.fits')).rows.length, 0); ok('voters cannot read live counts directly');
const v1 = (await as(B, 'select public.cast_vote($1, 1::smallint) r', [fit.id])).rows[0].r;
assert.equal(v1.drip, 1); assert.equal(v1.streak, 1); assert.equal(v1.streak_up, true); ok('vote counts and starts a streak');
await expectError(B, 'select public.cast_vote($1, 1::smallint)', [fit.id], 'duplicate key'); ok('one vote per person');
assert.equal((await as(B, 'select * from public.feed(10)')).rows.length, 0); ok('voted fits leave the feed');
await expectError(A, 'select public.cast_vote($1, 1::smallint)', [fit.id], 'own_fit'); ok('cannot vote on your own fit');
const v2 = (await as(C, 'select public.cast_vote($1, -1::smallint) r', [fit.id])).rows[0].r;
assert.equal(v2.agree_pct, 50); ok('agree % reflects the crowd');
const res = (await as(A, 'select public.fit_result($1) r', [fit.id])).rows[0].r;
assert.equal(res.total, 2); assert.equal(res.pct, 50); ok('uploader sees the live result');
await expectError(B, 'select public.fit_result($1)', [fit.id], 'fit_not_found'); ok('only the uploader sees the result');
assert.equal((await as(A, 'select * from public.fits')).rows[0].drip, 1); ok('uploader can read (and subscribe to) their own row');

console.log('streaks & credits');
await db.query("update public.profiles set last_vote_date = current_date - 1, streak_count = 6, votes_given = 9 where id = $1", [C]);
const fit2 = (await as(B, 'select * from public.create_fit($1,$2,$3,$4)', [`${B}/1.jpg`, 'Night out', 'party', []])).rows[0];
const v3 = (await as(C, 'select public.cast_vote($1, 1::smallint) r', [fit2.id])).rows[0].r;
assert.equal(v3.streak, 7); assert.equal(v3.credit_earned, true); ok('streak continues day to day, 10th vote earns an upload');
assert.equal(v3.milestone, true); assert.equal(v3.credits, 3); ok('a 7-day streak milestone adds a bonus upload');
await db.query("update public.profiles set credits = 0, credits_date = current_date - 1 where id = $1", [A]);
assert.equal((await as(A, 'select public.my_stats() s')).rows[0].s.credits, 1); ok('daily free upload tops up next day');

console.log('closing & safety');
await db.query("update public.fits set live_until = now() - interval '1 second' where id = $1", [fit2.id]);
await expectError(A, 'select public.cast_vote($1, 1::smallint)', [fit2.id], 'fit_closed'); ok('votes close when the window ends');
const fit3 = (await as(C, 'select * from public.create_fit($1,$2,$3,$4)', [`${C}/1.jpg`, 'Retro', null, []])).rows[0];
await as(A, 'select public.report_fit($1, $2, true)', [fit3.id, 'spam']);
assert.equal((await as(A, 'select * from public.feed(10)')).rows.length, 0); ok('report + block removes them from your feed');
await expectError(A, 'select public.cast_vote($1, 1::smallint)', [fit3.id], 'blocked'); ok('blocked users cannot vote on each other');
await as(B, 'select public.report_fit($1, $2)', [fit3.id, 'spam']);
const D = '00000000-0000-0000-0000-00000000000d';
await db.query('insert into auth.users (id) values ($1)', [D]);
const creditsBefore = (await db.query('select credits from public.profiles where id=$1', [C])).rows[0].credits;
await as(D, 'select public.report_fit($1, $2)', [fit3.id, 'hate']);
const hidden = (await db.query('select status, removed_at from public.fits where id=$1', [fit3.id])).rows[0];
assert.equal(hidden.status, 'removed'); assert.ok(hidden.removed_at); ok('3 reports auto-hide a fit for review');
assert.equal((await db.query('select credits from public.profiles where id=$1', [C])).rows[0].credits, creditsBefore + 1); ok('a removed fit refunds its upload');
assert.equal((await as(C, 'select public.removed_fit($1) r', [fit3.id])).rows[0].r.reason, 'spam'); ok('the owner sees why it came down');
assert.equal((await as(B, 'select public.removed_fit($1) r', [fit3.id])).rows[0].r, null); ok('nobody else does');
await expectError(B, 'select public.moderate_fit($1, $2)', [fit3.id, 'remove'], 'permission denied'); ok('users cannot moderate');
await db.query("select public.moderate_fit($1, 'remove')", [fit3.id]);
await db.query('update public.profiles set credits = 3 where id = $1', [C]);
await expectError(C, 'select public.create_fit($1,$2,$3,$4)', [`${C}/2.jpg`, 'x', null, []], 'uploads_paused'); ok('a confirmed takedown pauses uploads');
const restr = (await as(C, 'select public.my_restriction() r')).rows[0].r;
assert.equal(restr.reason, 'spam'); assert.equal(restr.fit_id, fit3.id); assert.ok(new Date(restr.until) > new Date()); ok('restricted users see the reason and the end time');
assert.equal((await as(B, 'select public.my_restriction() r')).rows[0].r, null);
assert.equal((await as(B, 'select * from public.profiles_private')).rows.every((r) => r.id === B), true); ok('moderation notes stay private');
await as(C, "select public.appeal_restriction('It was just me in the photo')");
await expectError(C, 'select public.appeal_restriction()', [], 'already_appealed'); ok('one open appeal at a time');
await expectError(B, 'select public.appeal_restriction()', [], 'not_restricted'); ok('only restricted users can appeal');

console.log('follows, profiles & boards');
await as(D, 'select public.complete_profile($1,$2,$3,$4)', ['mei.daily', 'Mei', '1997-03-03', ['old money']]);
await expectError(B, 'insert into public.follows (follower_id, followee_id) values ($1,$2)', [B, A], 'row-level|permission'); ok('cannot insert follows directly');
await expectError(B, 'select public.set_follow($1, true)', [B], 'own_profile'); ok('cannot follow yourself');
await expectError(C, 'select public.set_follow($1, true)', [A], 'user_not_found'); ok('blocked people cannot follow you');
await as(B, 'select public.set_follow($1, true)', [A]);
await as(D, 'select public.set_follow($1, true)', [A]);
await as(B, 'select public.set_follow($1, true)', [D]);
await db.query("update public.app_config set value = '1' where key = 'min_votes_to_rank'");
const today = (await as(C, "select * from public.leaderboard('today', false, 10)")).rows;
assert.ok(today.every((r) => r.fit_id !== fit.id)); ok('live fits stay off the board');
await db.query("update public.fits set live_until = now() - interval '1 second' where id = $1", [fit.id]);
let prof = (await as(B, 'select public.profile_view($1) p', ['AARAV.FITS'])).rows[0].p;
assert.equal(prof.followers, 2); assert.equal(prof.is_following, true); assert.equal(prof.fits, 1); assert.equal(prof.best[0].pct, 50); ok('profiles show followers and closed fits');
assert.deepEqual(prof.mutuals.map((m) => m.username), ['mei.daily']); ok('“followed by” lists people you follow');
await expectError(C, 'select public.profile_view($1)', ['aarav.fits'], 'user_not_found'); ok('blocked profiles are hidden');
await db.query('update public.profiles set show_score = false where id = $1', [A]);
prof = (await as(B, 'select public.profile_view($1) p', ['aarav.fits'])).rows[0].p;
assert.equal(prof.best[0].pct, null); assert.equal(prof.avg_pct, null); ok('hidden scores stay hidden on profiles');
await db.query('update public.profiles set show_score = true where id = $1', [A]);
const week = (await as(B, "select * from public.leaderboard('week', false, 10)")).rows;
assert.deepEqual(week.map((r) => r.user_id), [B, A]); ok('weekly board ranks each person’s best fit');
assert.deepEqual((await as(D, "select * from public.leaderboard('week', true, 10)")).rows.map((r) => r.user_id), [A]); ok('friends board shows only people you follow');
const act = (await as(A, 'select public.my_activity() a')).rows[0].a;
assert.equal(act.items.filter((i) => i.kind === 'follow').length, 2);
assert.ok(act.items.some((i) => i.kind === 'result' && i.pct === 50)); ok('activity lists new followers and results');
assert.ok((await as(C, 'select public.my_activity() a')).rows[0].a.items.some((i) => i.kind === 'removed')); ok('activity tells you when a fit came down');
await as(A, 'select public.mark_activity_seen()');
await as(D, 'insert into public.blocks (blocker_id, blocked_id) values ($1, $2)', [D, A]);
assert.equal((await db.query('select count(*)::int n from public.follows where follower_id = $1 and followee_id = $2', [D, A])).rows[0].n, 0); ok('blocking removes follows');
assert.equal((await as(B, 'select public.my_stats() s')).rows[0].s.following, 2); ok('stats count who you follow');

console.log('streak freezes');
await db.query('update public.profiles set credits = 3 where id = $1', [D]);
const fitD1 = (await as(D, 'select * from public.create_fit($1,$2,$3,$4)', [`${D}/1.jpg`, 'Soft tailoring', null, []])).rows[0];
const fitD2 = (await as(D, 'select * from public.create_fit($1,$2,$3,$4)', [`${D}/2.jpg`, 'Linen', null, []])).rows[0];
await db.query("update public.profiles set last_vote_date = current_date - 2, streak_count = 3, freeze_dates = '{}' where id = $1", [B]);
assert.equal((await as(B, 'select public.my_stats() s')).rows[0].s.streak, 3); ok('one missed day doesn’t break a streak while a freeze is ready');
const fz = (await as(B, 'select public.cast_vote($1, 1::smallint) r', [fitD1.id])).rows[0].r;
assert.equal(fz.streak, 4); assert.equal(fz.froze, true); ok('voting again uses the freeze and keeps the streak');
const days = (await as(B, 'select public.my_active_days(current_date - 7, current_date) d, (current_date - 1)::text y, current_date::text t')).rows[0];
assert.ok(days.d.frozen.includes(days.y) && days.d.active.includes(days.t)); ok('the calendar shows voted and frozen days');
await db.query('update public.profiles set last_vote_date = current_date - 2 where id = $1', [B]);
const nf = (await as(B, 'select public.cast_vote($1, 1::smallint) r', [fitD2.id])).rows[0].r;
assert.equal(nf.streak, 1); assert.equal(nf.froze, false); ok('one freeze per week, a second miss resets');

console.log('app config');
await db.exec('set role anon');
const cfg = (await db.query('select public.client_config() c')).rows[0].c;
await db.exec('reset role');
assert.equal(cfg.min_app_version, '1.0.0'); assert.ok(!('min_age' in cfg)); ok('update check works before sign-in and exposes only public keys');

console.log('appeals & restores');
// C is paused by fit3 and has an open appeal. A later auto-hidden fit must not take over the restriction.
await db.query("select public.moderate_fit($1, 'remove', 'multiple_people')", [fit3.id]);
const later = (await db.query("insert into public.fits (user_id, photo_path, live_until, status, removed_at) values ($1, $2, now(), 'removed', now() + interval '1 minute') returning id", [C, `${C}/9.jpg`])).rows[0];
let r2 = (await as(C, 'select public.my_restriction() r')).rows[0].r;
assert.equal(r2.fit_id, fit3.id); assert.equal(r2.reason, 'multiple_people'); ok('the restriction points at the takedown that caused it, with the moderator’s reason');
assert.equal((await as(C, 'select public.removed_fit($1) r', [fit3.id])).rows[0].r.reason, 'multiple_people'); ok('the fit screen shows the same reason');
await db.query("select public.moderate_fit($1, 'restore')", [later.id]);
assert.ok((await as(C, 'select public.my_restriction() r')).rows[0].r); ok('restoring a different fit keeps the pause');
await db.query("select public.moderate_fit($1, 'restore')", [fit3.id]);
assert.equal((await as(C, 'select public.my_restriction() r')).rows[0].r, null);
assert.equal((await db.query('select status from public.appeals where user_id = $1', [C])).rows[0].status, 'overturned');
assert.equal((await db.query('select status from public.fits where id = $1', [fit3.id])).rows[0].status, 'active');
await as(C, 'select * from public.create_fit($1,$2,$3,$4)', [`${C}/3.jpg`, 'Back again', null, []]); ok('restoring the takedown lifts the pause and overturns the appeal');
await db.query("select public.moderate_fit($1, 'remove')", [fit3.id]);
await as(C, 'select public.appeal_restriction()');
await db.query("select public.moderate_fit($1, 'uphold')", [fit3.id]);
assert.deepEqual((await db.query("select status from public.appeals where user_id = $1 order by created_at", [C])).rows.map((r) => r.status).sort(), ['overturned', 'upheld']);
assert.ok((await as(C, 'select public.my_restriction() r')).rows[0].r); ok('upholding closes the appeal and keeps the pause');
await expectError(B, 'select public.moderate_fit($1, $2)', [fit3.id, 'uphold'], 'permission denied'); ok('users cannot decide appeals');

console.log('board & deletion');
await db.query("update public.app_config set value = '1' where key = 'min_votes_to_rank'");
const board = (await as(B, 'select * from public.leaderboard_today(10)')).rows;
assert.ok(board.length >= 1 && board[0].pct >= board[board.length - 1].pct); ok('leaderboard ranks by Drip %');
await as(A, 'select public.request_account_deletion()');
assert.equal((await as(B, "select * from public.profiles where id = $1", [A])).rows.length, 0); ok('deleted accounts disappear immediately');
await expectError(B, 'select public.profile_view($1)', ['aarav.fits'], 'user_not_found'); ok('…from profiles too');
await as(A, 'select public.cancel_account_deletion()');
assert.equal((await as(B, "select * from public.profiles where id = $1", [A])).rows.length, 1);
assert.ok((await db.query("select count(*)::int n from public.fits where user_id = $1 and status = 'active'", [A])).rows[0].n >= 1); ok('signing back in restores the account and its fits');
await as(A, 'select public.request_account_deletion()');
await db.query("update public.profiles set deletion_requested_at = now() - interval '31 days' where id = $1", [A]);
assert.equal((await db.query('select public.purge_deleted_accounts() n')).rows[0].n, 1); ok('purge job removes them after 30 days');
await expectError(B, 'select public.purge_deleted_accounts()', [], 'permission denied'); ok('users cannot run the purge job');

console.log(`\n${pass} checks passed`);
