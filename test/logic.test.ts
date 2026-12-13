import { test } from 'node:test';
import assert from 'node:assert/strict';

import { ageFrom } from '../src/lib/age.ts';
import { errorCopy, ApiError } from '../src/lib/types.ts';
import { verdictFor } from '../src/lib/verdict.ts';
import { heatLevel, lensStretch, magnify, voteDirection } from '../src/theme/motion.ts';

test('swipe votes on distance or velocity', () => {
  assert.equal(voteDirection(120, 0), 1);
  assert.equal(voteDirection(-120, 0), -1);
  assert.equal(voteDirection(30, 900), 1, 'a fast flick votes from the middle');
  assert.equal(voteDirection(-30, -900), -1);
  assert.equal(voteDirection(60, 200), 0, 'small slow drags snap back');
});

test('tab lens stretch is capped at 1.4x and magnify fades out by 70pt', () => {
  assert.equal(lensStretch(0), 1);
  assert.equal(lensStretch(1100), 1.5 > 1.4 ? 1.4 : 1.5);
  assert.equal(lensStretch(99999), 1.4);
  assert.equal(magnify(0), 1.3);
  assert.equal(magnify(70), 1);
  assert.equal(magnify(200), 1);
});

test('heat levels', () => {
  assert.deepEqual([10, 40, 65, 90].map(heatLevel), [0, 1, 2, 3]);
});

test('age gate', () => {
  const y = new Date().getFullYear();
  assert.equal(ageFrom('1', '1', String(y - 30)), 30);
  assert.ok((ageFrom('31', '12', String(y - 18)) ?? 99) <= 18);
  assert.equal(ageFrom('31', '02', '2000'), null, 'impossible dates are rejected');
  assert.equal(ageFrom('', '', ''), null);
});

test('verdicts are kind, and quiet rounds are explained', () => {
  assert.equal(verdictFor(90, 40).tier, 'fire');
  assert.equal(verdictFor(75, 40).tier, 'drip');
  assert.equal(verdictFor(55, 40).tier, 'mixed');
  assert.equal(verdictFor(20, 40).tier, 'bold');
  assert.equal(verdictFor(100, 1).tier, 'quiet');
  assert.match(verdictFor(0, 0).title, /quiet/);
});

test('server errors map to human copy', () => {
  assert.match(errorCopy(new ApiError('too_young')), /18/);
  assert.match(errorCopy(new ApiError('no_credits')), /Vote on 10/);
  assert.match(errorCopy(new Error('weird')), /glitched/);
});
