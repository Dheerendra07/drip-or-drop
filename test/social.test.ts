import { test } from 'node:test';
import assert from 'node:assert/strict';

import { badgesFor, nextBadge } from '../src/lib/achievements.ts';
import { hms, reasonCopy } from '../src/lib/moderation.ts';
import { ago, isoDay, monthGrid } from '../src/lib/time.ts';
import type { Stats } from '../src/lib/types.ts';
import { compareVersions, isOutdated, parseClientConfig } from '../src/lib/version.ts';

const base: Stats = {
  fits: 0, avgPct: 0, votesGiven: 0, streak: 0, streakBest: 0, votedToday: false, freezeReady: true, credits: 2,
  votesToNextCredit: 10, uploadPausedUntil: null, bestPct: null, bestRank: null, daysPosted: 0, followers: 0, following: 0,
};

test('versions compare numerically, not as text', () => {
  assert.equal(compareVersions('1.10.0', '1.9.3'), 1);
  assert.equal(compareVersions('1.0', '1.0.0'), 0);
  assert.equal(compareVersions('0.9.9', '1.0.0'), -1);
  assert.equal(isOutdated('1.0.0', '1.0.1'), true);
  assert.equal(isOutdated('1.2.0', '1.0.0'), false);
  assert.equal(isOutdated('1.0.0', '1.0.0'), false, 'the minimum itself is still supported');
});

test('client config tolerates missing and malformed keys', () => {
  const c = parseClientConfig({ min_app_version: '1.2.0', whats_new: [{ title: 'A', body: 'b' }, { nope: 1 }, null] });
  assert.equal(c.minVersion, '1.2.0');
  assert.equal(c.storeUrlIos, '');
  assert.deepEqual(c.whatsNew, [{ title: 'A', body: 'b' }]);
  assert.equal(parseClientConfig(null).minVersion, '0.0.0', 'no config never blocks the app');
});

test('badges unlock from stats', () => {
  const none = badgesFor(base);
  assert.equal(none.filter((b) => b.earned).length, 0);
  const some = badgesFor({ ...base, votesGiven: 72, streakBest: 7, bestRank: 1, fits: 3 });
  const earned = new Set(some.filter((b) => b.earned).map((b) => b.key));
  for (const k of ['first_vote', 'first_fit', 'on_fire', 'power_voter', 'top_10', 'fit_of_the_day']) assert.ok(earned.has(k), k);
  assert.ok(!earned.has('century'));
  assert.equal(some.find((b) => b.key === 'century')!.progress, 72);
  assert.ok(!badgesFor({ ...base, bestRank: 11 }).find((b) => b.key === 'top_10')!.earned);
});

test('next badge is the closest one by share of its goal', () => {
  const b = badgesFor({ ...base, votesGiven: 72, streakBest: 7 });
  assert.equal(nextBadge(b)!.key, 'century'); // 72/100 beats 7/30 and 72/1000
  assert.equal(nextBadge(b.map((x) => ({ ...x, earned: true }))), null);
});

test('moderation copy falls back to a generic reason', () => {
  assert.match(reasonCopy('nudity').title, /Nudity/);
  assert.equal(reasonCopy('something_new').title, reasonCopy('other').title);
  assert.equal(reasonCopy(null).title, reasonCopy('other').title);
  assert.equal(hms(47 * 3600e3 + 59 * 60e3 + 12e3), '47:59:12');
  assert.equal(hms(-5), '00:00:00');
});

test('relative times for activity', () => {
  const now = new Date(2026, 11, 14, 15, 0).getTime();
  assert.equal(ago(now - 20e3, now), 'now');
  assert.equal(ago(now - 5 * 60e3, now), '5m');
  assert.equal(ago(now - 3 * 3600e3, now), '3h');
  assert.equal(ago(new Date(2026, 11, 13, 22, 0).getTime(), now), 'Yesterday');
  assert.equal(ago(new Date(2026, 11, 10, 9, 0).getTime(), now), 'Thu');
  assert.equal(ago(new Date(2026, 10, 2).getTime(), now), '2 Nov');
});

test('month grid starts on Monday and pads to whole weeks', () => {
  const dec = monthGrid(2026, 11); // 1 Dec 2026 is a Tuesday
  assert.deepEqual(dec[0], [null, 1, 2, 3, 4, 5, 6]);
  assert.equal(dec.flat().filter(Boolean).length, 31);
  assert.ok(dec.every((w) => w.length === 7));
  assert.equal(monthGrid(2027, 1)[0][0], 1, 'Feb 2027 starts on a Monday');
  assert.equal(isoDay(new Date(2026, 0, 5)), '2026-01-05');
});
