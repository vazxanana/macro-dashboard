// systems-book-sizing: how to size the six gold and Nasdaq systems as one book (PREREGISTRATION.md, committed alone first).
//   node --max-old-space-size=6000 book.mjs <edge-data dir> <extra gold file>      -> result.json
//   (BOOK_CACHE=<file> reuses / writes the trade lists; the run sets TMPDIR to a scratch folder for the Nasdaq module copy)
// Trade lists come from the two drawdown studies' own code (lists.mjs). This file only sets a weight on each trade.
import fs from 'node:fs'; import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const SYS = ['OBS', 'DOM', 'VB', 'BOS', 'NQ2', 'ONQ'];
export const GRID = { S4: [2, 4, 8], S5: [2, 4, 6], S6: [20, 40, 80] };
export const weekOf = (t) => Math.floor((t / 86400 + 3) / 7);   // weeks start Monday 00:00 UTC
const WIN = 26, MINW = 8;

class Heap { constructor() { this.a = []; } push(x) { const a = this.a; a.push(x); let i = a.length - 1; while (i) { const p = (i - 1) >> 1; if (a[p].exitT <= a[i].exitT) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  peek() { return this.a[0]; } pop() { const a = this.a, top = a[0], last = a.pop(); if (a.length) { a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && a[l].exitT < a[m].exitT) m = l; if (r < a.length && a[r].exitT < a[m].exitT) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } } return top; } get size() { return this.a.length; } }
const sdOf = (v) => { const n = v.length; if (n < 2) return 0; const m = v.reduce((a, b) => a + b, 0) / n; return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1)); };

// ─── the weights. T: every trade of the book sorted by fill (ts), each { sys, mk, ts, exitT, side, net }.
// scheme: { id, x }. Returns w[] (same order). Only closed trades (exitT <= ts), open trades and finished weeks are read at a fill.
export function weights(T, scheme, opt = {}) {
  const id = scheme.id, x = scheme.x, w = new Array(T.length).fill(1); if (id === 'S0') return w;
  const sysWeek = Object.fromEntries(SYS.map((s) => [s, new Map()])), firstExitW = {}, fillWeek = Object.fromEntries(SYS.map((s) => [s, new Map()])), firstFillW = {};
  const closedNet = Object.fromEntries(SYS.map((s) => [s, []])), bookWeek = new Map(); let firstBookW = null, eq = 0, peak = 0, halving = false;
  const open = new Heap(); let openW = 0; const openSide = new Map();   // key sys|mk|side -> count
  const cache = new Map();
  const base = (W) => {   // S1 / S2 raw -> normalised weights a system for fill week W
    if (cache.has(W)) return cache.get(W); const raw = {};
    for (const s of SYS) { if (id === 'S1') { const f0 = firstFillW[s]; if (f0 == null || W - f0 < MINW) continue; let c = 0, k = 0; for (let q = Math.max(W - WIN, f0); q < W; q++) { c += fillWeek[s].get(q) || 0; k++; } if (c > 0) raw[s] = k / c; }
      else { const f0 = firstExitW[s]; if (f0 == null || W - f0 < MINW) continue; const v = []; for (let q = Math.max(W - WIN, f0); q < W; q++) v.push(sysWeek[s].get(q) || 0); const sd = sdOf(v); if (sd > 0) raw[s] = 1 / sd; } }
    const ks = Object.keys(raw), mu = ks.reduce((a, s) => a + raw[s], 0) / (ks.length || 1), out = {}; for (const s of SYS) out[s] = raw[s] != null ? raw[s] / mu : 1;
    cache.set(W, out); return out; };
  const close = (c) => { const r = c.net; sysWeek[c.sys].set(weekOf(c.exitT), (sysWeek[c.sys].get(weekOf(c.exitT)) || 0) + r); if (firstExitW[c.sys] == null) firstExitW[c.sys] = weekOf(c.exitT);
    closedNet[c.sys].push(r); const bw = c.w * r; eq += bw; bookWeek.set(weekOf(c.exitT), (bookWeek.get(weekOf(c.exitT)) || 0) + bw); if (firstBookW == null) firstBookW = weekOf(c.exitT);
    if (eq >= peak) { peak = eq; halving = false; } openW -= c.w; if (c.w > 0) { const k = c.sys + '|' + c.mk + '|' + c.side; openSide.set(k, openSide.get(k) - 1); } };
  for (let i = 0; i < T.length; i++) { const t = T[i], W = weekOf(t.ts);
    while (open.size && open.peek().exitT <= t.ts) close(open.pop());
    // fills are known at once
    fillWeek[t.sys].set(W, (fillWeek[t.sys].get(W) || 0) + 1); if (firstFillW[t.sys] == null) firstFillW[t.sys] = W;
    let v;
    if (id === 'S3') v = opt.fixed[t.sys];
    else v = base(W)[t.sys];   // S1, S2 and the S2-based overlays
    if (id === 'S4') v = Math.max(0, Math.min(v, x - openW));
    if (id === 'S5') { if (!halving && firstBookW != null && W - firstBookW >= MINW) { const vv = []; for (let q = Math.max(W - WIN, firstBookW); q < W; q++) vv.push(bookWeek.get(q) || 0); const sd = sdOf(vv); if (sd > 0 && peak - eq > x * sd) halving = true; } if (halving) v *= 0.5; }
    if (id === 'S6') { const c = closedNet[t.sys]; if (c.length >= x) { let s = 0; for (let k = c.length - x; k < c.length; k++) s += c[k]; if (s < 0) v = 0; } }
    if (id === 'S7') { let k = 0; for (const s of SYS) if (s !== t.sys && (openSide.get(s + '|' + t.mk + '|' + t.side) || 0) > 0) k++; v /= 1 + k; }
    if (v < 1e-12) v = 0; w[i] = v;
    // the trade is open with its weight (a zero-weight trade is not open in the book, but S6 still records its result)
    const rec = { sys: t.sys, mk: t.mk, side: t.side, exitT: t.exitT, net: t.net, w: v }; open.push(rec); openW += v;
    if (v > 0) { const k = t.sys + '|' + t.mk + '|' + t.side; openSide.set(k, (openSide.get(k) || 0) + 1); }
  }
  return w;
}
// S3's fixed weights: 1 / SD of each system's weekly net R over D (by exit week), normalised to mean 1
export function fixedD(T, [a, b]) { const raw = {};
  for (const s of SYS) { const m = new Map(); for (const t of T) if (t.sys === s && t.ts >= a && t.ts < b) m.set(weekOf(t.exitT), (m.get(weekOf(t.exitT)) || 0) + t.net); const v = []; for (let q = weekOf(a); q < weekOf(b); q++) v.push(m.get(q) || 0); raw[s] = 1 / sdOf(v); }
  const mu = SYS.reduce((z, s) => z + raw[s], 0) / SYS.length; return Object.fromEntries(SYS.map((s) => [s, raw[s] / mu])); }

// ─── measures on one period. rows: [{ ts, exitT, side, sys, r (net), r2 (net2), w }]
const ym = (t) => { const d = new Date(t * 1000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
const tOf = (v) => { const n = v.length, m = v.reduce((a, b) => a + b, 0) / n, sd = sdOf(v); return sd > 0 ? m / (sd / Math.sqrt(n)) : 0; };
export function measure(rows, [a, b], key = 'r') {
  const R = rows.filter((t) => t.ts >= a && t.ts < b); if (!R.length) return { n: 0 };
  const scale = R.length / R.reduce((z, t) => z + t.w, 0), end = Math.min(b, Math.max(...R.map((t) => t.exitT)));
  const mm = new Map(); let tot = 0; for (const t of R) { const v = t[key] * t.w * scale; tot += v; mm.set(ym(t.ts), (mm.get(ym(t.ts)) || 0) + v); }
  const months = []; for (let k = ym(a); k <= ym(Math.min(b, Math.max(...R.map((t) => t.ts))) - 1); k++) months.push(mm.get(k) || 0);
  const E = [...R].sort((p, q) => p.exitT - q.exitT); let eq = 0, pk = 0, pkT = a, dd = 0, uw = 0;
  for (const t of E) { eq += t[key] * t.w * scale; if (eq >= pk) { uw = Math.max(uw, t.exitT - pkT); pk = eq; pkT = t.exitT; } dd = Math.max(dd, pk - eq); }
  uw = Math.max(uw, pk > eq ? end - pkT : 0);
  const side = (s) => { const q = R.filter((t) => t.side === s && t.w > 0); const sw = q.reduce((z, t) => z + t.w, 0); return { n: q.length, net: q.length ? +(q.reduce((z, t) => z + t[key] * t.w, 0) / sw).toFixed(4) : null }; };
  return { signals: R.length, taken: R.filter((t) => t.w > 0).length, total: +tot.toFixed(2), net: +(tot / R.length).toFixed(4), monthT: +tOf(months).toFixed(2), maxDD: +dd.toFixed(2),
    calmar: +(tot / Math.max(dd, 1e-9)).toFixed(3), worstMonth: +Math.min(...months).toFixed(2), underWaterDays: Math.round(uw / 86400), buys: side(1), sells: side(-1), scale: +scale.toFixed(4) };
}

// ─── paired moving-block bootstrap of weeks on a period (blocks of 4); weekly summaries make each draw O(weeks)
const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; };
export function weekSummaries(rows, [a, b], key = 'r') {   // -> Map week -> { sum, maxP, minP, dd }
  const R = rows.filter((t) => t.ts >= a && t.ts < b).sort((p, q) => p.exitT - q.exitT), by = new Map();
  for (const t of R) { const k = weekOf(t.exitT); if (!by.has(k)) by.set(k, { sum: 0, maxP: 0, minP: 0, dd: 0, pk: 0 }); const s = by.get(k), v = t[key] * t.w; s.sum += v; s.maxP = Math.max(s.maxP, s.sum); s.minP = Math.min(s.minP, s.sum); s.pk = Math.max(s.pk, s.sum); s.dd = Math.max(s.dd, s.pk - s.sum); }
  return by;
}
const calOf = (seq) => { let eq = 0, pk = 0, dd = 0; for (const s of seq) { if (!s) continue; dd = Math.max(dd, pk - (eq + s.minP), s.dd); pk = Math.max(pk, eq + s.maxP); eq += s.sum; } return eq / Math.max(dd, 1e-9); };
export function blockDraws(weeks, draws, seed, block = 4) { const r = rng(seed), n = weeks.length, out = [];
  for (let d = 0; d < draws; d++) { const seq = []; while (seq.length < n) { const s0 = Math.floor(r() * Math.max(1, n - block + 1)); for (let k = 0; k < block && seq.length < n; k++) seq.push(weeks[s0 + k]); } out.push(seq); }
  return out; }
export function bootP(A, B, P, draws = 2000, seed = 17, key = 'r') {   // p = share of draws with calmar(A) <= calmar(B)
  const wa = weekSummaries(A, P, key), wb = weekSummaries(B, P, key), lo = weekOf(P[0]), hi = Math.max(...wa.keys(), ...wb.keys()), weeks = []; for (let q = lo; q <= hi; q++) weeks.push(q);
  let le = 0; for (const seq of blockDraws(weeks, draws, seed)) if (calOf(seq.map((q) => wa.get(q))) <= calOf(seq.map((q) => wb.get(q)))) le++;
  return le / draws; }
export function holm(ps) { const o = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]), out = new Array(ps.length); let run = 0;
  o.forEach(([p, i], k) => { run = Math.max(run, Math.min(1, p * (ps.length - k))); out[i] = run; }); return out; }

// ─── risk a trade: compounding worst drawdown, and 12-month odds
export function compDD(rows, r, key = 'r') { const E = [...rows].sort((p, q) => p.exitT - q.exitT); let eq = 1, pk = 1, dd = 0; for (const t of E) { eq *= Math.max(0, 1 + r * t[key] * t.w); pk = Math.max(pk, eq); dd = Math.max(dd, 1 - eq / pk); } return dd; }
export function riskFor(rows, cap) { let lo = 0, hi = 0.2; if (compDD(rows, hi) < cap) return hi; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (compDD(rows, m) < cap) lo = m; else hi = m; } return lo; }
export function odds12(rows, [a, b], risks, paths = 5000, seed = 23) {
  const R = rows.filter((t) => t.ts >= a && t.ts < b).sort((p, q) => p.exitT - q.exitT), by = new Map(); for (const t of R) { const k = weekOf(t.exitT); if (!by.has(k)) by.set(k, []); by.get(k).push(t.r * t.w); }
  const lo = weekOf(a), hi = Math.max(...by.keys()), weeks = []; for (let q = lo; q <= hi; q++) weeks.push(by.get(q) || []);
  const out = {}; for (const rk of risks) { const r = rng(seed), dds = [];
    for (let p = 0; p < paths; p++) { let eq = 1, pk = 1, dd = 0; for (let k = 0; k < 13; k++) { const s0 = Math.floor(r() * (weeks.length - 3)); for (let j = 0; j < 4; j++) for (const v of weeks[s0 + j]) { eq *= Math.max(0, 1 + rk * v); if (eq > pk) pk = eq; else dd = Math.max(dd, 1 - eq / pk); } } dds.push(dd); }
    dds.sort((x, y) => x - y); out[rk] = { p20: +(dds.filter((d) => d >= 0.2).length / paths).toFixed(3), p30: +(dds.filter((d) => d >= 0.3).length / paths).toFixed(3), p95DD: +dds[Math.floor(paths * 0.95)].toFixed(3), medDD: +dds[paths >> 1].toFixed(3) }; }
  return out; }

// ─── run
if (process.argv[1]?.endsWith('systems-book-sizing/book.mjs')) {
  const t0 = Date.now(), cacheF = process.env.BOOK_CACHE; let L;
  if (cacheF && fs.existsSync(cacheF)) L = JSON.parse(fs.readFileSync(cacheF, 'utf8'));
  else { const { goldLists, nasLists, gate } = await import('./lists.mjs'); const n = await nasLists(process.argv[2]), g = goldLists(process.argv[2], process.argv[3] || null);
    const lists = { ...g.lists, ...n.lists }; L = { lists, nasLast: n.last, goldLast: g.last, gate: gate(lists) }; if (cacheF) fs.writeFileSync(cacheF, JSON.stringify(L)); }
  if (Object.values(L.gate).some((g) => !g.D.ok || !g.C.ok)) { fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify({ stopped: 'gate', gate: L.gate }, null, 1)); console.log('gate failed'); process.exit(1); }
  const END = L.nasLast, P = { early: [U(2020), U(2024)], D: [U(2024), U(2025, 6)], C: [U(2025, 6), END] }, ALL = [U(2020), END], PN = Object.keys(P);
  const T = SYS.flatMap((s) => L.lists[s].filter((t) => t.ts >= U(2020) && t.ts < END)).sort((a, b) => a.ts - b.ts || a.exitT - b.exitT);
  const rowsOf = (w) => T.map((t, i) => ({ ts: t.ts, exitT: t.exitT, side: t.side, sys: t.sys, mk: t.mk, r: t.net, r2: t.net2, w: w[i] }));
  const full = (rows) => Object.fromEntries([...PN.map((p) => [p, measure(rows, P[p])]), ...PN.map((p) => [p + '2x', measure(rows, P[p], 'r2')])]);
  // each system alone
  const alone = {}; for (const s of SYS) alone[s] = full(rowsOf(T.map((t) => (t.sys === s ? 1 : 0))).filter((x) => x.sys === s));
  // schemes
  const fixed = fixedD(T, P.D), S = {};
  const add = (id, x = null, extra = {}) => { const w = weights(T, { id, x }, { fixed }); const rows = rowsOf(w); return { id, x, rows, m: full(rows), ...extra }; };
  for (const id of ['S0', 'S1', 'S2', 'S3', 'S7']) S[id] = add(id);
  const grids = {};
  for (const id of ['S4', 'S5', 'S6']) { const cells = GRID[id].map((x) => add(id, x)); grids[id] = cells.map((c) => ({ x: c.x, D: c.m.D, C: c.m.C, early: c.m.early }));
    S[id] = cells.sort((p, q) => q.m.D.calmar - p.m.D.calmar)[0]; }
  console.error('schemes built', (Date.now() - t0) / 1000);
  // the single system with the best D Calmar
  const bestOne = SYS.slice().sort((a, b) => alone[b].D.calmar - alone[a].D.calmar)[0], oneRows = rowsOf(T.map((t) => (t.sys === bestOne ? 1 : 0))).filter((x) => x.sys === bestOne);
  // tests
  const TESTS = [['S1', 'S0'], ['S2', 'S0'], ['S3', 'S0'], ['S4', 'S2'], ['S5', 'S2'], ['S6', 'S2'], ['S7', 'S2'], ['T8', 'one']];
  const rowsFor = (k) => (k === 'one' ? oneRows : k === 'T8' ? S.S2.rows : S[k].rows), mFor = (k) => (k === 'one' ? alone[bestOne] : k === 'T8' ? S.S2.m : S[k].m);
  const tests = TESTS.map(([a, b]) => { const A = rowsFor(a), B = rowsFor(b), ma = mFor(a), mb = mFor(b);
    const p = bootP(A, B, P.C), p2 = bootP(A, B, P.C, 2000, 17, 'r2');
    // shuffle twins: the weight ratio A / B among C's trades (same trades; T8 has none)
    let twin = null; if (a !== 'T8') { const r = rng(99), C = (x) => x.ts >= P.C[0] && x.ts < P.C[1], idx = A.map((x, i) => (C(x) ? i : -1)).filter((i) => i >= 0), ratio = idx.map((i) => (B[i].w > 0 ? A[i].w / B[i].w : 0)); let ge = 0;
      for (let d = 0; d < 500; d++) { const sh = ratio.slice(); for (let k = sh.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [sh[k], sh[j]] = [sh[j], sh[k]]; }
        const rows = idx.map((i, k) => ({ ...B[i], w: B[i].w * sh[k] })); if (measure(rows, P.C).calmar >= ma.C.calmar) ge++; } twin = +(ge / 500).toFixed(3); }
    return { test: a, against: b === 'one' ? bestOne : b, x: a === 'T8' ? null : S[a].x, calmarC: ma.C.calmar, calmarCvs: mb.C.calmar, calmarC2x: ma.C2x.calmar, calmarC2xVs: mb.C2x.calmar,
      ddEarly: ma.early.maxDD, ddEarlyVs: mb.early.maxDD, calmarEarly: ma.early.calmar, calmarEarlyVs: mb.early.calmar, calmarD: ma.D.calmar, calmarDvs: mb.D.calmar, p, p2x: p2, twin }; });
  const hp = holm(tests.map((t) => t.p)); tests.forEach((t, i) => { t.holm = +hp[i].toFixed(4); t.bar = { higherC: t.calmarC > t.calmarCvs, holm: t.holm < 0.05, higherC2x: t.calmarC2x > t.calmarC2xVs, earlyDD: t.ddEarly <= t.ddEarlyVs }; t.holds = Object.values(t.bar).every(Boolean); });
  console.error('tests', (Date.now() - t0) / 1000);
  // each scheme against S0 as well (described)
  const vsS0 = Object.fromEntries(['S4', 'S5', 'S6', 'S7'].map((k) => [k, { p: bootP(S[k].rows, S.S0.rows, P.C), calmarC: S[k].m.C.calmar, calmarS0: S.S0.m.C.calmar }]));
  // risk a trade (one scale over 2020-now)
  const held = tests.filter((t) => t.holds && t.test !== 'T8').sort((a, b) => b.calmarC - a.calmarC), best = held.length ? held[0].test : ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7'].sort((a, b) => S[b].m.D.calmar - S[a].m.D.calmar)[0];
  const scaleAll = (rows) => { const R = rows.filter((t) => t.ts >= ALL[0] && t.ts < ALL[1]), k = R.length / R.reduce((z, t) => z + t.w, 0); return R.map((t) => ({ ...t, w: t.w * k })); };
  const riskRow = (rows) => { const R = scaleAll(rows); return { under15: +(100 * riskFor(R, 0.15)).toFixed(3), under25: +(100 * riskFor(R, 0.25)).toFixed(3), worstDDat025: +(100 * compDD(R, 0.0025)).toFixed(1) }; };
  const risk = { best, schemes: Object.fromEntries(Object.keys(S).map((k) => [k, riskRow(S[k].rows)])), alone: Object.fromEntries(SYS.map((s) => [s, riskRow(rowsOf(T.map((t) => (t.sys === s ? 1 : 0))).filter((x) => x.sys === s))])) };
  const perSys = (k) => { const R = scaleAll(S[k].rows).filter((t) => t.ts >= P.C[0]); return Object.fromEntries(SYS.map((s) => { const q = R.filter((t) => t.sys === s); return [s, +(q.reduce((z, t) => z + t.w, 0) / q.length).toFixed(3)]; })); };
  risk.meanWeightC = Object.fromEntries(['S0', 'S2', 'S3', best].map((k) => [k, perSys(k)]));
  const RISKS = [0.001, 0.0025, 0.005]; risk.odds12 = {};
  for (const k of [...new Set(['S0', 'S2', best])]) { const R = scaleAll(S[k].rows); risk.odds12[k] = { recent: odds12(R, [U(2024), END], RISKS), early: odds12(R, P.early, RISKS) }; }
  console.error('risk', (Date.now() - t0) / 1000);
  // weekly correlation of the systems (2021-now), described
  const wk = Object.fromEntries(SYS.map((s) => { const m = new Map(); for (const t of T) if (t.sys === s && t.ts >= U(2021)) m.set(weekOf(t.exitT), (m.get(weekOf(t.exitT)) || 0) + t.net); const v = []; for (let q = weekOf(U(2021)); q < weekOf(END); q++) v.push(m.get(q) || 0); return [s, v]; }));
  const corr = (x, y) => { const n = x.length, mx = x.reduce((s, v) => s + v, 0) / n, my = y.reduce((s, v) => s + v, 0) / n; let a = 0, b = 0, c = 0; for (let i = 0; i < n; i++) { a += (x[i] - mx) * (y[i] - my); b += (x[i] - mx) ** 2; c += (y[i] - my) ** 2; } return +(a / Math.sqrt(b * c)).toFixed(3); };
  const weeklyCorr = Object.fromEntries(SYS.map((a) => [a, Object.fromEntries(SYS.map((b) => [b, corr(wk[a], wk[b])]))]));
  const strip = (o) => { const { rows, ...rest } = o; return rest; };
  const verdict = tests.some((t) => t.holds && t.test !== 'T8') ? 'PASS' : 'FAIL';
  const res = { study: 'systems-book-sizing', built: '2026-12-05', end: new Date(END * 1000).toISOString(), periods: P, gate: L.gate, fixedWeightsD: fixed, bestSingleOnD: bestOne,
    verdict, held: tests.filter((t) => t.holds).map((t) => t.test), combinationHolds: tests.find((t) => t.test === 'T8').holds,
    alone, schemes: Object.fromEntries(Object.entries(S).map(([k, v]) => [k, { x: v.x, ...v.m }])), grids, tests, vsS0, risk, weeklyCorr, seconds: (Date.now() - t0) / 1000 };
  fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(res, null, 1) + '\n');
  console.log(JSON.stringify({ verdict, best, tests: tests.map((t) => [t.test, t.against, t.x, t.calmarC, t.calmarCvs, t.p, t.holm, t.holds]) }));
}
