import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../research/edge/gold-eg-limit-exec/run.mjs';
import { RULE } from '../research/edge/gold-eg-limit-exec/orders.mjs';

const M5 = (n, f) => Array.from({ length: n }, (_, k) => { const t = 1800 * 100 + k * 300, p = f(k); return { t, o: p, h: p + 0.2, l: p - 0.2, c: p }; });
test('gold-eg-limit-exec: frozen genome (M30 engulf, limit 0.25 ATR, 6-candle wait, 2 ATR stop, no target, 8 candles)', () => {
  assert.equal(RULE.g.tf, '30m'); assert.deepEqual(RULE.g.entry, { kind: 'lim', k: 0.25, wait: 6 }); assert.equal(RULE.g.rr, 0); assert.equal(RULE.g.hold, 8); assert.deepEqual(RULE.g.dows, [3, 4, 5]);
});
test('gold-eg-limit-exec: a buy limit is asked as ask <= L (dir -2), only where a candle comes near it', () => {
  const m = M5(60, (k) => 100 - k * 0.1), c = { id: 'g', side: 1, ts: m[0].t, waitEnd: m[0].t + 6 * 1800, L: 98 };
  const q = R.fillQueries(c, m); assert.ok(q.length >= 1); for (const x of q) { assert.equal(x[4], -2); assert.equal(x[3], 98); assert.ok(x[2] - x[1] <= 1800); }
  assert.equal(R.fillQueries({ ...c, L: 50 }, m).length, 0);
});
test('gold-eg-limit-exec: fills at the tick ask, a stop at the bid, then commission and financing', () => {
  const c = { id: 'g', side: 1, D: 4, nf: 1, ns: 1 }, F = new Map([['g|f0', ['g|f0', 1000e3, 97.8, 97.9]], ['g|s0', ['g|s0', 1300e3, 93.8, 93.9]]]);
  const f = R.fillOf(c, F); assert.equal(f.px, 97.9); const o = R.outcomeOf(c, f, F, new Map());
  assert.equal(o.ex, 'stop'); assert.ok(Math.abs(o.R - (93.8 - 97.9) / 4) < 1e-9); assert.ok(o.net < o.R);
  assert.equal(R.fillOf({ ...c, nf: 1 }, new Map([['g|f0', ['g|f0', null]]])).none, true);
  assert.equal(R.fillOf({ ...c, nf: 2 }, F).missing, true);
});
test('gold-eg-limit-exec: the chain takes one at a time on the broker outcomes', () => {
  const C = [{ id: 'a', ts: 0, waitEnd: 6 * 1800 }, { id: 'b', ts: 1800, waitEnd: 7 * 1800 }, { id: 'c', ts: 20 * 1800, waitEnd: 26 * 1800 }];
  const res = new Map([['a', { fill: { t: 900 }, o: { at: 5 * 1800, R: 1 } }], ['b', { fill: { t: 2000 }, o: { R: 1 } }], ['c', { fill: { none: true }, o: {} }]]);
  assert.deepEqual(R.chain(C, res).map((x) => x.c.id), ['a']);
});
