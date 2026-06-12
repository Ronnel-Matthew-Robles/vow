import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newStreak, recordKept, recordSlip, streakDays, dayLine } from '../src/lib/streak.js';

const DAY = 86400000;

test('new streak starts now with zero counts', () => {
  const s = newStreak(1000);
  assert.deepEqual(s, { startedAt: 1000, keptCount: 0, slipCount: 0, bestDays: 0 });
});

test('kept increments count, keeps start', () => {
  const s = recordKept(newStreak(1000), 5000);
  assert.equal(s.keptCount, 1);
  assert.equal(s.startedAt, 1000);
});

test('streakDays counts whole days since start', () => {
  assert.equal(streakDays(newStreak(0), DAY * 3 + 5), 3);
  assert.equal(streakDays(newStreak(0), DAY - 1), 0);
});

test('slip resets start, increments slipCount, preserves bestDays high-water mark', () => {
  const s = recordSlip(newStreak(0), DAY * 10);
  assert.equal(s.slipCount, 1);
  assert.equal(s.startedAt, DAY * 10);
  assert.equal(s.bestDays, 10);
  assert.equal(streakDays(s, DAY * 10), 0);
});

test('a later shorter run never lowers bestDays', () => {
  let s = recordSlip(newStreak(0), DAY * 10);
  s = recordSlip(s, DAY * 12);
  assert.equal(s.bestDays, 10);
  assert.equal(s.slipCount, 2);
});

test('dayLine never says day zero and handles missing streaks', () => {
  assert.equal(dayLine(null, 0), 'Today can be the first day of your vow.');
  assert.equal(dayLine(newStreak(0), 1000), 'Today is the first day of your vow.');
  assert.equal(dayLine(newStreak(0), DAY + 5), 'Day 1 of your vow.');
  assert.equal(dayLine(newStreak(0), DAY * 12), 'Day 12 of your vow.');
});

test('kept choices survive a slip', () => {
  let s = recordKept(newStreak(0), 100);
  s = recordKept(s, 200);
  s = recordSlip(s, DAY);
  assert.equal(s.keptCount, 2);
});
