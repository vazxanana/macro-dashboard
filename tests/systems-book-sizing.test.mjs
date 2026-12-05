// systems-book-sizing: the sizing schemes on synthetic trades (offline, no candles).
import test from 'node:test'; import assert from 'node:assert/strict';
import { weights, measure, holm, compDD, riskFor } from '../research/edge/systems-book-sizing/book.mjs';

const H = 3600, D0 = Date.UTC(2024, 0, 1) / 1000;
const tr = (sys, mk, ts, exitT, side, net) => ({ sys, mk, ts: D0 + ts, exitT: D0 + exitT, side, net });

test('S0 is one unit a trade', () => {
  const T = [tr('OBS', 'xau', 0, H, 1, 1), tr('NQ2', 'nas', 2 * H, 3 * H, 1, -1)];
  assert.deepEqual(weights(T, { id: 'S0' }), [1, 1]);
});
test('S7 shares the risk of an open trade on the same market and side of another system only', () => {
  const T = [tr('OBS', 'xau', 0, 10 * H, 1, 1), tr('DOM', 'xau', H, 2 * H, 1, 1), tr('DOM', 'xau', 3 * H, 4 * H, -1, 1), tr('NQ2', 'nas', 5 * H, 6 * H, 1, 1), tr('OBS', 'xau', 6 * H, 7 * H, 1, 1)];
  assert.deepEqual(weights(T, { id: 'S7' }), [1, 0.5, 1, 1, 1]);
});
test('S4 caps the open weight of the book', () => {
  const T = [tr('OBS', 'xau', 0, 10 * H, 1, 1), tr('DOM', 'xau', H, 10 * H, 1, 1), tr('VB', 'xau', 2 * H, 10 * H, 1, 1), tr('BOS', 'xau', 11 * H, 12 * H, 1, 1)];
  assert.deepEqual(weights(T, { id: 'S4', x: 2 }), [1, 1, 0, 1]);
});
test('S6 switches a system off while its last N closed trades sum below zero, and on again', () => {
  const T = [tr('OBS', 'xau', 0, H, 1, -1), tr('OBS', 'xau', 2 * H, 3 * H, 1, -1), tr('OBS', 'xau', 4 * H, 5 * H, 1, 3), tr('OBS', 'xau', 6 * H, 7 * H, 1, 1), tr('OBS', 'xau', 8 * H, 9 * H, 1, 1)];
  // N = 2: third trade sees -1 -1 (off); fourth sees -1 + 3 (on); the switched-off trade still counts in the record
  assert.deepEqual(weights(T, { id: 'S6', x: 2 }), [1, 1, 0, 1, 1]);
});
test('a weight never reads a trade that has not closed', () => {
  // the second trade fills while the first is still open: S6 with N = 1 must not see the first trade's loss
  const T = [tr('OBS', 'xau', 0, 5 * H, 1, -1), tr('OBS', 'xau', H, 2 * H, 1, 1)];
  assert.deepEqual(weights(T, { id: 'S6', x: 1 }), [1, 1]);
});
test('measure scales to one unit a signal; Calmar does not depend on the scale', () => {
  const rows = [1, -1, 2, -0.5, 1].map((r, k) => ({ ts: D0 + k * H, exitT: D0 + k * H + 60, side: 1, sys: 'OBS', r, r2: r, w: 1 }));
  const a = measure(rows, [D0, D0 + 86400]), b = measure(rows.map((x) => ({ ...x, w: 3 })), [D0, D0 + 86400]);
  assert.equal(a.total, 2.5); assert.equal(a.maxDD, 1); assert.equal(a.calmar, b.calmar); assert.equal(b.total, 2.5);
});
test('holm, and the risk that keeps a compounding drawdown under a cap', () => {
  assert.deepEqual(holm([0.01, 0.04, 0.03]), [0.03, 0.06, 0.06]);
  const rows = [-1, -1, -1, 2].map((r, k) => ({ ts: k, exitT: k, r, w: 1 }));
  const r = riskFor(rows, 0.15); assert.ok(Math.abs(compDD(rows, r) - 0.15) < 1e-6);
});
