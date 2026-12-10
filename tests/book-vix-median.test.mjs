// research/edge/book-vix-median: the VIX signal uses only earlier closes; fractals, forks, the median line and its touch.
import test from 'node:test'; import assert from 'node:assert/strict';
import { parseVix, highFlags, vixClass, fractal, forks, lineAt, mid, touched, holm, maxDD, LOOK, N } from '../research/edge/book-vix-median/run.mjs';

test('VIX: missing days dropped, high only above the 90th percentile of the 252 closes before, the fill day never read', () => {
  const vx = parseVix('observation_date,VIXCLS\n2020-01-01,.\n' + Array.from({ length: LOOK + 2 }, (_, i) => `2020-${String(1 + Math.floor(i / 28)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')},${i < LOOK ? 10 + (i % 10) : i === LOOK ? 18 : 40}`).join('\n'));
  assert.equal(vx.length, LOOK + 2);
  const f = highFlags(vx);
  assert.equal(f[LOOK - 1], null); assert.equal(f[LOOK], false); assert.equal(f[LOOK + 1], true);   // 18 equals the 90th percentile: not above it
  const dHigh = vx[LOOK + 1].d, ts = Date.parse(dHigh + 'T12:00:00Z') / 1000;
  assert.equal(vixClass(vx, f, ts), false);           // same-day close is not known: the earlier close is used
  assert.equal(vixClass(vx, f, ts + 86400), true);
});

test('fractals, alternating pivots and the median line', () => {
  const hl = [[10, 9], [11, 10], [14, 12], [11, 10], [10, 8], [9, 6], [10, 8], [11, 9], [15, 12], [12, 10], [11, 9], [10, 7], [11, 8], [12, 9], [13, 10]];
  const c = hl.map(([h, l]) => ({ h, l, o: (h + l) / 2, c: (h + l) / 2 }));
  assert.equal(fractal(c, 2), 1); assert.equal(fractal(c, 5), -1); assert.equal(fractal(c, 8), 1);
  const F = forks(c);
  assert.equal(F[0].c, 10); assert.deepEqual(F[0].P.map((p) => p[0]), [2, 5, 8]);
  const M = mid(F[0].P); assert.deepEqual(M, [6.5, 10.5]);
  assert.equal(lineAt(F[0].P[0], M, 2), 14); assert.equal(lineAt(F[0].P[0], M, 6.5), 10.5);
  const flat = Array.from({ length: N + 3 }, () => ({ h: 1, l: 0, o: 0.5, c: 0.5 }));
  assert.equal(touched(flat, 0, [0, 0.5], [1, 0.5]), 1); assert.equal(touched(flat, 0, [0, 5], [1, 5]), 0);
});

test('Holm and drawdown', () => {
  assert.deepEqual(holm([0.01, 0.04, 0.03]), [0.03, 0.06, 0.06]);
  assert.equal(maxDD([1, -2, -1, 3, -1]), 3);
});
