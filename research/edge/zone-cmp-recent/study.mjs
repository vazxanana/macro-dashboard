// zone-cmp-recent: the owner's "the market tells us" zone rule on gold and the Nasdaq 100, 2024 onwards (PREREGISTRATION.md,
// committed alone first). Paper research only.
//   node study.mjs <cache dir> <extra gold file>   -> result.json
// A zone = the H1 / H4 EG base candle, wick to wick. On the next timeframe down: the first tap, then within 24 candles the CMP
// (an engulf or EF of the zone's side) or the failure (a close beyond the far side), whichever comes first.
// (a) CMP -> with the zone; (b) failure -> through it to the next zone; (c) the failed zone's retest with its own CMP.
import fs from 'node:fs'; import path from 'node:path';
import { build, prep, toArrays, egAt, zones } from '../auto-researcher/engine.mjs';
import { load as loadXau, pOne } from '../gold-robust-search/search.mjs';
import { load as loadNas } from '../nas100-recent-search/search.mjs';
import { stats, holm } from '../gold-qm-recent/study.mjs';
import { welch } from '../owner-qm/run.mjs';
import { FIN, nights } from '../../../council/fills.mjs';

const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const PERIODS = { D: [U(2024), U(2025, 6)], C: [U(2025, 6), U(2027)], Before: [U(2020), U(2024)] };
export const FIX = { warm: U(2019, 6), life: 120, win: 24, retestWin: 48, retestCmp: 12, efLife: 24, fallbackR: 3,
  cap: { '1h': 48 * 3600, '4h': 120 * 3600 }, low: { '1h': ['15m', 900], '4h': ['1h', 3600] } };
export const BAR = { D: { n: 40, t: 1.5 }, C: { n: 30, t: 2, holm: 0.05 } };
const costOf = (mk, px) => (mk === 'xau' ? 0.30 : 2.7e-5 * px);
const finOf = (mk, px) => (mk === 'xau' ? FIN.xau.long * px : 0.62);   // a buy's financing a night, price units
const lb = (A, x) => { let a = 0, z = A.length; while (a < z) { const m = (a + z) >> 1; if (A[m] < x) a = m + 1; else z = m; } return a; };

// Z zones walked candle by candle. Returns the zones (with id) and, per Z candle, the zones standing after its close, each as
// [servingSide, top, bot, id] (standing EGs serve their side; failed zones serve the other side for `life` candles until a close back through)
export function zoneBook(Z) {
  const all = [], snap = new Array(Z.n); let live = [], dead = [];
  for (let i = 4; i < Z.n; i++) {
    const keep = [];
    for (const z of live) { if (i - z.zi > FIX.life) continue;
      if (z.d > 0 ? Z.c[i] < z.bot : Z.c[i] > z.top) { dead.push({ z, s: -z.d, fi: i }); continue; }
      keep.push(z); }
    live = keep;
    dead = dead.filter((f) => i - f.fi <= FIX.life && !(f.s < 0 ? Z.c[i] > f.z.top : Z.c[i] < f.z.bot) || f.fi === i);
    const [d, b] = egAt(Z, i);
    if (d) { const z = { id: all.length, d, top: Z.h[b], bot: Z.l[b], zi: i, known: Z.t[i] + Z.sec }; all.push(z); live.push(z); }
    snap[i] = live.map((z) => [z.d, z.top, z.bot, z.id]).concat(dead.map((f) => [f.s, f.z.top, f.z.bot, f.z.id]));
  }
  return { all, snap };
}

// the signals of one market and zone timeframe: { leg, side, T (decision time), zone }
export function signals(Z, L, book) {
  const ef = zones(L, FIX.efLife).ef, out = [], taps = [];
  const cmp = (j, s) => egAt(L, j)[0] === s || ef[j] === s;
  for (const z of book.all) {
    let j = lb(L.t, z.known); const end = z.known + FIX.life * Z.sec;
    for (; j < L.n && L.t[j] < end; j++) if (z.d > 0 ? L.l[j] <= z.top : L.h[j] >= z.bot) break;
    if (j >= L.n || L.t[j] >= end) continue;
    const tap = j, T0 = L.t[tap] + L.sec; let ev = null; z.tapT = L.t[tap];
    if (!(z.d > 0 ? L.c[tap] < z.bot : L.c[tap] > z.top)) out.push({ leg: 'base', side: z.d, T: T0, z });
    for (; j < Math.min(L.n, tap + FIX.win); j++) {
      if (z.d > 0 ? L.c[j] < z.bot : L.c[j] > z.top) { ev = 'fail'; break; }
      if (cmp(j, z.d)) { ev = 'cmp'; break; } }
    taps.push({ T: T0, ev: ev || 'none' });
    if (ev === 'cmp') out.push({ leg: 'a', side: z.d, T: L.t[j] + L.sec, z });
    if (ev !== 'fail') continue;
    const jf = j, s = -z.d; out.push({ leg: 'b', side: s, T: L.t[jf] + L.sec, z });
    let k = jf + 1; for (; k < Math.min(L.n, jf + 1 + FIX.retestWin); k++) if (s < 0 ? L.h[k] >= z.bot : L.l[k] <= z.top) break;
    if (k >= Math.min(L.n, jf + 1 + FIX.retestWin)) continue;
    for (let q = k; q < Math.min(L.n, k + FIX.retestCmp); q++) {
      if (s < 0 ? L.c[q] > z.top : L.c[q] < z.bot) break;
      if (cmp(q, s)) { out.push({ leg: 'c', side: s, T: L.t[q] + L.sec, z }); break; } }
  }
  out.sort((p, q) => p.T - q.T); return { sigs: out, taps };
}

function walk(F, j0, s, stop, tp, until) {
  for (let j = j0; j < F.length; j++) { const f = F[j];
    if (f.t >= until) return { x: f.o, t: f.t, why: 'time' };
    if (s > 0 ? f.o <= stop : f.o >= stop) return { x: f.o, t: f.t, why: 'stop' };
    if (s > 0 ? f.o >= tp : f.o <= tp) return { x: f.o, t: f.t, why: 'target' };
    if (s > 0 ? f.l <= stop : f.h >= stop) return { x: stop, t: f.t, why: 'stop' };
    if (s > 0 ? f.h >= tp : f.l <= tp) return { x: tp, t: f.t, why: 'target' }; }
  return null; }
// the next zone on the trade's way, at least 1R from the entry (standing zones of the last Z candle closed by T); none: 3R
function target(Z, book, T, s, e, r, id) {
  const zi = lb(Z.t, T - Z.sec + 1) - 1; let best = null;
  for (const [srv, top, bot, zid] of (zi >= 0 && book.snap[zi]) || []) { if (zid === id || srv !== -s) continue;
    const edge = s > 0 ? bot : top, dist = (edge - e) * s; if (dist >= r && (best === null || dist < best)) best = dist; }
  return { tp: e + s * (best ?? FIX.fallbackR * r), zone: best !== null }; }
// one signal -> one trade (or null); flip = the side-flipped placebo twin (same entry time, stop and target mirrored)
export function trade(mk, F, Ft, Z, book, g, cap, flip = false) {
  const fi = lb(Ft, g.T); if (fi >= F.length) return null;
  const e = F[fi].o, c = costOf(mk, e), s0 = g.side, stop0 = s0 > 0 ? g.z.bot - c : g.z.top + c, r = (e - stop0) * s0;
  if (!(r >= 2 * c)) return null;
  const { tp: tp0, zone } = target(Z, book, g.T, s0, e, r, g.z.id);
  const s = flip ? -s0 : s0, stop = flip ? e + s0 * r : stop0, tp = flip ? e - (tp0 - e) : tp0;
  const w = walk(F, fi, s, stop, tp, F[fi].t + cap); if (!w) return null;
  const n = s > 0 ? nights(F[fi].t, w.t + 300) : 0, gross = (w.x - e) * s / r, fin = n * finOf(mk, e) / r;
  return { ts: F[fi].t, tx: w.t + 300, side: s, why: w.why, zoneTarget: zone, tpR: +((tp0 - e) * s0 / r).toFixed(2),
    gross, net: gross - c / r - fin, net2: gross - 2 * c / r - 2 * fin }; }
export function stream(mk, F, Ft, Z, book, sigs, cap, flip) { const out = []; let free = 0;
  for (const g of sigs) { if (g.T < free) continue; const x = trade(mk, F, Ft, Z, book, g, cap, flip); if (x) { out.push(x); free = x.tx; } }
  return out; }
const inP = (T, [a, b]) => T.filter((x) => x.ts >= a && x.ts < b);
export function cellStats(T, p) { const P = PERIODS[p], A = inP(T, P), s = stats(A, P[0], Math.min(P[1], END)), s2 = stats(A.map((x) => ({ ...x, net: x.net2 })), P[0], Math.min(P[1], END));
  s.gross = A.length ? +(A.reduce((q, x) => q + x.gross, 0) / A.length).toFixed(4) : 0; s.x2 = { net: s2.net, monthT: s2.monthT };
  s.zoneTargetShare = A.length ? +(A.filter((x) => x.zoneTarget).length / A.length).toFixed(3) : 0; return s; }
let END = U(2027);

const HERE = path.dirname(new URL(import.meta.url).pathname);
if (process.argv[1]?.endsWith('zone-cmp-recent/study.mjs')) {
  const cells = [], baseline = [], tapRows = [], lateTap = [], through = {};
  for (const mk of ['xau', 'nas100']) {
    const F = (mk === 'xau' ? loadXau(process.argv[2], Infinity, process.argv[3] || null) : loadNas(process.argv[2])).filter((b) => b.t >= FIX.warm), Ft = F.map((b) => b.t);
    through[mk] = new Date(F[F.length - 1].t * 1000).toISOString().slice(0, 10); END = F[F.length - 1].t + 300;   // month t counts the months through this market's last candle
    for (const zt of ['1h', '4h']) {
      const [lt, lsec] = FIX.low[zt], zsec = zt === '1h' ? 3600 : 14400;
      const Z = prep(toArrays(build(F, 300, zsec)), mk), L = prep(toArrays(build(F, 300, lsec)), mk); Z.sec = zsec; L.sec = lsec;
      const book = zoneBook(Z), { sigs, taps } = signals(Z, L, book), cap = FIX.cap[zt];
      for (const p of ['Before', 'D', 'C']) { const A = taps.filter((x) => x.T >= PERIODS[p][0] && x.T < PERIODS[p][1]), n = A.length || 1;
        tapRows.push({ mk, zt, lt, p, taps: A.length, cmpFirst: +(A.filter((x) => x.ev === 'cmp').length / n).toFixed(3), failFirst: +(A.filter((x) => x.ev === 'fail').length / n).toFixed(3), neither: +(A.filter((x) => x.ev === 'none').length / n).toFixed(3) }); }
      const T = {}; for (const leg of ['base', 'a', 'b', 'c']) T[leg] = stream(mk, F, Ft, Z, book, sigs.filter((g) => g.leg === leg), cap, false);
      for (const leg of ['a', 'b', 'c']) { const tw = stream(mk, F, Ft, Z, book, sigs.filter((g) => g.leg === leg), cap, true), c = { mk, zt, lt, leg, signals: sigs.filter((g) => g.leg === leg).length };
        for (const p of ['D', 'C', 'Before']) { c[p] = cellStats(T[leg], p); c[p].placebo = (({ n, net, monthT }) => ({ n, net, monthT }))(cellStats(tw, p)); }
        cells.push(c); }
      // exploratory, NOT judged (added after the judged run): only zones whose first tap came at least one full Z candle after the
      // zone was known (the owner: "after an engulf forms, never enter immediately; wait for the return")
      for (const leg of ['a', 'b', 'c']) { const late = stream(mk, F, Ft, Z, book, sigs.filter((g) => g.leg === leg && g.z.tapT >= g.z.known + Z.sec), cap, false), e = { mk, zt, leg };
        for (const p of ['D', 'C', 'Before']) e[p] = (({ n, net, monthT }) => ({ n, net, monthT }))(cellStats(late, p)); lateTap.push(e); }
      const b = { mk, zt }; for (const p of ['D', 'C', 'Before']) { const s = cellStats(T.base, p), A = inP(T.a, PERIODS[p]).map((x) => x.net), B = inP(T.base, PERIODS[p]).map((x) => x.net);
        b[p] = { n: s.n, net: s.net, monthT: s.monthT, welchCmpVsTap: welch(A, B) == null ? null : +welch(A, B).toFixed(2) }; }
      baseline.push(b);
      console.error(mk, zt, 'zones', book.all.length, 'signals', sigs.length);
    }
  }
  const passD = (d) => d.n >= BAR.D.n && d.net > 0 && d.monthT >= BAR.D.t, carried = cells.filter((c) => passD(c.D));
  const ps = carried.map((c) => pOne(c.C.monthT)), hp = holm(ps);
  carried.forEach((c, i) => { c.p = +ps[i].toFixed(4); c.holm = +hp[i].toFixed(4); c.holds = c.C.n >= BAR.C.n && c.C.net > 0 && c.C.x2.net > 0 && c.C.monthT >= BAR.C.t && hp[i] < BAR.C.holm; });
  const held = carried.filter((c) => c.holds), r = { built: '2026-12-05', through, verdict: held.length ? 'PASS' : 'FAIL', fix: FIX, bar: BAR,
    carriedToC: carried.map((c) => `${c.mk} ${c.zt} ${c.leg}`), held: held.map((c) => `${c.mk} ${c.zt} ${c.leg}`), cells, baseline, taps: tapRows, exploratoryLateTap: lateTap };
  fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(r, null, 1) + '\n');
  console.log(r.verdict, 'carried', r.carriedToC, 'held', r.held, 'through', through);
  const f = (s) => `n ${s.n} net ${s.net} t ${s.monthT} gross ${s.gross} x2 ${s.x2.net} buys ${s.buys.n}/${s.buys.net} sells ${s.sells.n}/${s.sells.net} pl ${s.placebo.net}/${s.placebo.monthT}`;
  for (const c of cells) console.log(c.mk, c.zt, c.leg, '\n  D', f(c.D), '\n  C', f(c.C), '\n  B', f(c.Before), c.holm != null ? `holm ${c.holm} ${c.holds ? 'HOLDS' : ''}` : '');
  for (const b of baseline) console.log('BASE', b.mk, b.zt, JSON.stringify(b.D), JSON.stringify(b.C), JSON.stringify(b.Before));
  for (const t of tapRows) console.log('TAPS', JSON.stringify(t));
  for (const e of lateTap) console.log('LATE', e.mk, e.zt, e.leg, JSON.stringify(e.D), JSON.stringify(e.C), JSON.stringify(e.Before));
}
