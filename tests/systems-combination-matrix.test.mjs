// systems-combination-matrix: the tag and the statistics helpers, offline on synthetic fills.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tag, WIN, nyDayStart, holm, bh, welch } from '../research/edge/systems-combination-matrix/study.mjs';

const T = (s) => Date.parse(s) / 1000;

test('tag: the most recent B fill strictly before A, inside the window, decides', () => {
  const A = [{ t: T('2024-03-05T14:00:00Z'), side: 1 }, { t: T('2024-03-05T20:00:00Z'), side: 1 }, { t: T('2024-03-06T09:00:00Z'), side: -1 }];
  const B = [{ t: T('2024-03-05T11:00:00Z'), side: -1 }, { t: T('2024-03-05T13:00:00Z'), side: 1 }, { t: T('2024-03-05T20:00:00Z'), side: -1 }, { t: T('2024-03-06T08:00:00Z'), side: 1 }, { t: T('2024-03-06T08:00:00Z'), side: -1 }];
  // A0: last B before 14:00 is the 13:00 buy -> confirmed; A1: the 20:00 sell is not strictly before, the 13:00 buy is over 4 h back -> alone;
  // A2: both sides at the same latest time -> conflict
  assert.deepEqual(tag(A, B, WIN.W4), ['conf', 'alone', 'confl']);
  // New York day: A1 at 20:00 UTC (15:00 New York) still sees the 13:00 buy of the same day
  assert.deepEqual(tag(A, B, WIN.WD), ['conf', 'conf', 'confl']);
});

test('nyDayStart: 17:00 New York, summer and winter', () => {
  assert.equal(nyDayStart(T('2024-07-10T12:00:00Z')), T('2024-07-09T21:00:00Z'));
  assert.equal(nyDayStart(T('2024-01-10T23:30:00Z')), T('2024-01-10T22:00:00Z'));
  assert.equal(nyDayStart(T('2024-01-14T23:30:00Z')), T('2024-01-14T22:00:00Z'));   // the Sunday reopen starts Monday's day
});

test('holm, bh and welch', () => {
  assert.deepEqual(holm([0.01, 0.04, 0.03]), [0.03, 0.06, 0.06]);
  assert.deepEqual(bh([0.01, 0.04, 0.03]), [true, true, true]);
  const w = welch([1, 2, 3, 4], [0, 0, 1, 1]);
  assert.ok(w.t > 2 && w.p > 0 && w.p < 0.05);
});
