// nas100-systems-drawdown: the exit with no lever is the engine's; a stop is only ever moved toward profit; book levers skip as written.
import test from 'node:test'; import assert from 'node:assert/strict';
import { exitOf, bookLever, measure } from '../research/edge/nas100-systems-drawdown/study.mjs';
const bars = (rows) => ({ n: rows.length, t: Float64Array.from(rows.map((_, k) => k * 300)), o: Float64Array.from(rows.map((r) => r[0])), h: Float64Array.from(rows.map((r) => r[1])), l: Float64Array.from(rows.map((r) => r[2])), c: Float64Array.from(rows.map((r) => r[3])) });
const order = { fi: 0, side: 1, fill: 100, dist: 10, stop: 90, tgt: 130, cst: 0, fillBarTgt: false };
test('no lever: stop, target and time exit as the engine', () => {
  const D = bars([[100, 101, 99, 100], [100, 131, 99, 125], [125, 126, 124, 125]]); assert.equal(exitOf(D, order, 10).R, 3);
  const E = bars([[100, 101, 99, 100], [100, 105, 89, 95]]); assert.equal(exitOf(E, order, 10).R, -1);
  const F = bars([[100, 101, 99, 100], [100, 105, 95, 104], [104, 106, 103, 105]]); const x = exitOf(F, order, 2); assert.equal(x.R, 0.5); assert.ok(x.te);
});
test('break-even after +1R moves the stop to the fill from the next candle only', () => {
  const D = bars([[100, 101, 99, 100], [100, 112, 99, 105], [105, 106, 95, 96]]);
  assert.equal(exitOf(D, order, 10).R, -0.4); assert.equal(exitOf(D, order, 10, { stop: 'BE1' }).R, 0);
  const G = bars([[100, 101, 99, 100], [100, 112, 89, 105]]); assert.equal(exitOf(G, order, 10, { stop: 'BE1' }).R, -1);   // same candle: the original stop
});
test('a half off at +1R', () => { const D = bars([[100, 101, 99, 100], [100, 111, 99, 105], [105, 106, 89, 90]]); assert.equal(exitOf(D, order, 10, { partial: 1 }).R, 0); });
test('daily loss stop and cap skip as written', () => {
  const tr = [{ ts: 0, exitT: 100, net: -2, w: 1, side: 1 }, { ts: 200, exitT: 300, net: 1, w: 1, side: 1 }, { ts: 150, exitT: 400, net: 1, w: 1, side: 1 }];
  assert.equal(bookLever(tr, 'daily', 2, {}).length, 1); assert.equal(bookLever(tr, 'cap', 1, {}).length, 2);
  const m = measure([{ ts: 0, exitT: 10, net: 2, w: 1, side: 1 }, { ts: 20, exitT: 30, net: -3, w: 1, side: 1 }, { ts: 40, exitT: 50, net: 1, w: 1, side: 1 }], [0, 86400 * 40], 86400 * 40);
  assert.equal(m.maxDD, 3); assert.equal(m.total, 0);
});
