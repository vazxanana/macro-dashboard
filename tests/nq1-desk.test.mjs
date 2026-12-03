// tests/nq1-desk.test.mjs - the NQ1 desk (council/edge-desks-2.mjs nq1Trades): the auto-researcher's seven NAS100 leads as one desk,
// read with the engine's own signals; every record has its stop on the losing side, one position at a time per reading, no look-ahead, the wiring.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as D2 from '../council/edge-desks-2.mjs';
import { clean } from '../council/mosha-desk.mjs';
import * as K from '../research/edge/_lib/edgekit.mjs';
import { toArrays, prep, atr, sma } from '../research/edge/auto-researcher/engine.mjs';

const T0 = Date.UTC(2025, 2, 3) / 1000;
function market(seed = 11, days = 150, p0 = 15000) {
  let a = seed >>> 0; const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = []; let p = p0, drift = 0.4;
  for (let t = T0; t < T0 + days * 86400; t += 300) { const wd = new Date(t * 1000).getUTCDay(); if (wd === 0 || wd === 6) continue;
    if (rnd() < 0.004) drift = (rnd() - 0.35) * 3;
    const o = p, c = o + drift + (rnd() - 0.5) * 14, h = Math.max(o, c) + rnd() * 5, l = Math.min(o, c) - rnd() * 5;
    out.push({ time: t, open: +o.toFixed(1), high: +h.toFixed(1), low: +l.toFixed(1), close: +c.toFixed(1) }); p = c; }
  return out;
}
const M = market(), B = { '5m': M }, FROM = T0 + 14 * 86400, ALL = D2.nq1Trades(B, { from: FROM, market: 'nas100' });
const of = (id) => ALL.filter((r) => r.kind === 'nq1-' + id);
const H = K.resample(D2.toK(M), 3600).filter((b) => b.n >= 10), D = prep(toArrays(H.map((b) => ({ t: b.t, o: b.o, h: b.h, l: b.l, c: b.c }))), 'nas100');

test('the desk is registered and holds the frozen leads of the research', () => {
  assert.deepEqual(D2.DESKS2.nq1.markets, ['nas100']); assert.equal(D2.nq1Trades(B, { from: FROM, market: 'xau' }).length, 0);
  assert.deepEqual(D2.NQ1_LEADS.map((l) => l.id), ['l1', 'l2', 'l4', 'l5', 'l6']);   // l3 and l7 taken off (owner, 25 Nov 2026)
  for (const l of D2.NQ1_LEADS) { assert.ok(l.g.stop > 0 && l.g.hold > 0 && l.g.trig.length >= 1); assert.ok(['long', 'both'].includes(l.g.side)); }
});

test('every record: a stop on the losing side, an id once, stored by clean(), kinds of this desk only', () => {
  assert.ok(ALL.length > 10, 'the seeded market must give trades: ' + ALL.length); const ids = new Set();
  for (const r of ALL) { assert.match(r.kind, /^nq1-(l[12456]|t1)$/); assert.equal(r.market, 'nas100'); assert.ok(!ids.has(r.id), 'id twice ' + r.id); ids.add(r.id);
    assert.ok(r.side > 0 ? r.stop < r.entry : r.stop > r.entry, r.id + ': stop on the wrong side'); assert.ok(r.t >= FROM);
    if (r.R != null) assert.ok(Number.isFinite(r.R) && r.endT >= r.t, r.id); const c = clean(r); assert.ok(c, 'clean() refused ' + r.id); assert.equal(c.kind, r.kind); }
});

test('a lead reading is the engine\'s signals: filters, entry hour, stop in ATR, target in R, one position at a time', () => {
  const A = atr(D), MA = sma(D.c, 200); let seen = 0;
  for (const L of D2.NQ1_LEADS) { const g = L.g, rows = of(L.id).sort((a, b) => a.t - b.t); seen += rows.length;
    for (const r of rows) { const hr = new Date(r.t * 1000).getUTCHours(), dow = new Date(r.t * 1000).getUTCDay(), j = D.t.indexOf(Math.floor(r.t / 3600) * 3600), i = j - 1;
      assert.ok(j > 210, 'bar'); if (g.hours) { const [x, y] = g.hours; assert.ok(x <= y ? hr >= x && hr < y : hr >= x || hr < y, L.id + ' hour ' + hr); } if (g.dows) assert.ok(g.dows.includes(dow), L.id + ' dow');
      if (g.side === 'long') assert.equal(r.side, 1); if (g.trend === 'with') assert.ok(r.side > 0 ? D.c[i] > MA[i] : D.c[i] < MA[i], L.id + ' trend');
      assert.ok(Math.abs(Math.abs(r.entry - r.stop) - g.stop * A[i]) < 1e-6, L.id + ' stop'); if (g.rr > 0) assert.ok(Math.abs(Math.abs(r.target - r.entry) - g.rr * g.stop * A[i]) < 1e-6, L.id + ' target');
      assert.ok(Math.abs(r.entry - D.o[j]) < 1e-9, L.id + ' entry is the next open'); }
    for (let k = 1; k < rows.length; k++) assert.ok(rows[k - 1].status === 'open' ? false : rows[k].t >= Math.floor(rows[k - 1].endT / 3600) * 3600 + 3600, L.id + ' overlap'); }
  assert.ok(seen > 5, 'leads gave ' + seen);
});

test('no look-ahead: candles cut at a date give the same trades up to two days before it', () => {
  for (const cut of [T0 + 70 * 86400, T0 + 110 * 86400]) {
    const Bc = { '5m': M.filter((b) => b.time + 300 <= cut) }, key = (r) => [r.id, r.entry, r.stop, r.target].join('|');
    const a = new Set(ALL.filter((r) => r.t <= cut - 2 * 86400).map(key)), c = new Set(D2.nq1Trades(Bc, { from: FROM, market: 'nas100' }).filter((r) => r.t <= cut - 2 * 86400).map(key));
    assert.deepEqual([...c].sort(), [...a].sort(), 'differs at the cut ' + cut); }
});

test('wiring: the page, the Equinox tab, the loop, the data check and the record kinds', () => {
  const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  assert.match(rd('equinox.html'), /id="v-nq1"/); assert.match(rd('equinox.html'), /"k": "nq1", "name": "NQ1"/);
  assert.match(rd('assets/desk-trades.js'), /nq1: \{ file: 'nq1\/desk\.json'/); assert.match(rd('assets/desk-live.js'), /nq1: \{ passing: true, file: 'nq1\/desk\.json'/);
  assert.match(rd('.github/workflows/council.yml'), /--only [a-z,]*nq1/); assert.match(rd('council/datahealth.mjs'), /nq1\/desk\.json/);
  assert.ok(clean({ id: 'x', kind: 'nq1-l3', side: 1, entry: 100, stop: 99, t: 1 })); assert.equal(clean({ id: 'x', kind: 'nq1-l3', side: 1, entry: 100, stop: 101, t: 1 }), null);
});

test('the Nasdaq breakout of the day is an NQ1 reading; ZERO is turnaround Tuesday alone, each with a stop below the entry, stored by clean()', () => {
  const Z = D2.zeroTrades(B, { from: FROM, market: 'nas100' }); assert.deepEqual(Object.keys(D2.DESKS2).includes('zero'), true); assert.equal(D2.zeroTrades(B, { from: FROM, market: 'xau' }).length, 0);
  const ids = new Set();
  for (const r of Z) { assert.equal(r.kind, 'zero-tue'); assert.ok(!ids.has(r.id)); ids.add(r.id); assert.ok(r.side > 0 ? r.stop < r.entry : r.stop > r.entry, r.id); assert.equal(r.target, null); assert.ok(clean(r), 'clean() refused ' + r.id); }
  const T1 = ALL.filter((r) => r.kind === 'nq1-t1'); assert.ok(T1.length > 5, 'the seeded market must give breakout days'); for (const r of T1) { assert.equal(r.target, null); assert.ok(r.stop < r.entry || r.stop > r.entry); assert.ok(clean(r)); assert.match(r.id, /^nas100:nq1-[bs]\d+$/); }
  const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  assert.match(rd('equinox.html'), /id="v-zero"/); assert.match(rd('equinox.html'), /"k": "zero", "name": "ZERO"/); assert.match(rd('assets/desk-trades.js'), /zero: \{ file: 'zero\/desk\.json'/);
  assert.match(rd('.github/workflows/council.yml'), /--only [a-z0-9,]*zero/); assert.match(rd('council/datahealth.mjs'), /zero\/desk\.json/);
});

test('NQ2 is l1 and l5 alone, the same trades the NQ1 desk reads for them, under its own kinds; wired like the other desks', () => {
  const N = D2.nq2Trades(B, { from: FROM, market: 'nas100' }); assert.deepEqual(D2.NQ2_IDS, ['l1', 'l5']); assert.equal(D2.nq2Trades(B, { from: FROM, market: 'usdjpy' }).length, 0);
  { const G = D2.nq2Trades(B, { from: FROM, market: 'xau' }).filter((r) => r.kind === 'nq2-t1'), V = D2.goldTrades(B, { from: FROM, market: 'xau' }), k2 = (r) => [r.t, r.side, r.entry, r.stop, r.status, r.R].join('|');   // the gold breakout: the Gold breakout desk's own trades
    assert.ok(G.length > 0); assert.deepEqual(G.map(k2), V.map(k2)); for (const r of G) { assert.equal(r.kind, 'nq2-t1'); assert.ok(clean(r), r.id); } assert.deepEqual(D2.DESKS2.nq2.markets, ['nas100', 'xau']); }
  const key = (r) => [r.kind.split('-')[1], r.t, r.entry, r.stop, r.target, r.status, r.R].join('|');
  assert.deepEqual(N.map(key).sort(), ALL.filter((r) => /^nq1-l[15]$/.test(r.kind)).map(key).sort()); assert.ok(N.length > 0, 'the seeded market gives l1 / l5 trades');
  for (const r of N) { assert.match(r.kind, /^nq2-l[15]$/); assert.equal(r.side, 1); assert.ok(r.stop < r.entry && r.target > r.entry, r.id); assert.ok(clean(r), 'clean() refused ' + r.id); assert.equal(clean(r).kind, r.kind); }
  const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  assert.match(rd('equinox.html'), /id="v-nq2"/); assert.match(rd('equinox.html'), /"k": "nq2", "name": "NQ2"/); assert.match(rd('assets/desk-trades.js'), /nq2: \{ file: 'nq2\/desk\.json'/); assert.match(rd('assets/desk-live.js'), /nq2: \{ passing: true, file: 'nq2\/desk\.json'/);
  assert.match(rd('.github/workflows/council.yml'), /--only [a-z0-9,]*nq2/); assert.match(rd('council/datahealth.mjs'), /nq2\/desk\.json/);
});

test('NQ2: the gold 8-swing break is the gold-bo8-exec genome, gold only, a stop on the losing side', async () => {
  const E2 = await import('../council/edge-desks-2.mjs'), S = await import('../research/edge/gold-bo8-exec/orders.mjs');
  const { mk, ...g } = S.G; assert.equal(mk, 'xau'); assert.deepEqual(E2.NQ2_GOLD.g, g); assert.equal(E2.NQ2_GOLD.costSkip, 0.5);
  assert.match(fs.readFileSync('council/edge-desks-2.mjs', 'utf8'), /if \(market === 'xau'\) \{[^\n]*\n[^\n]*leadTrades\(NQ2_GOLD, ctx, from, 'nq2'\)/);
  const G = E2.nq2Trades(B, { from: FROM, market: 'xau' }).filter((r) => r.kind === 'nq2-bo8'); assert.ok(G.length > 0, 'the seeded market gives 8-swing trades');
  let last = -Infinity; for (const r of G.sort((a, b) => a.t - b.t)) { assert.equal(r.side, 1); assert.ok(r.stop < r.entry && r.target > r.entry, r.id); assert.ok(Math.abs((r.target - r.entry) / (r.entry - r.stop) - 6) < 1e-6); assert.ok(clean(r), r.id); assert.ok(r.t >= last); last = r.endT || r.t; }
});

test('Obsidian is f1 and f2 of nas100-eg15-exec: the same genomes and the same entries as the study, a stop on every trade, wired like the other desks', async () => {
  const S = await import('../research/edge/nas100-eg15-exec/orders.mjs');
  assert.deepEqual(D2.OBS_RULES.map((r) => r.id), ['f1', 'f2']);
  for (const R of D2.OBS_RULES) { const g = S.RULES.find((x) => x.id === R.id).g;
    assert.deepEqual([R.g.trig, R.g.hours, R.g.trend, R.g.rr, R.g.hold], [g.trig, g.hours, g.trend, g.rr, g.hold]); assert.equal(g.stopMode, 'cdl'); assert.equal(g.entry.kind, 'mkt'); }
  const O = D2.obsidianTrades(B, { from: T0, market: 'nas100' }); assert.equal(D2.obsidianTrades(B, { from: T0, market: 'eurusd' }).length, 0);
  for (const r of D2.obsidianTrades(B, { from: T0, market: 'xau' })) { assert.match(r.kind, /^obsidian-g[123]$/); assert.ok(r.side * (r.target - r.entry) > 0); if (r.kind !== 'obsidian-g2') assert.ok(Math.abs(Math.abs(r.target - r.entry) / Math.abs(r.entry - r.stop) - 2) < 1e-6, 'gold M30 rules target 2R (owner, 2 Dec 2026)'); assert.ok(r.side * (r.entry - r.stop) > 0, r.id); assert.ok(clean(r)); continue; assert.ok(r.side * (r.entry - r.stop) > 0 && r.side * (r.target - r.entry) > 0, r.id); assert.ok(clean(r), 'clean() refused ' + r.id); }
  const Q = K.resample(D2.toK(M), 900).filter((b) => b.n >= 2), DQ = prep(toArrays(Q.map((b) => ({ t: b.t, o: b.o, h: b.h, l: b.l, c: b.c }))), 'nas100');
  for (const R of S.RULES) { const st = S.orders({ '15m': DQ }, R.g, 0, DQ.n), mine = O.filter((r) => r.kind === 'obsidian-' + R.id);
    assert.ok(mine.length > 10, R.id + ': trades on the seeded market');
    const want = new Map(st.map((x) => [x.ts + '|' + x.side, x])); for (const r of mine) { const x = want.get(r.t + '|' + r.side); assert.ok(x, 'not a study entry: ' + r.id); assert.ok(Math.abs(r.stop - (x.fillM - x.side * x.D)) < 1e-6, r.id); }
    for (const r of mine) { assert.ok(r.side * (r.entry - r.stop) > 0 && r.side * (r.target - r.entry) > 0, r.id); assert.ok(Math.abs((r.target - r.entry) / (r.entry - r.stop) - R.g.rr) < 1e-6); assert.ok(clean(r), 'clean() refused ' + r.id); assert.equal(clean(r).kind, r.kind); } }
  const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  assert.match(rd('equinox.html'), /id="v-obsidian"/); assert.match(rd('equinox.html'), /"k": "obsidian", "name": "Obsidian"/); assert.match(rd('assets/desk-trades.js'), /obsidian: \{ file: 'obsidian\/desk\.json'/); assert.match(rd('assets/desk-live.js'), /obsidian: \{ passing: true, file: 'obsidian\/desk\.json'/);
  assert.match(rd('.github/workflows/council.yml'), /--only [a-z0-9,]*obsidian/); assert.match(rd('council/datahealth.mjs'), /obsidian\/desk\.json/);
});

test('Obsidian on gold is g1 and g2 of gold-auto6-exec: the same genomes, a stop on every trade', async () => {
  const S = await import('../research/edge/gold-auto6-exec/orders.mjs');
  assert.deepEqual(D2.OBS_GOLD.map((r) => r.id), ['g1', 'g2', 'g3']);
  const E = await import('../research/edge/gold-eg-limit-exec/orders.mjs'), g3 = D2.OBS_GOLD[2].g;
  assert.deepEqual([g3.trig, g3.dows, g3.vol, g3.volP, g3.stop, g3.rr, g3.hold, g3.entry], [E.RULE.g.trig, E.RULE.g.dows, E.RULE.g.vol, E.RULE.g.volP, E.RULE.g.stop, E.RULE.g.rr, E.RULE.g.hold, E.RULE.g.entry]);
  for (const R of D2.OBS_GOLD.slice(0, 2)) { const g = S.RULES.find((x) => x.id === R.id).g;
    assert.deepEqual([R.g.trig, R.g.hours, R.g.vol, R.g.volP, R.g.stop, R.g.rr, R.g.hold], [g.trig, g.hours, g.vol, g.volP, g.stop, g.rr, g.hold]); assert.equal(g.stopMode, 'atr'); assert.equal(g.entry.kind, 'mkt'); assert.equal(R.sec, g.tf === '5m' ? 300 : 1800); }
  assert.ok(['nas100', 'xau'].every((m) => D2.DESKS2.obsidian.markets.includes(m)));
});

test('Obsidian adds the auto-6 rules that passed at the broker (j1 j2 c1 c2 q1 q2 q3 n2): the studies\' own genomes and entries, a stop on every trade', async () => {
  const mk = (seed, days, p0, k, step) => { let a = seed >>> 0; const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const out = []; let p = p0, drift = 0.03 * k;
    for (let t = T0; t < T0 + days * 86400; t += step) { const wd = new Date(t * 1000).getUTCDay(); if (wd === 0 || wd === 6) continue;
      if (rnd() < 0.004) drift = (rnd() - 0.4) * 0.2 * k;
      const o = p, c = o + drift + (rnd() - 0.5) * k, h = Math.max(o, c) + rnd() * 0.4 * k, l = Math.min(o, c) - rnd() * 0.4 * k;
      out.push({ time: t, open: o, high: h, low: l, close: c }); p = c; }
    return out; };
  const ids = D2.OBS_AUTO.map((r) => r.id); assert.deepEqual(ids, ['j1', 'j2', 'c1', 'c2', 'q1', 'q2', 'q3', 'n2']);
  assert.deepEqual(D2.OBS_RR, { j2: 1, g1: 2, g3: 2 }); assert.equal(D2.OBS_AUTO.find((r) => r.id === 'j2').g.rr, 1); assert.match(D2.OBS_AUTO.find((r) => r.id === 'j2').name, /, 1R,/); assert.equal(D2.OBS_AUTO.find((r) => r.id === 'j1').g.rr, 0.5);   // owner, 1 Dec 2026: j2's target 1R (the study's 0.5R)
  assert.deepEqual(D2.DESKS2.obsidian.markets, ['nas100', 'xau', 'usdcad']);   // USD/JPY left the desk (owner, 3 Dec 2026) assert.deepEqual(D2.DESKS2.obsidian.tfsBy.nas100, ['5m', '1m']);
  const studies = { usdjpy: ['../research/edge/usdjpy-auto6-exec/orders.mjs', 150, 0.05], usdcad: ['../research/edge/usdcad-auto6-exec/orders.mjs', 1.38, 0.0004], nas100: ['../research/edge/nas100-auto6-exec/orders.mjs', 20000, 12] };
  const SEC = { '5m': 300, '15m': 900, '30m': 1800, '1h': 3600 };
  for (const [market, [file, p0, k]] of Object.entries(studies)) {
    const S = await import(file), Mk = mk(market.length * 7, 160, p0, k, 300), Bk = { '5m': Mk }, O = D2.obsidianTrades(Bk, { from: T0, market });
    for (const R0 of S.RULES) { const rr = D2.OBS_RR[R0.id], R = rr ? { ...R0, g: { ...R0.g, rr } } : R0, mine = O.filter((r) => r.kind === 'obsidian-' + R.id), sec = SEC[R.g.tf];
      const Q = sec === 300 ? D2.toK(Mk) : K.resample(D2.toK(Mk), sec).filter((b) => b.n >= sec / 600), DQ = prep(toArrays(Q.map((b) => ({ t: b.t, o: b.o, h: b.h, l: b.l, c: b.c }))), market);
      DQ.cost = market === 'nas100' ? 0 : K.COSTS[market]; DQ.costRel = 0;
      const st = S.orders({ [R.g.tf]: DQ }, R.g, 0, DQ.n), want = new Map(st.map((x) => [x.ts + '|' + x.side, x]));
      assert.ok(mine.length >= 3, `${R.id}: ${mine.length} trades on the seeded market`);
      for (const r of mine) { const x = want.get(r.t + '|' + r.side); assert.ok(x, 'not a study entry: ' + r.id); assert.ok(Math.abs(r.stop - (x.fillM - x.side * x.D)) < 1e-6 * p0, r.id);
        assert.ok(r.side * (r.entry - r.stop) > 0, r.id); if (R.g.rr > 0) assert.ok(Math.abs((r.target - r.entry) / (r.entry - r.stop) - R.g.rr) < 1e-6); else assert.equal(r.target, null);
        assert.ok(clean(r), 'clean() refused ' + r.id); assert.equal(clean(r).kind, r.kind); } } }
  const M1 = mk(5, 30, 20000, 3, 60).map((b) => b), O1 = D2.obsidianTrades({ '5m': D2.toK ? mk(5, 30, 20000, 6, 300) : [], '1m': M1 }, { from: T0, market: 'nas100' }).filter((r) => r.kind === 'obsidian-n2');
  for (const r of O1) { assert.ok(r.side * (r.entry - r.stop) > 0 && r.side * (r.target - r.entry) > 0, r.id); assert.ok(clean(r)); }
});

test('Obsidian reads the fill on the forming 5-minute candle: every such record equals the one read once that candle has closed (29 Nov 2026, live speed)', () => {
  const mk = (seed, days, p0, k) => { let a = seed >>> 0; const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const out = []; let p = p0, drift = 0.03 * k;
    for (let t = T0; t < T0 + days * 86400; t += 300) { const wd = new Date(t * 1000).getUTCDay(); if (wd === 0 || wd === 6) continue;
      if (rnd() < 0.004) drift = (rnd() - 0.4) * 0.2 * k;
      const o = p, c = o + drift + (rnd() - 0.5) * k, h = Math.max(o, c) + rnd() * 0.4 * k, l = Math.min(o, c) - rnd() * 0.4 * k;
      out.push({ time: t, open: o, high: h, low: l, close: c }); p = c; }
    return out; };
  const key = (r) => [r.id, r.kind, r.side, r.t, r.entry, r.stop, r.target].join('|');
  let matched = 0; const kinds = new Set();
  for (const [market, p0, k] of [['nas100', 20000, 12], ['xau', 3000, 2], ['usdjpy', 150, 0.05], ['usdcad', 1.38, 0.0004]]) {
    const Mk = mk(market.length * 13, 90, p0, k), full = D2.obsidianTrades({ '5m': Mk }, { from: T0, market });
    // the last three fills of EVERY rule (until 3 Dec 2026 the last 40 of the list, which were all one rule's)
    const byKind = new Map(); for (const r of full) { if (!byKind.has(r.kind)) byKind.set(r.kind, []); byKind.get(r.kind).push(r.t); }
    const fills = [...new Set([...byKind.values()].flatMap((a) => a.sort((x, y) => x - y).slice(-3)))];
    for (const t of fills) { const c = Mk.findIndex((b) => b.time === t); if (c < 3000) continue;
      const L = { ...Mk[c], high: Mk[c].open, low: Mk[c].open, close: Mk[c].open };
      const live = D2.obsidianTrades({ '5m': Mk.slice(0, c), live5: L }, { from: T0, market }).filter((r) => r.t === t);
      const closed = new Set(D2.obsidianTrades({ '5m': Mk.slice(0, c + 1) }, { from: T0, market }).filter((r) => r.t === t).map(key));
      const none = D2.obsidianTrades({ '5m': Mk.slice(0, c) }, { from: T0, market }).filter((r) => r.t === t);
      assert.equal(none.length, 0, 'no fill on a candle that is not read');
      for (const r of live) { assert.ok(closed.has(key(r)), `${market}: the forming-candle record ${r.id} differs once the candle closed`); assert.ok(r.side * (r.entry - r.stop) > 0); matched++; kinds.add(r.kind); } } }
  assert.ok(matched >= 20, `${matched} forming-candle records compared`);
  // 3 Dec 2026: the M5 leads (L8, L9 live) read their fill on the forming candle too
  for (const k of ['obsidian-l8', 'obsidian-l9', 'obsidian-f1', 'obsidian-g1', 'obsidian-g2', 'obsidian-c1']) assert.ok(kinds.has(k), k + ' was read on its forming candle: ' + [...kinds].join(' '));
});

test('Obsidian n2 reads its fill on the forming 1-minute candle: every such record equals the one read once that candle has closed (30 Nov 2026, the first live trade read a minute late)', () => {
  let a = 20261130 >>> 0; const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const M1 = []; let p = 20000, drift = 0.1;
  for (let t = T0; t < T0 + 40 * 86400; t += 60) { const wd = new Date(t * 1000).getUTCDay(); if (wd === 0 || wd === 6) continue;
    if (rnd() < 0.002) drift = (rnd() - 0.45) * 1.2;
    const o = p, c = o + drift + (rnd() - 0.5) * 6, h = Math.max(o, c) + rnd() * 2, l = Math.min(o, c) - rnd() * 2;
    M1.push({ time: t, open: o, high: h, low: l, close: c }); p = c; }
  const M5 = []; for (const b of M1) { const q = Math.floor(b.time / 300) * 300, last = M5[M5.length - 1];
    if (last && last.time === q) { last.high = Math.max(last.high, b.high); last.low = Math.min(last.low, b.low); last.close = b.close; } else M5.push({ time: q, open: b.open, high: b.high, low: b.low, close: b.close }); }
  const n2 = (B) => D2.obsidianTrades(B, { from: T0, market: 'nas100' }).filter((r) => r.kind === 'obsidian-n2');
  const key = (r) => [r.id, r.side, r.t, r.entry, r.stop, r.target].join('|');
  const full = n2({ '5m': M5, '1m': M1 }), fills = [...new Set(full.map((r) => r.t))].slice(-25);
  let matched = 0;
  for (const t of fills) { const c = M1.findIndex((b) => b.time === t); if (c < 3000) continue;
    const L = { ...M1[c], high: M1[c].open, low: M1[c].open, close: M1[c].open };
    const live = n2({ '5m': M5, '1m': M1.slice(0, c), live1: L }).filter((r) => r.t === t);
    const closed = new Set(n2({ '5m': M5, '1m': M1.slice(0, c + 1) }).filter((r) => r.t === t).map(key));
    assert.equal(n2({ '5m': M5, '1m': M1.slice(0, c) }).filter((r) => r.t === t).length, 0, 'no fill on a candle that is not read');
    for (const r of live) { assert.ok(closed.has(key(r)), `the forming-candle record ${r.id} differs once the candle closed`); assert.ok(r.side * (r.entry - r.stop) > 0); matched++; } }
  assert.ok(matched >= 5, `${matched} forming-candle n2 records compared`);
});

test('the Obsidian watcher: a background loop under one lock, every minute and at most 10 s apart; the heavy line no longer reads Obsidian (30 Nov 2026)', () => {
  const yml = fs.readFileSync(new URL('../.github/workflows/council.yml', import.meta.url), 'utf8');
  assert.match(yml, /obs\(\) \{ flock -n \/tmp\/council-obsidian\.lock sh -c 'timeout 45 node council\/edge-desks\.mjs data --only obsidian --live[^']*council\/live-obsidian\.mjs data/);
  assert.match(yml, /\( while true; do obs; w=\$\(\( 60 - \( \$\(date \+%s\) - 2 \) % 60 \)\); \[ "\$w" -gt 10 \] && w=10; sleep "\$w"; done \) &/);
  assert.match(yml, /trap 'kill \$WATCH \$OBSW 2>\/dev\/null' EXIT/);
  assert.doesNotMatch(yml, /nq2,obsidian,lyriac/);
  assert.equal((yml.match(/node council\/live-obsidian\.mjs/g) || []).length, 2, 'live-obsidian runs only through obs(): the owner\'s account and the member\'s (item 65)');
  assert.match(yml, /obs\(\) \{[^\n]*live-obsidian\.mjs data members/);
});

test('Obsidian: the Nasdaq leads L8 and L6 (the study\'s own frozen genomes)', async () => {
  const E = await import('../council/edge-desks-2.mjs'), S = await import('../research/edge/nas100-leads-exec/orders.mjs');
  assert.deepEqual(E.OBS_LEADS.map((L) => L.id).sort(), ['L10', 'L11', 'L12', 'L13', 'L6', 'L8', 'L9']);
  // L12 / L13 = A77 / A68 of the 2021-24 holdout (3 Dec 2026), frozen
  const H = JSON.parse(fs.readFileSync(new URL('../research/edge/auto6-leads-holdout/leads.json', import.meta.url), 'utf8')), hl = Array.isArray(H) ? H : H.leads || H.rules;
  for (const [id, a] of [['L12', 'A77'], ['L13', 'A68']]) { const L = E.OBS_NEW.find((x) => x.id === id), A = hl.find((x) => x.id === a); assert.deepEqual(L.g, A.g); assert.equal(L.group, A.group); }
  const S30 = await import('../research/edge/nas100-ef30-exec/orders.mjs');
  for (const L of E.OBS_LEADS.filter((x) => !E.OBS_NEW.includes(x))) assert.deepEqual(L.g, (S.RULES.find((x) => x.id === L.id) || S30.RULES.find((x) => x.id === L.id)).g);
});
