// gold-qm-recent: the owner's QM entry on gold, 2024 onwards, with nearer targets (PREREGISTRATION.md). Paper research only.
//   node study.mjs <cache dir> <extra file>   -> result.json
import fs from 'node:fs'; import path from 'node:path';
import * as K from '../_lib/edgekit.mjs';
import { setups } from '../owner-qm/run.mjs';
import { load, pOne } from '../gold-robust-search/search.mjs';
import { FIN, nights } from '../../../council/fills.mjs';

const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const PERIODS = { D: [U(2024), U(2025, 6)], C: [U(2025, 6), U(2026, 11, 5)] };
export const COST = 0.30, WAIT = 48, HOLD = 240, CHAINS = [['4h', '1h'], ['1h', '15m']], ENTRIES = ['L', 'M'], EXITS = [1, 1.5, 2, 3, 'X'];
export const SELECT = { n: 60, t: 2, sellsN: 15, finalists: 3, cN: 40 };
const idxAt = (F, t) => { let a = 0, z = F.length; while (a < z) { const m = (a + z) >> 1; if (F[m].t < t) a = m + 1; else z = m; } return a; };

function walk(F, j0, s, stop, tp, until) {
  for (let j = j0; j < F.length; j++) { const f = F[j];
    if (f.t >= until) return { x: f.o, t: f.t, why: 'time' };
    if (s > 0 ? f.o <= stop : f.o >= stop) return { x: f.o, t: f.t, why: 'stop' };
    if (s > 0 ? f.o >= tp : f.o <= tp) return { x: f.o, t: f.t, why: 'target' };
    if (s > 0 ? f.l <= stop : f.h >= stop) return { x: stop, t: f.t, why: 'stop' };
    if (s > 0 ? f.h >= tp : f.l <= tp) return { x: tp, t: f.t, why: 'target' }; }
  return null; }
// one setup, one entry, one exit: null = no trade
export function trade(S, F, entry, exit) {
  const s = S.side, stop = S.head - s * COST, j0 = idxAt(F, S.t), end = S.t + WAIT * S.sec;
  const open = (e, t, j, sameBarStop) => { const r = Math.abs(e - stop); if (!(r >= 2 * COST) || (s > 0 ? e <= stop : e >= stop)) return null;
    const tp = exit === 'X' ? S.ext : e + s * exit * r; if (s > 0 ? e >= tp : e <= tp) return null;
    const w = sameBarStop ? { x: stop, t, why: 'stop' } : walk(F, j, s, stop, tp, t + HOLD * S.sec); if (!w) return null;
    const fin = s > 0 ? nights(t, w.t + 300) * FIN.xau.long * e / r : 0;
    return { ts: t, tx: w.t, side: s, why: w.why, net: (w.x - e) * s / r - COST / r - fin }; };
  if (entry === 'M') return open(S.close, S.t, j0, false);
  for (let j = j0; j < F.length && F[j].t < end; j++) { const f = F[j];
    const hitQ = s > 0 ? f.l <= S.qm : f.h >= S.qm, hitS = s > 0 ? f.l <= stop : f.h >= stop;
    if (hitQ) return open(S.qm, f.t, j + 1, hitS);
    if (hitS || (s > 0 ? f.h >= S.ext : f.l <= S.ext)) return null; }
  return null; }
export function stream(Ss, F, entry, exit, from, to) { const out = []; let free = 0;
  for (const S of Ss) { if (S.t < from || S.t >= to || S.t < free) continue; const r = trade(S, F, entry, exit); free = r ? r.tx : S.t + WAIT * S.sec; if (r) out.push(r); }
  return out; }
export function stats(T, from, to) { const n = T.length, mean = n ? T.reduce((s, x) => s + x.net, 0) / n : 0, m = new Map();
  for (const x of T) { const d = new Date(x.ts * 1000), k = d.getUTCFullYear() * 12 + d.getUTCMonth(); m.set(k, (m.get(k) || 0) + x.net); }
  const a = new Date(from * 1000), b = new Date((to - 1) * 1000), v = [];
  for (let k = a.getUTCFullYear() * 12 + a.getUTCMonth(); k <= b.getUTCFullYear() * 12 + b.getUTCMonth(); k++) v.push(m.get(k) || 0);
  const mu = v.reduce((s, x) => s + x, 0) / v.length, sd = Math.sqrt(v.reduce((s, x) => s + (x - mu) ** 2, 0) / (v.length - 1));
  const side = (q) => { const a2 = T.filter((x) => x.side === q); return { n: a2.length, net: a2.length ? +(a2.reduce((s, x) => s + x.net, 0) / a2.length).toFixed(4) : 0 }; };
  return { n, net: +mean.toFixed(4), win: n ? +(T.filter((x) => x.net > 0).length / n).toFixed(3) : 0, monthT: sd > 0 ? +(mu / (sd / Math.sqrt(v.length))).toFixed(2) : 0,
    buys: side(1), sells: side(-1), exits: T.reduce((o, x) => ((o[x.why] = (o[x.why] || 0) + 1), o), {}) }; }
export const passesD = (d) => d.n >= SELECT.n && d.net > 0 && d.monthT >= SELECT.t && d.sells.n >= SELECT.sellsN && d.sells.net >= 0;
export function pick(cells) { const seen = new Set(), out = [];
  for (const c of cells.filter((c) => passesD(c.D)).sort((a, b) => b.D.monthT - a.D.monthT)) { const k = c.chain + c.entry; if (seen.has(k)) continue; seen.add(k); out.push(c); if (out.length >= SELECT.finalists) break; }
  return out; }
export function holm(ps) { const o = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]), out = new Array(ps.length); let run = 0;
  o.forEach(([p, i], r) => { run = Math.max(run, Math.min(1, p * (ps.length - r))); out[i] = run; }); return out; }

const HERE = path.dirname(new URL(import.meta.url).pathname);
if (process.argv[1]?.endsWith('gold-qm-recent/study.mjs')) {
  const F = load(process.argv[2], Infinity, process.argv[3] || null).filter((b) => b.t >= U(2023, 0)), cells = [];
  for (const [h, l] of CHAINS) { const Ss = setups(K.resample(F, K.TF[h]), K.resample(F, K.TF[l]));
    for (const entry of ENTRIES) for (const exit of EXITS) { const c = { chain: `${h}>${l}`, entry, exit };
      for (const [p, [a, b]] of Object.entries(PERIODS)) c[p] = stats(stream(Ss, F, entry, exit, a, b), a, b);
      cells.push(c); } }
  const fin = pick(cells), ps = fin.map((c) => pOne(c.C.monthT)), hp = holm(ps);
  fin.forEach((c, i) => { c.p = +ps[i].toFixed(4); c.holm = +hp[i].toFixed(4); c.holds = c.C.n >= SELECT.cN && c.C.net > 0 && c.C.monthT >= SELECT.t && hp[i] < 0.05; });
  const held = fin.filter((c) => c.holds), r = { built: '2026-12-05', through: new Date(F[F.length - 1].t * 1000).toISOString().slice(0, 10),
    verdict: held.length ? 'PASS' : 'FAIL', passedD: cells.filter((c) => passesD(c.D)).length,
    finalists: fin.map((c) => ({ chain: c.chain, entry: c.entry, exit: c.exit, D: c.D, C: c.C, p: c.p, holm: c.holm, holds: c.holds })), cells };
  fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(r, null, 1) + '\n');
  console.log(r.verdict, 'passedD', r.passedD, 'through', r.through);
  for (const c of cells) console.log(c.chain, c.entry, String(c.exit).padEnd(3), 'D', c.D.n, c.D.net, c.D.monthT, 'sells', c.D.sells.n, c.D.sells.net, '| C', c.C.n, c.C.net, c.C.monthT, 'sells', c.C.sells.n, c.C.sells.net, passesD(c.D) ? '<- passes D' : '');
  for (const c of r.finalists) console.log('FINALIST', c.chain, c.entry, c.exit, 'C', c.C.n, c.C.net, c.C.monthT, 'holm', c.holm, c.holds ? 'HOLDS' : '');
}
