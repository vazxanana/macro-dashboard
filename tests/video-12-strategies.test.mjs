// The twelve strategies of the owner's video (22 Dec 2026): the study's engine by hand, no market data.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cols, RULES, walk, stats, rng, noSunday, rsi, sma, nights, COST } from '../research/edge/video-12-strategies/run.mjs';
const T0 = Date.UTC(2024, 0, 1) / 1000, D = 86400, flat = (n) => Array.from({ length: n }, (_, i) => [T0 + i * D, 100, 101, 99, 100]);
const hand = (B, sig, o = {}) => ({ sig: B.c.map((_, i) => sig.includes(i)), out: null, stop: (i, e) => e - 10, A: B.c.map(() => 1), ...o });
const cost = (m, a, b, e, k) => (COST[m] + nights(a, b) * 0.00008 * e) / k;
test('next open, stop first, gaps at the open, target, time limit, one trade at a time, costs off', () => {
  const L = flat(60); L[6] = [L[6][0], 100, 130, 89, 100]; L[21] = [L[21][0], 80, 82, 79, 81]; L[31] = [L[31][0], 100, 125, 99, 120]; const B = cols(L), r = hand(B, [5, 20, 30, 40, 41]);
  let a = walk(B, { ...r, tgt: 2, max: 3 }, 'eurusd', 1); assert.equal(a.length, 4); assert.ok(Math.abs(a[0].R + 1 + cost('eurusd', B.t[6], B.t[6], 100, 10)) < 1e-9, 'both in one candle: the stop'); assert.ok(Math.abs(a[1].R - (100 - 80) / 10) < 3, 'the entry itself is the gapped open'); assert.ok(a[2].R > 1.9 && a[2].R < 2.01); assert.equal(a[3].x, B.t[44]);
  L[22] = [L[22][0], 60, 61, 59, 60]; const g = walk(cols(L), hand(B, [20]), 'eurusd', 1)[0]; assert.ok(Math.abs(g.R - (60 - 80) / 10) < 0.02, 'a gap fills at the open');
});
test('no rule sees later candles, and a sell is the buy on the chart turned over', () => {
  const r = rng(5); let p = 100; const L = Array.from({ length: 900 }, (_, i) => { const o = p, c = (p *= 1 + (r() - 0.5) * 0.03); return [T0 + i * D, o, Math.max(o, c) * (1 + r() * 0.006), Math.min(o, c) * (1 - r() * 0.006), c]; }), B = cols(L);
  for (const [k, f] of Object.entries(RULES)) { const a = f(B), n = a.sig.filter(Boolean).length; assert.ok(n > 3, k + ': ' + n); for (const q of [433, 700]) { const b = f(cols(L.slice(0, q))); assert.deepEqual(b.sig, a.sig.slice(0, q), k); if (b.out) assert.deepEqual(b.out, a.out.slice(0, q), k); }
    for (let i = 0; i < B.n - 1; i++) if (a.sig[i] && a.A[i]) assert.ok(k === '6' ? a.stop(i, B.o[i + 1]) < B.c[i] : a.stop(i, B.o[i + 1]) < B.o[i + 1], 'a stop under every buy'); }
});
test('the definitions: RSI, average, months, nights', () => {
  assert.equal(sma([1, 2, 3, 4], 2)[3], 3.5); assert.equal(rsi([1, 2, 3, 4, 5], 2)[4], 100); { const S = Date.UTC(2024, 0, 7) / 1000, w = noSunday(cols([[S - 2 * D, 1, 2, 1, 2], [S, 3, 9, 3, 4], [S + D, 4, 5, 2, 5]])); assert.deepEqual([w.n, w.o[1], w.h[1], w.l[1], w.c[1]], [2, 3, 9, 2, 5]); } assert.equal(nights(T0, T0 + 7 * D), 7); const s = stats([{ t: T0, R: 1 }, { t: T0 + 40 * D, R: -1 }, { t: T0 + 41 * D, R: 2 }]); assert.equal(s.n, 3); assert.equal(s.won, 0.667); assert.equal(s.b, 1.5);
});
test('the published result names every rule of the video that could be tested, with its verdict', () => {
  const R = JSON.parse(fs.readFileSync(new URL('../research/edge/video-12-strategies/result.json', import.meta.url), 'utf8')).rules; for (const k of [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12]) assert.ok(Object.values(R).some((x) => x.rule === k && ['holds', 'lead', 'no edge'].includes(x.verdict)), String(k));
});
