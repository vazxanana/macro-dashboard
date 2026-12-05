// gold-breakout-hold: what makes a breakout of the previous chart day's or Asia's high / low hold (PREREGISTRATION.md, committed
// alone first). The shared parts (chart days, levels, the trade) are also used by gold-sweep-h1-zone.
//   node study.mjs <cache dir> <extra file>   -> result.json, RESULT.md is written by hand from it
import fs from 'node:fs'; import path from 'node:path';
import { load, stats } from '../gold-robust-search/search.mjs';
import { build } from '../auto-researcher/engine.mjs';
import { nights, FIN } from '../../../council/fills.mjs';

const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const PERIODS = { E: [U(2010), U(2020)], D: [U(2020, 6), U(2024)], C: [U(2024), U(2026, 11, 5)] };
export const COST = 0.30, FIN_LONG = FIN.xau.long, HOLD = 8 * 3600, RR = 2, DAY0 = 22 * 3600;
export const dayKey = (t) => Math.floor((t + 2 * 3600) / 86400);            // chart day (UTC+2): 22:00 UTC to 22:00 UTC
const arr = (bars) => ({ n: bars.length, t: bars.map((b) => b.t), o: bars.map((b) => b.o), h: bars.map((b) => b.h), l: bars.map((b) => b.l), c: bars.map((b) => b.c) });
export function firstAt(D, t) { let lo = 0, hi = D.n; while (lo < hi) { const m = (lo + hi) >> 1; if (D.t[m] < t) lo = m + 1; else hi = m; } return lo; }

// the M5, M15 and H1 arrays and every chart day's levels: { key, start, pdh, pdl, ah, al, A }
export function prepare(m5bars) {
  const M5 = arr(m5bars), M15 = arr(build(m5bars, 300, 900)), H1 = arr(build(m5bars, 300, 3600)), days = new Map();
  for (let i = 0; i < M5.n; i++) { const k = dayKey(M5.t[i]); let d = days.get(k); if (!d) days.set(k, d = { key: k, h: -Infinity, l: Infinity, o: M5.o[i], c: 0, ah: -Infinity, al: Infinity });
    d.h = Math.max(d.h, M5.h[i]); d.l = Math.min(d.l, M5.l[i]); d.c = M5.c[i];
    const hr = new Date(M5.t[i] * 1000).getUTCHours(); if (hr < 5) { d.ah = Math.max(d.ah, M5.h[i]); d.al = Math.min(d.al, M5.l[i]); } }
  const list = [...days.values()].sort((a, b) => a.key - b.key), out = []; const tr = [];
  for (let k = 1; k < list.length; k++) { const p = list[k - 1], d = list[k];
    tr.push(Math.max(p.h - p.l, k > 1 ? Math.abs(p.h - list[k - 2].c) : 0, k > 1 ? Math.abs(p.l - list[k - 2].c) : 0));
    if (tr.length < 14) continue; const A = tr.slice(-14).reduce((s, x) => s + x, 0) / 14;
    out.push({ key: d.key, start: d.key * 86400 - 2 * 3600, pdh: p.h, pdl: p.l, ah: d.ah > -Infinity ? d.ah : null, al: d.al < Infinity ? d.al : null, A }); }
  return { M5, M15, H1, days: out };
}
// the four levels of a day: [name, price, side of the break (+1 a high, -1 a low), window start]
export const levelsOf = (d) => [['pdh', d.pdh, 1, d.start], ['pdl', d.pdl, -1, d.start], ['ah', d.ah, 1, d.start + 7 * 3600], ['al', d.al, -1, d.start + 7 * 3600]].filter((x) => x[1] != null);
export const windowEnd = (d) => d.start + 22 * 3600;                         // 20:00 UTC

// one trade on M5 from the open of candle e: side s, stop price; target RR x the risk; out after HOLD. null if no trade
export function trade(M5, e, s, stop) { if (e >= M5.n) return null; const fill = M5.o[e], dist = s * (fill - stop);
  if (!(dist > 0) || COST / dist > 0.5) return null;
  const tgt = fill + s * RR * dist, one = fill + s * dist, end = M5.t[e] + HOLD; let ex = null, j = e, hit1 = false;
  for (j = e; j < M5.n && M5.t[j] < end; j++) {
    if (j > e && (s > 0 ? M5.o[j] <= stop : M5.o[j] >= stop)) { ex = M5.o[j]; break; }
    if (s > 0 ? M5.l[j] <= stop : M5.h[j] >= stop) { ex = stop; break; }
    if (s > 0 ? M5.h[j] >= one : M5.l[j] <= one) hit1 = true;
    if (s > 0 ? M5.h[j] >= tgt : M5.l[j] <= tgt) { ex = tgt; break; } }
  if (ex == null) { j = Math.min(j, M5.n) - 1; ex = M5.c[j]; }
  const fin = s > 0 ? nights(M5.t[e], M5.t[j] + 300) * FIN_LONG * fill / dist : 0;
  return { ts: M5.t[e], side: s, net: (s * (ex - fill) - COST) / dist - fin, hit1, exitT: M5.t[j] + 300 }; }
// a cell's trades: one at a time (an event whose entry is before the last exit is skipped)
export function cellTrades(M5, sigs) { const out = []; let free = 0;
  for (const g of [...sigs].sort((a, b) => a.t - b.t)) { const e = firstAt(M5, g.t); if (e >= M5.n || M5.t[e] < free) continue;
    const x = trade(M5, e, g.s, g.stop(M5.o[e])); if (!x) continue; free = x.exitT; out.push({ ...x, lvl: g.lvl }); }
  return out; }
export function report(T, [a, b]) { const P = T.filter((x) => x.ts >= a && x.ts < b), st = stats(P, a, b), m = (v) => v.length ? +(v.reduce((s, x) => s + x.net, 0) / v.length).toFixed(4) : 0;
  return { ...st, hit1: P.length ? +(P.filter((x) => x.hit1).length / P.length).toFixed(4) : 0, buys: { n: P.filter((x) => x.side > 0).length, net: m(P.filter((x) => x.side > 0)) }, sells: { n: P.filter((x) => x.side < 0).length, net: m(P.filter((x) => x.side < 0)) } }; }
export const twoProp = (k1, n1, k2, n2) => { const p = (k1 + k2) / (n1 + n2), se = Math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2)); return se > 0 ? (k1 / n1 - k2 / n2) / se : 0; };

// the four confirmations' signals: { t (signal time), s (side), stop(fill) => price, lvl }
export function breakoutSignals(P) { const { M15, H1, days } = P, cells = { C1: [], C2: [], CH: [], RT: [] };
  for (const d of days) for (const [lvl, L, s, w0] of levelsOf(d)) {
    const end = windowEnd(d); let k = firstAt(M15, w0); for (; k < M15.n && M15.t[k] < end; k++) if (s * (M15.c[k] - L) > 0) break;
    if (k >= M15.n || M15.t[k] >= end) continue;
    const stop = () => L - s * 0.25 * d.A, mk = (t) => ({ t, s, stop, lvl });
    cells.C1.push(mk(M15.t[k] + 900));
    if (k + 1 < M15.n && M15.t[k + 1] === M15.t[k] + 900 && s * (M15.c[k + 1] - L) > 0) cells.C2.push(mk(M15.t[k + 1] + 900));
    const h = firstAt(H1, Math.floor(M15.t[k] / 3600) * 3600); if (h < H1.n && H1.t[h] === Math.floor(M15.t[k] / 3600) * 3600 && s * (H1.c[h] - L) > 0) cells.CH.push(mk(H1.t[h] + 3600));
    for (let j = k + 1; j <= k + 8 && j < M15.n; j++) { if (s * (M15.c[j] - L) <= 0) break;
      if (s > 0 ? M15.l[j] <= L + 0.05 * d.A : M15.h[j] >= L - 0.05 * d.A) { cells.RT.push(mk(M15.t[j] + 900)); break; } } }
  return cells; }
const flip = (sigs) => sigs.map((g) => ({ ...g, s: -g.s, stop: (fill) => fill + g.s * Math.abs(fill - g.stop(fill)) }));

const HERE = path.dirname(new URL(import.meta.url).pathname);
if (process.argv[1]?.endsWith('gold-breakout-hold/study.mjs')) {
  const P = prepare(load(process.argv[2], Infinity, process.argv[3] || null)), S = breakoutSignals(P), out = {};
  for (const [c, sigs] of Object.entries(S)) { const T = cellTrades(P.M5, sigs), F = cellTrades(P.M5, flip(sigs));
    out[c] = Object.fromEntries(Object.entries(PERIODS).map(([p, w]) => [p, { ...report(T, w), fade: report(F, w),
      byLevel: Object.fromEntries(['pdh', 'pdl', 'ah', 'al'].map((l) => [l, report(T.filter((x) => x.lvl === l), w).net])) }])); }
  const chosen = Object.keys(out).sort((a, b) => out[b].D.net - out[a].D.net)[0], o = out[chosen];
  const T1 = o.E.net > 0 && o.E.monthT >= 2, T2 = o.C.net > 0 && o.C.monthT >= 2;
  const z = (p) => twoProp(Math.round(o[p].hit1 * o[p].n), o[p].n, Math.round(out.C1[p].hit1 * out.C1[p].n), out.C1[p].n);
  const T3 = chosen === 'C1' ? null : z('E') >= 1.65 && z('C') >= 1.65;
  const r = { built: '2026-12-05', candlesTo: P.M5.t[P.M5.n - 1], chosen, tests: { T1, T2, T3, zE: chosen === 'C1' ? null : +z('E').toFixed(2), zC: chosen === 'C1' ? null : +z('C').toFixed(2) },
    verdict: T1 && T2 && T3 !== false ? 'PASS' : 'FAIL', cells: out };
  fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(r, null, 1) + '\n');
  for (const [c, v] of Object.entries(out)) console.log(c, Object.entries(v).map(([p, s]) => `${p} n${s.n} ${s.net} t${s.monthT} 1R${s.hit1} fade${s.fade.net}`).join(' | '));
  console.log('chosen', chosen, JSON.stringify(r.tests), r.verdict);
}
