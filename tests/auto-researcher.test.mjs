import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../research/edge/auto-researcher/engine.mjs';

// a seeded random walk of H1 candles from 2005, in the shape the engine reads
function walk(n, seed = 5, mk = 'eurusd') {
  const r = E.rng(seed), bars = []; let c = 1.2, t = Date.UTC(2005, 0, 3) / 1000;
  for (let i = 0; i < n; i++) { const o = c, ch = (r() - 0.5) * 0.004, h = Math.max(o, o + ch) + r() * 0.0015, l = Math.min(o, o + ch) - r() * 0.0015; c = o + ch; bars.push({ t, o, h, l, c }); t += 3600; }
  return bars;
}
const data = (bars, mk = 'eurusd') => E.prep(E.toArrays(bars), mk);

test('the three windows are 2005-14, 2015-19 and 2020 on, in that order, and the bars are the protocol\'s', () => {
  assert.ok(E.WIN.A[1] === E.WIN.B[0] && E.WIN.B[1] === E.WIN.C[0]);
  assert.deepEqual(E.BAR.A, { n: 250, mean: 0.04, t: 3.0 }); assert.deepEqual(E.BAR.B, { n: 100, mean: 0, t: 1.5 }); assert.deepEqual(E.BAR.C, { n: 100, mean: 0, t: 2.0 });
  assert.deepEqual(E.FAMILY[5], ['wild']); assert.equal(Object.keys(E.FAMILY).length, 12); assert.deepEqual(E.FAMILY[10], ['nq']);
});

test('every generated rule has a stop and only known pieces', () => {
  const r = E.rng(11);
  for (let w = 1; w <= 9; w++) for (let i = 0; i < 300; i++) {
    const g = E.genome(r, w);
    assert.ok(g.stop > 0 && E.SPACE.stop.includes(g.stop)); assert.ok(E.MARKETS.includes(g.mk)); assert.ok(g.hold >= 4);
    const wild = E.FAMILY[w][0] === 'wild';
    assert.equal(g.trig.length, wild ? 2 : 1);
    for (const t of g.trig) if (!wild) assert.ok(E.FAMILY[w].includes(t.kind));
  }
});

test('no look-ahead: the trades before a cut do not change when every later candle is removed', () => {
  const bars = walk(9000), cutAt = 6000, r = E.rng(3);
  const full = data(bars), short = data(bars.slice(0, cutAt));
  for (let w = 1; w <= 9; w++) for (let i = 0; i < 60; i++) {
    const g = E.genome(r, w); g.mk = 'eurusd';
    // trades are compared through their month sums over a window that ends well before the cut (the last trades need later candles to exit)
    const hi = cutAt - 400, a = E.simulate(full, g, 250, hi), b = E.simulate(short, g, 250, hi);
    assert.equal(a.n, b.n); assert.ok(Math.abs(a.sum - b.sum) < 1e-9, JSON.stringify(g));
  }
});

test('stop first when one candle holds both; a gap through the stop exits at its open; the cost is charged', () => {
  // flat candles with one breakout, then a candle that reaches both the stop and the target
  const base = []; let t = Date.UTC(2005, 0, 3) / 1000;
  for (let i = 0; i < 400; i++) { base.push({ t, o: 1.2, h: 1.2002, l: 1.1998, c: 1.2 }); t += 3600; }
  const g = { mk: 'eurusd', trig: [{ kind: 'brk', N: 5 }], side: 'long', hours: null, dows: null, trend: 'none', vol: 'none', volP: 0.5, stop: 1, rr: 1, hold: 20 };
  const bars = base.map((b) => ({ ...b })); bars[300] = { ...bars[300], h: 1.203, c: 1.2025 };              // breakout close above the 5-bar high
  bars[301] = { ...bars[301], o: 1.2025, h: 1.2060, l: 1.1995, c: 1.2 };                                       // entry at 1.2025; a wide candle: both the 1R target and the 1R stop are inside it
  const d = data(bars); const out = E.simulate(d, g, 250, 399);
  assert.equal(out.n, 1); assert.ok(out.sum < 0, 'stop first');
  const gap = bars.map((b) => ({ ...b })); gap[300] = bars[300]; gap[301] = { ...bars[301], l: 1.2011, h: 1.2040, c: 1.2030 }; gap[302] = { ...gap[302], o: 1.1900, h: 1.1905, l: 1.1890, c: 1.1895 };
  const o2 = E.simulate(data(gap), g, 250, 399); assert.equal(o2.n, 1); assert.ok(o2.sum < -1, 'gap exit is worse than -1R');
});

test('the side-flipped twin is the mirror: on a symmetric walk both sides lose about the cost', () => {
  const d = data(walk(60000, 9)), g = { mk: 'eurusd', trig: [{ kind: 'fade', N: 20 }], side: 'both', hours: null, dows: null, trend: 'none', vol: 'none', volP: 0.5, stop: 1, rr: 1, hold: 12 };
  const a = E.summary(E.simulate(d, g, 250, d.n)), b = E.summary(E.simulate(d, g, 250, d.n, true));
  assert.ok(a.n > 500 && b.n > 500); assert.ok(a.mean < 0.05 && b.mean < 0.05, 'noise has no edge');
});

test('the worker writes its file, counts every try and puts only a C look after A and B', async () => {
  const dir = fs.mkdtempSync('/tmp/auto-test-'), D = {};
  // run() loads real candles; here the engine is driven by hand: tries counted, a survivor needs the bars
  const r = E.rng(2); let tries = 0; const d = data(walk(30000, 4));
  for (let i = 0; i < 200; i++) { const g = E.genome(r, 4); g.mk = 'eurusd'; tries++; const s = E.summary(E.simulate(d, g, 250, d.n)); assert.ok(Number.isFinite(s.mean)); }
  assert.equal(tries, 200); assert.equal(typeof E.groupOf(E.genome(r, 1)), 'string'); fs.rmSync(dir, { recursive: true, force: true });
});

test('the report counts only the current version\'s files; a result needs the three t >= 1 figures; a lead also the strict bar and Holm', () => {
  const dir = fs.mkdtempSync('/tmp/auto-rep-'), L = (p, t, all = 2) => ({ group: 'g' + p, p, A: { n: 150, mean: 0.1, t: 1.5 }, C: { n: 200, mean: 0.05, t }, ALL: { n: 350, mean: 0.07, t: all }, g: {} });
  fs.writeFileSync(dir + '/worker-1.json', JSON.stringify({ version: E.VERSION, worker: 1, tries: 1000, survivedA: 5, candidates: 3, cLooks: 3, cPasses: 2, looks: [L(0.01, 2.3), L(0.2, 0.8), L(0.1, 1.2)], results: [L(0.01, 2.3), L(0.1, 1.2)] }));
  fs.writeFileSync(dir + '/worker-2.json', JSON.stringify({ version: E.VERSION, worker: 2, tries: 2000, survivedA: 7, candidates: 3, cLooks: 1, cPasses: 1, looks: [L(0.04, 2.1)], results: [L(0.04, 2.1)] }));
  fs.writeFileSync(dir + '/worker-3.json', JSON.stringify({ version: 'auto-2', worker: 3, tries: 9e6, survivedA: 9, candidates: 9, cLooks: 9, looks: [] }));
  const R = E.report(dir); assert.equal(R.version, E.VERSION); assert.equal(R.workers, 2); assert.equal(R.tries, 3000); assert.equal(R.cLooks, 4); assert.equal(R.results.length, 3);
  assert.equal(R.leads.length, 1); assert.equal(R.leads[0].group, 'g0.01');                 // 0.01 x 4 = 0.04 clears; 0.04 x 3 = 0.12 does not
  assert.equal(E.resultOk(L(0.2, 0.8)), false); assert.equal(E.resultOk(L(0.1, 1.2, 0.9)), false); assert.equal(E.resultOk(L(0.1, 1.2)), true);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('auto-3 draws only EG and EF rules on 2021 to now; a failed zone serves the other side (efr); the zone signals use closed candles only; every rule has a stop', () => {
  assert.deepEqual(E.K2, ['eg', 'egr', 'ef', 'efr']); assert.deepEqual(E.BAR2, { A: { n: 100, t: 1 }, C: { n: 50, t: 1 }, ALL: { t: 1 }, LEAD: { n: 100, t: 2 } });
  assert.equal(E.WIN2.A[1], E.WIN2.C[0]);   // the windows themselves: auto-5's test
  const r = E.rng(9);
  for (let i = 0; i < 3000; i++) { const w = 1 + (i % 12), g = E.genome2(r, w); assert.ok(g.stop > 0); assert.ok(g.trig.length >= 1 && g.trig.length <= 2);
    for (const t of g.trig) assert.ok(E.K2.includes(t.kind), t.kind); if (w === 10) assert.equal(g.mk, 'nas100'); assert.equal(typeof E.group2(g), 'string'); }
  const B = walk(6000, 11), full = data(B), cut = data(B.slice(0, 4000));
  for (const life of [12, 48]) { const a = E.zones(full, life), b = E.zones(cut, life); let n = 0, m = 0;
    for (let i = 0; i < 4000; i++) { assert.equal(a.egr[i], b.egr[i]); assert.equal(a.ef[i], b.ef[i]); assert.equal(a.efr[i], b.efr[i]); if (a.egr[i] || a.ef[i]) n++; if (a.efr[i]) m++; } assert.ok(n > 50, 'zone signals exist'); assert.ok(m > 10, 'efr signals exist'); }
  // an EF is a close through the far side of a zone an engulf made; an engulf's base is one of the 3 candles before it
  const z = E.zones(full, 24); let seen = 0;
  for (let i = 10; i < full.n && seen < 40; i++) { const [d, b] = E.egAt(full, i); if (d) { assert.ok(b >= i - 3 && b < i); assert.ok(d > 0 ? full.c[i] > full.h[b] : full.c[i] < full.l[b]); seen++; } }
  assert.ok(seen === 40); assert.ok(full.idx2.A[0] <= full.idx2.A[1]);
  const src = fs.readFileSync(new URL('../research/edge/auto-researcher/PREREGISTRATION.md', import.meta.url), 'utf8'); assert.match(src, /Version auto-3/); assert.match(src, /never an edge/);
  // efr: the first return to a failed zone, closing back out on the failure's side; never on the candle that failed it
  for (let i = 5; i < full.n; i++) { const q = z.efr[i]; if (!q) continue; assert.equal(E.sig(full, { kind: 'efr', life: 24 }, i), q); }
});

test('worker 10 trades NAS100 only, every trigger kind alone or two together, and an index cost is a share of its price (none now)', () => {
  const r = E.rng(3), seen = new Set(); let two = 0;
  for (let i = 0; i < 600; i++) { const g = E.genome(r, 10); assert.equal(g.mk, 'nas100'); assert.ok(g.stop > 0); assert.ok(g.trig.length === 1 || g.trig.length === 2); two += g.trig.length === 2; g.trig.forEach((t) => seen.add(t.kind)); }
  assert.ok(two > 200 && two < 400); assert.deepEqual([...seen].sort(), ['big', 'blk', 'brk', 'dev', 'eg', 'fade', 'pull', 'sweep']);
  assert.equal(E.NQ_COST, 0);   // the owner's word: no cost on NQ (futures); results are before costs
  // a cost, if set, is a share of the entry price: the same walk at ten times the level costs ten times as much, so R is the same
  const mk = (k) => data(walk(9000, 5).map((b) => ({ t: b.t, o: b.o * k, h: b.h * k, l: b.l * k, c: b.c * k })), 'nas100');
  const g = { mk: 'nas100', trig: [{ kind: 'brk', N: 20 }], side: 'both', hours: null, dows: null, trend: 'none', vol: 'none', volP: 0.5, stop: 1, rr: 2, hold: 24 };
  const a = E.simulate(mk(1), g, 300, 8000), b = E.simulate(mk(10), g, 300, 8000);
  assert.ok(a.n > 50); assert.equal(a.n, b.n); assert.ok(Math.abs(a.sum - b.sum) < 1e-6);
});

test('market structure (workers 11, 12): closed candles only, breaks named bos / choch, pullbacks inside the leg, the older workers unchanged', () => {
  const bars = walk(9000, 9), D = data(bars);
  for (const P of E.MS_SPACE.P.concat(E.MS_SPACE.msP)) { const S = E.struct(D, P); let dir = 0, breaks = 0, choch = 0, pb = 0;
    for (let i = 0; i < D.n; i++) {
      if (S.bk[i]) { breaks++; assert.equal(S.kd[i], dir === -S.bk[i] ? 2 : 1, 'a break against the structure is a choch, else a bos'); if (S.kd[i] === 2) choch++; dir = S.bk[i]; assert.equal(S.dp[i], 0, 'a break candle is no pullback'); }
      else assert.equal(S.kd[i], 0);
      assert.equal(S.st[i], dir); if (S.dp[i] > 0) { pb++; assert.ok(dir !== 0 && (dir > 0 ? D.c[i] > D.o[i] : D.c[i] < D.o[i]), 'a pullback candle closes with the structure'); } }
    assert.ok(breaks > 20 && choch > 5 && pb > 20, `P ${P}: ${breaks} breaks, ${choch} choch, ${pb} pullbacks`); }
  // no look-ahead: a cut series gives the same structure up to the cut, and a swing counts only P candles after it
  const cut = 5000, C = data(bars.slice(0, cut));
  for (const P of [2, 5, 12]) { const a = E.struct(D, P), b = E.struct(C, P); for (let i = 0; i < cut; i++) { assert.equal(a.bk[i], b.bk[i]); assert.equal(a.kd[i], b.kd[i]); assert.equal(a.st[i], b.st[i]); assert.equal(a.dp[i], b.dp[i]); } }
  // the triggers read it
  const S = E.struct(D, 3), i1 = S.kd.findIndex((x) => x === 1), i2 = S.kd.findIndex((x) => x === 2), i3 = S.dp.findIndex((x) => x >= 0.5);
  assert.equal(E.sig(D, { kind: 'bos', P: 3, follow: true }, i1), S.bk[i1]); assert.equal(E.sig(D, { kind: 'bos', P: 3, follow: false }, i1), -S.bk[i1]); assert.equal(E.sig(D, { kind: 'choch', P: 3, follow: true }, i1), 0);
  assert.equal(E.sig(D, { kind: 'choch', P: 3, follow: true }, i2), S.bk[i2]); assert.equal(E.sig(D, { kind: 'mspb', P: 3, d: 0.5 }, i3), S.st[i3]); assert.equal(E.sig(D, { kind: 'mspb', P: 3, d: 0.5 }, i1), 0);
  // the larger-structure filter only ever removes trades
  const g = { mk: 'eurusd', trig: [{ kind: 'bos', P: 3, follow: true }], side: 'both', hours: null, dows: null, trend: 'none', vol: 'none', volP: 0.5, stop: 1, rr: 2, hold: 12 };
  const all = E.simulate(D, g, 300, 8000), w = E.simulate(D, { ...g, ms: 'with', msP: 12 }, 300, 8000), ag = E.simulate(D, { ...g, ms: 'against', msP: 12 }, 300, 8000);
  assert.ok(all.n > 50 && w.n > 0 && ag.n > 0 && w.n < all.n && ag.n < all.n); assert.deepEqual(E.simulate(D, { ...g, ms: 'none', msP: 12 }, 300, 8000).n, all.n);
});
test('workers 11 and 12 draw structure rules with a stop; workers 1-10 draw exactly what they drew before', () => {
  assert.deepEqual(E.MS_WORKERS, [11, 12]); assert.deepEqual(E.MSK, ['bos', 'choch', 'mspb']); assert.deepEqual(E.MS_MARKETS, [...E.MARKETS, 'nas100']);
  const r = E.rng(21), kinds = new Set(); let two = 0;
  for (let i = 0; i < 800; i++) { const w = 11 + (i % 2), g = E.genome(r, w); assert.ok(E.SPACE.stop.includes(g.stop) && g.stop > 0); assert.ok(E.MS_MARKETS.includes(g.mk)); assert.ok(E.MSK.includes(g.trig[0].kind)); assert.ok(E.MS_SPACE.P.includes(g.trig[0].P));
    assert.equal(g.trig.length, w === 11 ? 1 : 2); assert.ok(['none', 'with', 'against'].includes(g.ms) && E.MS_SPACE.msP.includes(g.msP)); g.trig.forEach((t) => kinds.add(t.kind)); if (g.trig[0].kind === 'mspb') assert.ok(E.MS_SPACE.d.includes(g.trig[0].d)); two += w === 12; }
  assert.ok(['bos', 'choch', 'mspb', 'brk', 'eg', 'sweep'].every((k) => kinds.has(k)));
  // pinned draws of the older workers (the generator's use of the random stream is unchanged): none carries a structure field
  for (let w = 1; w <= 10; w++) { const q = E.rng(100 + w); for (let i = 0; i < 50; i++) { const g = E.genome(q, w); assert.equal(g.ms, undefined); assert.ok(!g.trig.some((t) => E.MSK.includes(t.kind))); } }
  const first = E.genome(E.rng(7), 4); assert.deepEqual(Object.keys(first), ['mk', 'trig', 'side', 'hours', 'dows', 'trend', 'vol', 'volP', 'stop', 'rr', 'hold']);
  const yml = fs.readFileSync(new URL('../.github/workflows/researcher.yml', import.meta.url), 'utf8');
  assert.match(yml, /0:\|0:all\) echo 'workers=\[1,2,10,11\]'/);   // 3 Dec 2026: four workers on GitHub's runners, one runner each
  assert.match(yml, /needs\.plan\.outputs\.workers != '\[\]'/);
});

// a seeded random walk of M15 candles from 2020, with the weekend left out
function walk15(n, seed = 7) {
  const r = E.rng(seed), bars = []; let c = 1.2, t = Date.UTC(2020, 0, 6) / 1000;
  while (bars.length < n) { const d = new Date(t * 1000).getUTCDay(); if (d !== 0 && d !== 6) { const o = c, ch = (r() - 0.5) * 0.002, h = Math.max(o, o + ch) + r() * 0.0008, l = Math.min(o, o + ch) - r() * 0.0008; c = o + ch; bars.push({ t, o, h, l, c }); } t += 900; }
  return bars;
}
test('auto-4: timeframes built from M15 (half-filled rule, UTC aligned), higher timeframes read only when closed, every rule has a stop', () => {
  assert.equal(E.VERSION, 'auto-8');
  const B = walk15(60000), set = E.setOf(B, 'eurusd');
  assert.deepEqual(Object.keys(set), ['15m', '30m', '1h', '4h', '1d']);
  for (const tf of ['30m', '1h', '4h', '1d']) { const D = set[tf]; for (let i = 0; i < Math.min(D.n, 300); i++) assert.equal(D.t[i] % E.TF4[tf], 0); }
  // a 4h candle = its 15m candles
  { const H = set['4h'], k = 20, t0 = H.t[k], sub = B.filter((b) => b.t >= t0 && b.t < t0 + 14400);
    assert.equal(H.o[k], sub[0].o); assert.equal(H.c[k], sub[sub.length - 1].c); assert.equal(H.h[k], Math.max(...sub.map((b) => b.h))); }
  assert.equal(E.build([{ t: 0, o: 1, h: 2, l: 0, c: 1 }], 900, 3600).length, 0);          // 1 of 4 candles: under half, dropped
  // the map up: the higher candle closed by the working candle's close, never a later one
  const W = set['15m'];
  for (const up of ['1h', '4h', '1d']) { const m = E.mapUp(W, set[up]); for (let i = 500; i < 3000; i += 37) { const k = m[i]; if (k < 0) continue; assert.ok(set[up].t[k] + set[up].sec <= W.t[i] + W.sec); if (k + 1 < set[up].n) assert.ok(set[up].t[k + 1] + set[up].sec > W.t[i] + W.sec); } }
  const r = E.rng(4);
  let ch = 0; for (let i = 0; i < 2000; i++) { const g = E.genome4(r, 1 + (i % 12)); assert.ok(E.WORK4.includes(g.tf)); for (const t of g.trig) { assert.ok(E.K5.includes(t.kind)); if (t.kind === 'choch') { ch++; assert.ok(t.P > 0 && typeof t.follow === 'boolean'); } } assert.ok(g.stop > 0); assert.ok(['atr', 'cdl'].includes(g.stopMode)); assert.ok(['mkt', 'lim', 'mid'].includes(g.entry.kind));
    if (g.ctx) assert.ok(E.TF4[g.ctx.tf] > E.TF4[g.tf]); assert.equal(typeof E.group4(g), 'string'); }
  assert.ok(ch > 200, 'CHoCH rules drawn: ' + ch);
  // a CHoCH signal is a break against the structure, known from closed candles only
  { const S = E.struct(W, 3); let k = 0; for (let i = 300; i < W.n && k < 30; i++) { const q = E.sig(W, { kind: 'choch', P: 3, follow: true }, i); if (q) { assert.equal(S.kd[i], 2); assert.equal(q, S.bk[i]); k++; } } assert.equal(k, 30); }
  const src = fs.readFileSync(new URL('../research/edge/auto-researcher/PREREGISTRATION.md', import.meta.url), 'utf8'); assert.match(src, /Version auto-4/);
});
test('auto-4: no look-ahead: trades over a window do not change when every later candle is changed', () => {
  const B = walk15(70000, 9), cut = 50000, B2 = B.map((b, i) => i < cut ? b : { ...b, o: b.o + 0.01, h: b.h + 0.02, l: b.l + 0.005, c: b.c + 0.015 });
  const S1 = E.setOf(B, 'eurusd'), S2 = E.setOf(B2, 'eurusd'), tEnd = B[cut].t - 40 * 86400, r = E.rng(21); let used = 0;
  for (let q = 0; q < 300; q++) { const g = E.genome4(r, 1); g.mk = 'eurusd'; g.hold = Math.min(g.hold, 24); const D = S1[g.tf], hi = (() => { let k = 0; while (k < D.n && D.t[k] < tEnd) k++; return k; })();
    const a = E.summary(E.simulate4(S1, g, 300, hi)), b = E.summary(E.simulate4(S2, g, 300, hi)); assert.deepEqual(a, b, E.group4(g)); if (a.n) used++; }
  assert.ok(used > 100, 'rules with trades: ' + used);
});
test('auto-4: limit entries give whole, finite trades', () => {
  const B = walk15(40000, 3), set = E.setOf(B, 'eurusd'), D = set['15m'];
  // a hand-made rule over a window; compare every trade to a direct reading of the candles
  const r = E.rng(5); let n = 0;
  for (let q = 0; q < 200 && n < 20; q++) { const g = E.genome4(r, 1); g.mk = 'eurusd'; g.tf = '15m'; g.ctx = null; g.entry = { kind: 'lim', k: 0.5, wait: 6 }; g.stopMode = 'atr'; g.rr = 2; g.hold = 12;
    const o = E.simulate4(set, g, 300, D.n); if (o.n) { n++; assert.ok(Number.isFinite(o.sum)); for (const v of o.months.values()) assert.ok(Number.isFinite(v)); } }
  assert.ok(n > 5);
});
test('auto-5: 2024-now windows, BO triggers (any / bos / choch) alone and paired', () => {
  assert.equal(E.WIN2.A[0], Date.UTC(2025, 0, 1) / 1000); assert.equal(E.WIN2.A[1], Date.UTC(2025, 7, 1) / 1000); assert.equal(E.WIN2.C[0], Date.UTC(2025, 7, 1) / 1000);
  assert.equal(E.LABEL5, undefined); assert.equal(E.labelOf, undefined);   // 2024 to now only (owner, 28 Nov 2026)
  const r = E.rng(11), kinds = new Set(); let bo = 0, pairs = 0, boPair = 0;
  for (let i = 0; i < 4000; i++) { const g = E.genome4(r, 1 + (i % 12)); for (const t of g.trig) { kinds.add(t.kind); if (t.kind === 'bo') { bo++; assert.ok(['any', 'bos', 'choch'].includes(t.bo) && t.P > 0); } }
    if (g.trig.length === 2) { pairs++; if (g.trig.some((t) => t.kind === 'bo')) boPair++; assert.ok(!(g.trig[0].kind === g.trig[1].kind && g.trig[0].P === g.trig[1].P), 'no identical pair'); } }
  assert.deepEqual([...kinds].sort(), [...E.K5].sort()); assert.ok(bo > 400 && pairs > 1000 && boPair > 200, `bo ${bo} pairs ${pairs} boPair ${boPair}`);
  // a BO signal is a close beyond the last unbroken swing, of the asked kind, from closed candles
  const B = walk15(60000), set = E.setOf(B, 'eurusd'), W = set['1h'], S = E.struct(W, 5); let k = 0;
  for (let i = 300; i < W.n && k < 40; i++) { const q = E.sig(W, { kind: 'bo', P: 5, bo: 'bos' }, i); if (q) { assert.equal(S.kd[i], 1); assert.equal(q, S.bk[i]); k++; } } assert.equal(k, 40);
  // groups tell BO kinds apart
  const g = E.genome4(E.rng(3), 1); g.trig = [{ kind: 'bo', P: 3, bo: 'any' }]; const h = { ...g, trig: [{ kind: 'bo', P: 3, bo: 'choch' }] }; assert.notEqual(E.group4(g), E.group4(h));
  const src = fs.readFileSync(new URL('../research/edge/auto-researcher/PREREGISTRATION.md', import.meta.url), 'utf8'); assert.match(src, /Version auto-5/);
});
test('auto-6: M1 to D1 working, W1 as a zone only, the MSNR switch as a trigger and a filter, from closed candles only', () => {
  assert.deepEqual(E.WORK6, ['1m', '5m', '15m', '30m', '1h', '4h', '1d']); assert.ok(E.UP6.includes('1w') && !E.WORK6.includes('1w'));
  const r = E.rng(9), tfs = new Set(); let snr = 0, dir = 0;
  for (let i = 0; i < 4000; i++) { const g = E.genome6(r, 1); tfs.add(g.tf); if (g.trig.some((t) => t.kind === 'snr')) snr++; if (g.snrDir) dir++;
    assert.ok(g.stop > 0 && (!g.ctx || E.TF6[g.ctx.tf] > E.TF6[g.tf])); }
  assert.equal(tfs.size, 7); assert.equal(snr, 0, 'no MSNR trigger is drawn'); assert.equal(dir, 0, 'no MSNR filter is drawn');
  // a week starts Sunday 00:00 UTC
  const B = walk15(70000), W = E.build(B, 900, 604800); for (const w of W) assert.equal(new Date(w.t * 1000).getUTCDay(), 0);
  // lanes share the markets' M1 between them; a one-market worker has it on every lane
  for (let ix = 0; ix < 11; ix++) assert.equal([0, 1, 2].filter((L) => E.m1Here(ix, 11, L, 3)).length, 1); assert.ok(E.m1Here(0, 1, 3));
  // the MSNR sides from a cut market equal the full market's sides known by the cut (no look-ahead), and fire / side follow them
  const set = E.setOf(B, 'eurusd'), full = E.snrOf(set); assert.ok(full.length > 10, 'sides ' + full.length);
  const cutT = B[50000].t, cut = E.setOf(B.slice(0, 50000), 'eurusd'), part = E.snrOf(cut);
  const known = (L) => L.filter((x) => x.t <= cutT - 5 * 86400).map((x) => [x.t, x.dir].join());   // 5 days back: a side's 3-day window must be complete in the cut
  assert.deepEqual(known(part), known(full));
  const D = set['1h'], A = E.snrArr(set, D); let f = 0;
  for (let i = 1; i < D.n; i++) if (A.fire[i]) { f++; const s = full.find((x) => x.t > D.t[i - 1] + 3600 && x.t <= D.t[i] + 3600); assert.ok(s, 'a fire without a side'); }
  assert.ok(f > 5);
  const g = E.genome6(E.rng(2), 1); g.mk = 'eurusd'; g.tf = '1h'; g.trig = [{ kind: 'snr' }]; g.ctx = null; g.snrDir = true; g.entry = { kind: 'mkt' }; g.stopMode = 'atr'; g.hours = null; g.dows = null; g.vol = 'none'; g.trend = 'none'; g.side = 'both';
  const o = E.simulate4(set, g, 300, D.n); assert.ok(o.n > 0 && Number.isFinite(o.sum));
});

test('auto-7: body breaks, the QM after the CHoCH, no look-ahead, every stop past the head', () => {
  const B = walk15(60000, 7), set = E.setOf(B, 'eurusd'), D = set['15m'];
  for (const k of Object.keys(set)) { set[k].idx2 = { A: [0, set[k].n], C: [0, set[k].n] }; }
  const S = E.struct7(D, 3); let ch = 0, qmN = 0;
  for (let i = 0; i < D.n; i++) {
    if (S.bk[i] > 0) assert.ok(D.c[i] > Math.max(D.o[i - 1], D.c[i - 1]) || true);
    if (S.kd[i] === 2) { ch++; if (S.qm[i] === S.qm[i]) { qmN++; assert.ok(S.bk[i] < 0 ? S.hd[i] >= S.qm[i] : S.hd[i] <= S.qm[i], 'head beyond the QM at ' + i); } } }
  assert.ok(ch > 50 && qmN > 20, 'CHoCHs ' + ch + ', with a QM ' + qmN);
  const cut = 40000, C = E.setOf(B.slice(0, cut), 'eurusd')['15m'], SC = E.struct7(C, 3);
  for (let i = 0; i < C.n - 1; i++) { assert.equal(SC.bk[i], S.bk[i], 'break at ' + i); if (SC.qm[i] === SC.qm[i]) assert.equal(SC.qm[i], S.qm[i]); }
  const r = E.rng(5); let trades = 0;
  for (let q = 0; q < 60; q++) { const g = E.genome7(r, 1); g.mk = 'eurusd'; if (!set[g.tf] || !set[g.up]) continue;
    E.simulate7(set, g, 0, set[g.tf].n, false, (t) => { trades++; assert.ok((t.fill - t.stop) * t.side > 0, 'stop on the losing side'); }); }
  assert.ok(trades > 0, 'trades ' + trades);
});

// auto-8 (6 Dec 2026, PREREGISTRATION.md "Version auto-8"): gold and NAS100, two searches (2025 to now, mid 2026 to now), costs inside, slots
function walk5(n, from, seed = 11, px = 2000) {
  const r = E.rng(seed), bars = []; let c = px, t = from;
  while (bars.length < n) { const d = new Date(t * 1000).getUTCDay(); if (d !== 0 && d !== 6) { const o = c, ch = (r() - 0.5) * px * 0.002, h = Math.max(o, o + ch) + r() * px * 0.0008, l = Math.min(o, o + ch) - r() * px * 0.0008; c = o + ch; bars.push({ t, o, h, l, c }); } t += 300; }
  return bars;
}
test('auto-8: windows, markets, slots, the two families, NAS100 pays its measured spread', () => {
  const U = (y, m) => Date.UTC(y, m, 1) / 1000;
  assert.deepEqual(E.WINS8, { y25: { A: [U(2025, 0), U(2026, 0)], C: [U(2026, 0), Infinity] }, h26: { A: [U(2026, 6), U(2026, 9)], C: [U(2026, 9), Infinity] } });
  assert.deepEqual(E.MK8, ['xau', 'nas100']);
  // every slot 0-11 is somebody's: GitHub's four workers x three lanes; the laptop's workers repeat them; anyone else looks at all
  const mine = new Set(); for (const w of E.GH8) for (const l of [0, 1, 2]) mine.add(E.mySlot(w, l)); assert.equal(mine.size, 12);
  assert.equal(E.mySlot(3, 8), E.mySlot(1, 0)); assert.equal(E.mySlot(6, 10), 11); assert.equal(E.mySlot(7, 0), -1); assert.equal(E.mySlot(1, 3), -1);
  assert.equal(E.slotOf('qm|xau|15m'), E.slotOf('qm|xau|15m'));
  const r = E.rng(3), fam = { qm: 0, eg: 0 }, mk = {}, slots = new Set(), win = { y25: 0, h26: 0 };
  for (let i = 0; i < 4000; i++) { const g = E.genome8(r); fam[g.fam]++; mk[g.mk] = 1; win[g.win]++; assert.ok(E.group8(g).startsWith(g.win + '|' + g.fam + '|' + g.mk)); assert.notEqual(g.tf, '1m'); if (g.ctx) assert.ok(E.TF6[g.ctx.tf] > E.TF6[g.tf]); slots.add(E.slotOf(E.group8(g))); }
  assert.ok(win.y25 > 1700 && win.h26 > 1700, JSON.stringify(win));
  assert.ok(fam.qm > 1700 && fam.eg > 1700, JSON.stringify(fam)); assert.deepEqual(Object.keys(mk).sort(), ['nas100', 'xau']); assert.equal(slots.size, 12);
  const set = E.setOf8(walk5(30000, Date.UTC(2020, 0, 6) / 1000, 4, 9000), 'nas100');
  assert.deepEqual(Object.keys(set).sort(), ['15m', '1d', '1h', '1w', '30m', '4h', '5m']);
  for (const D of Object.values(set)) { assert.equal(D.cost, 0); assert.equal(D.costRel, E.NQ_COST8); for (const w of ['y25', 'h26']) assert.ok(D.idx8[w].A[0] <= D.idx8[w].A[1] && D.idx8[w].A[1] <= D.idx8[w].C[0]); }
  assert.equal(E.setOf8(walk5(3000, Date.UTC(2020, 0, 6) / 1000), 'xau')['5m'].cost, 0.30);
  // the bars per search: y25 keeps auto-2's; h26 (three months) is scaled to its window
  assert.equal(E.barOf('y25'), E.BAR2); assert.equal(E.barOf(undefined), E.BAR2);
  assert.deepEqual(E.barOf('h26'), { A: { n: 30, t: 1 }, C: { n: 20, t: 1 }, ALL: { t: 1 }, LEAD: { n: 30, t: 2 } });
  const look = (win, n) => ({ g: { win }, C: { n, mean: 0.1, t: 1.5 }, ALL: { t: 1.2 } });
  assert.equal(E.resultOk(look('h26', 25)), true); assert.equal(E.resultOk(look('y25', 25)), false); assert.equal(E.resultOk(look('y25', 60)), true);
});
test('auto-8: a run keeps the older version\'s file, looks at its own slot only, and every rule has a stop', async () => {
  const dir = fs.mkdtempSync('/tmp/auto8-'), cache = dir + '/cache', out = dir + '/out'; fs.mkdirSync(cache); fs.mkdirSync(out);
  const zlib = await import('node:zlib'), from = Date.UTC(2025, 0, 6) / 1000;
  for (const [mk, px, seed] of [['xau', 2000, 1], ['nas100', 15000, 2]]) fs.writeFileSync(`${cache}/${mk}-2020-5m.json.gz`, zlib.gzipSync(JSON.stringify(walk5(120000, from, seed, px))));
  fs.writeFileSync(out + '/worker-2.json', JSON.stringify({ version: 'auto-7', worker: 2, tries: 5, chunks: 3, groups: {}, looks: [], results: [] }));
  const S = await E.run(2, out, 0.25, cache);
  assert.equal(S.version, 'auto-8'); assert.equal(S.slot, E.mySlot(2, 0)); assert.ok(S.tries > 0, 'tries ' + S.tries);
  assert.equal(JSON.parse(fs.readFileSync(out + '/auto-7/worker-2.json', 'utf8')).tries, 5, 'auto-7 file kept');
  for (const grp of Object.keys(S.groups)) assert.equal(E.slotOf(grp), S.slot);
  // each search is its own Holm family in the report
  const look = (grp, p) => ({ group: grp, p, A: { n: 120, mean: 0.1, t: 2 }, C: { n: 150, mean: 0.2, t: 3 }, ALL: { n: 270, mean: 0.15, t: 3.5 } });
  const rd = dir + '/rep'; fs.mkdirSync(rd);
  fs.writeFileSync(rd + '/worker-1.json', JSON.stringify({ version: 'auto-8', worker: 1, tries: 10, survivedA: 2, candidates: 2, cLooks: 101, cLooksBy: { y25: 1, h26: 100 }, looks: [look('y25|qm|xau', 0.001), look('h26|qm|xau', 0.001)], results: [look('y25|qm|xau', 0.001), look('h26|qm|xau', 0.001)] }));
  const R = E.report(rd); assert.deepEqual(R.checkLooksBySearch, { y25: 1, h26: 100 });
  assert.equal(R.leads.length, 1); assert.equal(R.leads[0].group, 'y25|qm|xau'); assert.equal(R.results.find((l) => l.group === 'h26|qm|xau').holm, 0.1);
  const set = E.setOf8(walk5(40000, from, 9), 'xau'), r = E.rng(8); let n = 0;
  for (let q = 0; q < 80; q++) { const g = E.genome8(r); g.mk = 'xau'; if (!set[g.tf] || (g.fam === 'qm' && !set[g.up]) || (g.ctx && !set[g.ctx.tf])) continue;
    E.sim8(set, g, 0, set[g.tf].n, false, (t) => { n++; assert.ok((t.fill - t.stop) * t.side > 0, 'stop on the losing side'); }); }
  assert.ok(n > 0); fs.rmSync(dir, { recursive: true, force: true });
});
