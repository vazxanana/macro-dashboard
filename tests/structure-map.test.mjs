// structure-map: the events are read from closed candles only, the exit path, and the report against result.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sideOf, run, statsOf, welch, FIX, EVENTS, MARKETS, PS, HTF } from '../research/edge/structure-map/run.mjs';
import { toArrays, prep, struct } from '../research/edge/auto-researcher/engine.mjs';
const DIR = new URL('../research/edge/structure-map/', import.meta.url);
const R = JSON.parse(fs.readFileSync(new URL('result.json', DIR), 'utf8')), MD = fs.readFileSync(new URL('RESULT.md', DIR), 'utf8');
const seeded = (n, seed = 7) => { let s = seed, p = 100; const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, B = []; for (let i = 0; i < n; i++) { const o = p; p += (r() - 0.5) * 2 + Math.sin(i / 40) * 0.3; B.push({ t: 1735689600 + i * 3600, o, h: Math.max(o, p) + r() * 0.5, l: Math.min(o, p) - r() * 0.5, c: p }); } return B; };

test('the events: a BOS is followed, a CHoCH followed or faded, a pullback trades with the structure', () => {
  const ms = { bk: [1, -1, 1, 0, 0], kd: [1, 2, 2, 0, 0], st: [1, -1, 1, 1, -1], dp: [0, 0, 0, 0.6, 0.3] };
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => sideOf(ms, 0, i)), [1, 0, 0, 0, 0]);
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => sideOf(ms, 1, i)), [0, -1, 1, 0, 0]);
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => sideOf(ms, 2, i)), [0, 1, -1, 0, 0]);
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => sideOf(ms, 3, i)), [0, 0, 0, 1, 0]);
});
test('no look-ahead: trades taken before a cut are the same when every later candle changes; one position at a time; cost is charged', () => {
  const B = seeded(3000), B2 = B.map((b, i) => (i > 2000 ? { ...b, o: b.o + 40, h: b.h + 60, l: b.l + 20, c: b.c + 45 } : b));
  const mk = (bars) => { const D = prep(toArrays(bars), 'xau'); D.sec = 3600; D.tf = '1h'; return D; };
  for (let e = 0; e < 4; e++) { const D = mk(B), D2 = mk(B2), a = run(D, struct(D, 3), e, { mode: 'any' }, 300, D.n), b = run(D2, struct(D2, 3), e, { mode: 'any' }, 300, D2.n), cutT = B[2000 - FIX.hold - 2].t;
    const A = a.filter((x) => x.t < cutT), Bq = b.filter((x) => x.t < cutT); assert.ok(A.length > 5, 'event ' + e); assert.deepEqual(A, Bq);
    for (let k = 1; k < a.length; k++) assert.ok(a[k].t > a[k - 1].t); assert.ok(a.every((x) => x.R < x.g)); }
});
test('statistics: 2026 total, losing months and drawdown from the rows; Welch t', () => {
  const t = (y, m, d) => Date.UTC(y, m, d) / 1000, rows = [{ t: t(2025, 3, 1), R: 2, g: 2.1 }, { t: t(2026, 0, 2), R: 1, g: 1.1 }, { t: t(2026, 0, 3), R: -1, g: -0.9 }, { t: t(2026, 1, 4), R: -1, g: -0.9 }, { t: t(2026, 2, 5), R: 3, g: 3.1 }];
  const s = statsOf(rows); assert.deepEqual([s.n, s.y25.n, s.y26.n, s.y26.total, s.y26.losing, s.y26.months, s.y26.dd], [5, 1, 4, 2, 1, 3, 2]);
  assert.ok(welch([1, 2, 3, 4], [0, 0.5, 1, 0]) > 2); assert.equal(welch([1], [2, 3]), null);
});
test('the report says what the file says, and never calls a cell an edge', () => {
  assert.equal(R.cells, MARKETS.length * 5 * PS.length * EVENTS.length * HTF.length); assert.equal(R.cellsList.filter((c) => c.holds).length, R.held);
  for (const c of R.cellsList) assert.equal(c.holds, c.n >= 100 && c.y25.mean > 0 && c.y26.mean > 0 && c.monthT != null && c.monthT >= 2 && c.holm < 0.05);
  assert.ok(MD.includes(`**Verdict: ${R.verdict}**`)); assert.ok(!/\(to be written\)/.test(MD)); assert.ok(!/is an edge|proven/i.test(MD));
  for (const e of R.events) assert.equal(e.matters, e.welch != null && Math.abs(e.welch) >= 2 && Math.sign(e.d25) === Math.sign(e.d26));
});
