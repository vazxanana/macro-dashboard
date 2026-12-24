// node --test tests/veteran-speech.test.mjs : an event with no number, and the real-rate line (24 Dec 2026)
import test from 'node:test';
import assert from 'node:assert/strict';
import { noNumber, releaseCheck } from '../council/veteran.mjs';
import { streams } from '../council/trade-review.mjs';
test('a speech or a press conference has no print to wait for', () => {
  for (const t of ['BOJ Gov Ueda Speaks', 'ECB Press Conference', 'FOMC Statement', 'Monetary Policy Summary', 'FOMC Economic Projections']) assert.equal(noNumber(t), true, t);
  for (const t of ['Core PCE Price Index m/m', 'Final GDP q/q', 'BOJ Policy Rate', 'Unemployment Rate', 'MPC Official Bank Rate Votes']) assert.equal(noNumber(t), false, t);
  const at = '2026-12-18T06:30:00.000Z', now = Date.parse(at) / 1000 + 5 * 86400, r = (event) => releaseCheck({ event, scheduledUtc: at, expectation: {}, firstPrint: null }, {}, now);
  assert.equal(r('BOJ Press Conference').noNumber, true); assert.match(r('BOJ Press Conference').surpriseNote, /no number is published/);
  assert.equal(r('Final GDP q/q').noNumber, undefined); assert.match(r('Final GDP q/q').surpriseNote, /^no first print/);
});
test('a stream over several markets is not called gold because its newest trade was', () => {
  const T = (id, market, label, name, c) => ({ id, k: 'replica', market, label, name, side: 'buy', entry: 1, status: 'loss', R: -1, opened: c - 9, filled: c - 9, closed: c });
  const two = [T('a', 'eurusd', 'EUR/USD', 'EUR/USD replica', 1000), T('b', 'xau', 'XAU/USD', 'Gold replica', 2000)];
  assert.equal(streams([], two)[0].name, 'Replica'); assert.equal(streams([], [two[1]])[0].name, 'Gold replica');
});
