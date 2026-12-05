// elliott-ratios-recent: the Elliott Wave picture's ratios on gold and the Nasdaq 100, 2024 onwards (PREREGISTRATION.md,
// committed alone first). Paper research only.
//   node study.mjs <cache dir> <extra gold file>   -> result.json
import fs from 'node:fs'; import path from 'node:path';
import * as K from '../_lib/edgekit.mjs';
import { load as loadXau, pOne } from '../gold-robust-search/search.mjs';
import { load as loadNq } from '../nas100-recent-search/search.mjs';
import { FIN, nights } from '../../../council/fills.mjs';

const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const P = 3, WAIT = 48, HOLD = 240, BUF = 0.05, LEVELS = [0.382, 0.5, 0.618], EXT = 1.618;
export const TFS = ['15m', '1h'], MARKETS = ['xau', 'nas100'];
export const RULES = [{ id: 'W2-382-F', fam: 'W2-382', r: 0.382, tgt: 'F' }, { id: 'W2-382-2R', fam: 'W2-382', r: 0.382, tgt: 2 },
  { id: 'W2-618-F', fam: 'W2-618', r: 0.618, tgt: 'F' }, { id: 'W2-618-2R', fam: 'W2-618', r: 0.618, tgt: 2 },
  { id: 'W4-F', fam: 'W4', w4: true, tgt: 'F' }, { id: 'W4-2R', fam: 'W4', w4: true, tgt: 2 }];
export const SELECT = { n: 60, t: 2, sideN: 15, perMarket: 3, cN: 40 };
export const COST = { xau: (px) => 0.30, nas100: (px) => 2.7e-5 * px }, FINN = { xau: (px) => FIN.xau.long * px, nas100: () => 0.62 };

// swings on the line of closes, in "side space" x = s * close (s = -1 turns highs into lows): pivot highs only
export function pivotHighs(x, p = P) { const out = [];
  for (let i = p; i < x.length - p; i++) { let ok = true;
    for (let k = 1; k <= p && ok; k++) if (x[i - k] > x[i] || x[i + k] >= x[i]) ok = false;
    if (ok) out.push(i); }
  return out; }
// every wave-1 setup of one side on timeframe bars B (closed candles only). Levels returned in real prices.
export function waves(bars, s) {
  const x = bars.map((b) => s * b.c), ph = pivotHighs(x), out = [], n = x.length;
  const firstPivotFrom = (i) => { let a = 0, z = ph.length; while (a < z) { const m = (a + z) >> 1; if (ph[m] < i) a = m + 1; else z = m; } return a < ph.length ? ph[a] : -1; };
  let q = 0, last = -1;   // last confirmed swing high (index), consumed once broken
  for (let i = 0; i < n; i++) {
    while (q < ph.length && ph[q] + P <= i) last = ph[q++];
    if (last < 0 || !(x[i] > x[last])) continue;
    let a = last; for (let j = last; j <= i; j++) if (x[j] < x[a]) a = j;
    const brk = i, hiIdx = last; last = -1;
    const bi = firstPivotFrom(brk); if (bi < 0 || bi + P >= n) continue;
    let ok = true; for (let j = brk; j <= bi + P; j++) if (x[j] < x[a]) { ok = false; break; } if (!ok) continue;
    const A = x[a], Bx = x[bi], W = Bx - A, c0 = bi + P; if (!(W > 0)) continue;
    const S = { s, A: s * A, B: s * Bx, W, T0: bars[c0].e, close0: bars[c0].c, sec: bars[c0].e - bars[c0].t, hiIdx, w4: null };
    // wave 3: the first close beyond B before any close beyond A, within HOLD candles
    for (let j = c0 + 1; j < Math.min(n, c0 + 1 + HOLD); j++) { if (x[j] < A) break; if (x[j] > Bx) {
      let cI = bi; for (let k = bi; k <= j; k++) if (x[k] < x[cI]) cI = k; const Cx = x[cI];
      const di = firstPivotFrom(j); if (di < 0 || di + P >= n) break;
      let ok2 = true; for (let k = j; k <= di + P; k++) if (x[k] < Cx) { ok2 = false; break; }
      if (ok2) S.w4 = { C: s * Cx, D: s * x[di], T1: bars[di + P].e, close1: bars[di + P].c };
      break; } }
    out.push(S);
  }
  return out;
}
const idxAt = (F, t) => { let a = 0, z = F.length; while (a < z) { const m = (a + z) >> 1; if (F[m].t < t) a = m + 1; else z = m; } return a; };
const adv = (f, s) => (s > 0 ? f.l : f.h), fav = (f, s) => (s > 0 ? f.h : f.l), past = (p, lvl, s) => s * p <= s * lvl, beyond = (p, lvl, s) => s * p >= s * lvl;

// race from 5-minute index j: target (up) vs stop (down), stop first on a tie; null = unresolved by `until`
function race(F, j, s, up, down, until) {
  for (; j < F.length && F[j].t < until; j++) { const f = F[j]; if (past(adv(f, s), down, s)) return { up: false, t: f.t }; if (beyond(fav(f, s), up, s)) return { up: true, t: f.t }; }
  return null; }
// Part A: touches of a level before the break of `breakLvl`, then the race to `tgt(level)`
function touchRace(F, s, lvl, breakLvl, tgtDist, tPlace, close0, sec) {
  if (past(close0, lvl, s)) return { past: true };
  const end = tPlace + WAIT * sec;
  for (let j = idxAt(F, tPlace); j < F.length && F[j].t < end; j++) { const f = F[j];
    if (past(adv(f, s), lvl, s)) { const up = lvl + s * tgtDist, fair = Math.abs(lvl - breakLvl) / (Math.abs(lvl - breakLvl) + tgtDist);
      if (past(adv(f, s), breakLvl, s)) return { touch: true, res: false, fair };
      const r = race(F, j + 1, s, up, breakLvl, f.t + HOLD * sec); return { touch: true, res: r ? r.up : null, fair }; } }
  return { touch: false }; }

function walk(F, j0, s, stop, tp, until) {
  for (let j = j0; j < F.length; j++) { const f = F[j];
    if (f.t >= until) return { x: f.o, t: f.t, why: 'time' };
    if (past(f.o, stop, s)) return { x: f.o, t: f.t, why: 'stop' };
    if (beyond(f.o, tp, s)) return { x: f.o, t: f.t, why: 'target' };
    if (past(adv(f, s), stop, s)) return { x: stop, t: f.t, why: 'stop' };
    if (beyond(fav(f, s), tp, s)) return { x: tp, t: f.t, why: 'target' }; }
  return null; }
// one leg after the fill at 5-minute index jf: R before costs, cost R, financing R (k = 1)
function leg(F, jf, mk, s, e, risk, reward, sec) {
  const stop = e - s * risk, tp = e + s * reward, f = F[jf], ts = f.t;
  const w = past(adv(f, s), stop, s) ? { x: stop, t: ts, why: 'stop' } : walk(F, jf + 1, s, stop, tp, ts + HOLD * sec);
  if (!w) return null;
  return { ts, tx: w.t, side: s, why: w.why, rr: reward / risk, g: s * (w.x - e) / risk, c: COST[mk](e) / risk, f: s > 0 ? nights(ts, w.t + 300) * FINN[mk](e) / risk : 0 }; }
// one order: { skip } | { cancel: t } | { tr, pl } (pl = the side-flipped twin on the same fill)
export function order(F, mk, s, e, stop, tpF, tgt, tPlace, close0, sec) {
  const risk = s * (e - stop); if (!(risk >= 2 * COST[mk](e))) return { skip: 'risk' };
  if (past(close0, e, s)) return { skip: 'past' };
  const reward = tgt === 'F' ? s * (tpF - e) : tgt * risk, tp = e + s * reward; if (!(reward > 0)) return { skip: 'tp' };
  const end = tPlace + WAIT * sec;
  for (let j = idxAt(F, tPlace); j < F.length && F[j].t < end; j++) { const f = F[j];
    if (past(adv(f, s), e, s)) { const tr = leg(F, j, mk, s, e, risk, reward, sec), pl = leg(F, j, mk, -s, e, risk, reward, sec); return tr ? { tr, pl } : { cancel: f.t }; }
    if (beyond(fav(f, s), tp, s)) return { cancel: f.t }; }
  return { cancel: end }; }
export function stream(F, mk, setups, rule) {
  const out = []; let free = 0;
  const cand = rule.w4 ? setups.filter((S) => S.w4).map((S) => ({ S, t: S.w4.T1 })) : setups.map((S) => ({ S, t: S.T0 }));
  cand.sort((a, b) => a.t - b.t);
  for (const { S, t } of cand) { if (t < free) continue; const s = S.s; let o;
    if (rule.w4) { const { C, D, close1 } = S.w4, e = D - s * 0.382 * Math.abs(D - C); if (!(s * e > s * S.B)) continue;
      o = order(F, mk, s, e, S.B - s * BUF * S.W, e + s * S.W, rule.tgt, t, close1, S.sec); }
    else { const e = S.B - s * rule.r * S.W; o = order(F, mk, s, e, S.A - s * BUF * S.W, e + s * EXT * S.W, rule.tgt, t, S.close0, S.sec); }
    if (o.skip) continue; if (o.cancel) { free = o.cancel; continue; } free = o.tr.tx; out.push({ ...o.tr, pl: o.pl }); }
  return out; }

const r4 = (v) => (v == null || !Number.isFinite(v) ? null : Math.round(v * 1e4) / 1e4);
const netOf = (x, k) => x.g - k * (x.c + x.f);
export function stats(T, from, to, k = 1) {
  const n = T.length, m = new Map(), mean = (a) => (a.length ? a.reduce((s, x) => s + netOf(x, k), 0) / a.length : 0);
  for (const x of T) { const d = new Date(x.ts * 1000), kk = d.getUTCFullYear() * 12 + d.getUTCMonth(); m.set(kk, (m.get(kk) || 0) + netOf(x, k)); }
  const a = new Date(from * 1000), b = new Date((to - 1) * 1000), v = [];
  for (let kk = a.getUTCFullYear() * 12 + a.getUTCMonth(); kk <= b.getUTCFullYear() * 12 + b.getUTCMonth(); kk++) v.push(m.get(kk) || 0);
  const mu = v.reduce((s, x) => s + x, 0) / v.length, sd = Math.sqrt(v.reduce((s, x) => s + (x - mu) ** 2, 0) / (v.length - 1));
  const side = (q) => { const z = T.filter((x) => x.side === q); return { n: z.length, net: r4(mean(z)) }; };
  return { n, net: r4(mean(T)), gross: r4(n ? T.reduce((s, x) => s + x.g, 0) / n : 0), win: n ? r4(T.filter((x) => netOf(x, k) > 0).length / n) : 0,
    rr: r4(n ? T.reduce((s, x) => s + x.rr, 0) / n : 0), costR: r4(n ? T.reduce((s, x) => s + x.c + x.f, 0) / n : 0), monthT: sd > 0 ? r4(mu / (sd / Math.sqrt(v.length))) : 0,
    buys: side(1), sells: side(-1), exits: T.reduce((o, x) => ((o[x.why] = (o[x.why] || 0) + 1), o), {}) }; }
export const passesD = (d) => d.n >= SELECT.n && d.net > 0 && d.monthT >= SELECT.t && d.buys.n >= SELECT.sideN && d.sells.n >= SELECT.sideN && d.buys.net >= 0 && d.sells.net >= 0;
export function holm(ps) { const o = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]), out = new Array(ps.length); let run = 0;
  o.forEach(([p, i], r) => { run = Math.max(run, Math.min(1, p * (ps.length - r))); out[i] = run; }); return out; }
const q = (v, p) => { if (!v.length) return null; const a = [...v].sort((x, y) => x - y), i = (a.length - 1) * p, lo = Math.floor(i); return r4(a[lo] + (a[Math.min(lo + 1, a.length - 1)] - a[lo]) * (i - lo)); };

// Part A for one market and timeframe, setups with their placing time in [from, to)
export function partA(F, setups, from, to) {
  const S = setups.filter((x) => x.T0 >= from && x.T0 < to), lv = {};
  for (const r of LEVELS) { const z = { setups: S.length, past: 0, touch: 0, open: 0, hit: 0, miss: 0, fair: EXT ? r4((1 - r) / (1 - r + EXT)) : null };
    for (const x of S) { const lvl = x.B - x.s * r * x.W, o = touchRace(F, x.s, lvl, x.A, EXT * x.W, x.T0, x.close0, x.sec);
      if (o.past) z.past++; else if (o.touch) { z.touch++; if (o.res === true) z.hit++; else if (o.res === false) z.miss++; else z.open++; } }
    const placed = z.setups - z.past; z.touchShare = r4(placed ? z.touch / placed : null); z.hitShare = r4(z.hit + z.miss ? z.hit / (z.hit + z.miss) : null); lv[r] = z; }
  const W4 = S.filter((x) => x.w4), w = { withWave3: W4.length, overlap: 0, past: 0, touch: 0, open: 0, hit: 0, miss: 0, fairSum: 0 };
  for (const x of W4) { const { C, D, T1, close1 } = x.w4, lvl = D - x.s * 0.382 * Math.abs(D - C);
    if (!(x.s * lvl > x.s * x.B)) { w.overlap++; continue; }
    const o = touchRace(F, x.s, lvl, x.B, x.W, T1, close1, x.sec);
    if (o.past) w.past++; else if (o.touch) { w.touch++; if (o.res === true) { w.hit++; w.fairSum += o.fair; } else if (o.res === false) { w.miss++; w.fairSum += o.fair; } else w.open++; } }
  const placed4 = W4.length - w.overlap - w.past; w.touchShare = r4(placed4 ? w.touch / placed4 : null); w.hitShare = r4(w.hit + w.miss ? w.hit / (w.hit + w.miss) : null); w.fair = r4(w.hit + w.miss ? w.fairSum / (w.hit + w.miss) : null); delete w.fairSum;
  const depth = W4.map((x) => Math.abs(x.B - x.w4.C) / x.W), w3 = W4.map((x) => Math.abs(x.w4.D - x.w4.C) / x.W);
  const ratios = { wave3Share: r4(S.length ? W4.length / S.length : null), wave2Depth: [q(depth, 0.25), q(depth, 0.5), q(depth, 0.75)], wave3OverWave1: [q(w3, 0.25), q(w3, 0.5), q(w3, 0.75)],
    wave3Near1618: r4(w3.length ? w3.filter((v) => v >= 1.5 && v <= 1.75).length / w3.length : null), wave2Near618: r4(depth.length ? depth.filter((v) => v >= 0.55 && v <= 0.68).length / depth.length : null) };
  return { levels: lv, wave4: w, ratios }; }

const HERE = path.dirname(new URL(import.meta.url).pathname);
if (process.argv[1]?.endsWith('elliott-ratios-recent/study.mjs')) {
  const [, , dir, extra] = process.argv, warm = U(2019, 9), res = { built: '2026-12-05', partA: {}, streams: [] };
  for (const mk of MARKETS) {
    const F = (mk === 'xau' ? loadXau(dir, Infinity, extra || null) : loadNq(dir)).filter((b) => b.t >= warm), end = F[F.length - 1].t + 300;
    const PER = { D: [U(2024), U(2025, 6)], C: [U(2025, 6), end], before: [U(2020), U(2024)] };
    res.partA[mk] = { through: new Date((end - 300) * 1000).toISOString().slice(0, 10) };
    for (const tf of TFS) { const bars = K.resample(F, K.TF[tf]), setups = [...waves(bars, 1), ...waves(bars, -1)].sort((a, b) => a.T0 - b.T0);
      res.partA[mk][tf] = { recent: partA(F, setups, U(2024), end), before: partA(F, setups, U(2020), U(2024)) };
      for (const rule of RULES) { const T = stream(F, mk, setups, rule), cell = { mk, tf, rule: rule.id, fam: rule.fam };
        for (const [p, [a, b]] of Object.entries(PER)) { const z = T.filter((x) => x.ts >= a && x.ts < b); cell[p] = stats(z, a, b); cell[p + 'x2'] = stats(z, a, b, 2); cell[p + 'Placebo'] = stats(z.map((x) => x.pl).filter(Boolean), a, b); }
        res.streams.push(cell); console.error(mk, tf, rule.id, 'D', cell.D.n, cell.D.net, cell.D.monthT, '| C', cell.C.n, cell.C.net, cell.C.monthT); } }
  }
  const fin = []; for (const mk of MARKETS) { const seen = new Set();
    for (const c of res.streams.filter((c) => c.mk === mk && passesD(c.D)).sort((a, b) => b.D.monthT - a.D.monthT)) { if (seen.has(c.fam) || fin.filter((f) => f.mk === mk).length >= SELECT.perMarket) continue; seen.add(c.fam); fin.push(c); } }
  const ps = fin.map((c) => pOne(c.C.monthT)), hp = holm(ps);
  fin.forEach((c, i) => { c.p = r4(ps[i]); c.holm = r4(hp[i]); c.holds = c.C.n >= SELECT.cN && c.C.net > 0 && c.C.monthT >= SELECT.t && c.Cx2.net > 0 && hp[i] < 0.05; });
  res.passedD = res.streams.filter((c) => passesD(c.D)).length; res.placeboPassedD = res.streams.filter((c) => passesD(c.DPlacebo)).length;
  res.finalists = fin.map((c) => ({ mk: c.mk, tf: c.tf, rule: c.rule, p: c.p, holm: c.holm, holds: c.holds }));
  res.verdict = fin.some((c) => c.holds) ? 'PASS' : 'FAIL';
  fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(res, null, 1) + '\n');
  console.log(res.verdict, 'passedD', res.passedD, 'placeboPassedD', res.placeboPassedD, JSON.stringify(res.finalists));
}
