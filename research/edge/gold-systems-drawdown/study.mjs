// gold-systems-drawdown: levers that do not touch the entries (break-even, half off, daily / weekly loss stop, open caps, news
// hours) on the four gold systems and their combined book. PREREGISTRATION.md (committed alone first) says what passes.
//   node --max-old-space-size=6000 research/edge/gold-systems-drawdown/study.mjs <edge-data dir> <extra gold file>
// Entries come from each system's own study code (imported); this file only walks each trade again with or without a lever.
import fs from 'node:fs'; import path from 'node:path';
import { simulate4 } from '../auto-researcher/engine.mjs';
import { rules as obsRules, setOf as obsSetOf } from '../obsidian-holdout/run.mjs';
import { load, setOf as grsSetOf } from '../gold-robust-search/search.mjs';
import { G as BOS_G } from '../gold-bos-london-exec/orders.mjs';
import { trades as domTrades } from '../dom-gold-hourcost/run.mjs';
import * as GO from '../gold-vol-breakout-hourcost/original.mjs';
import { cpiDates, nfpDates, fomcDates } from '../announcement-premium/dates.mjs';
import { nights, FIN } from '../../../council/fills.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const COST = 0.30, FINL = FIN.xau.long;
export const P = { early: [U(2020), U(2024)], D: [U(2024), U(2025, 6)], C: [U(2025, 6), U(2027)] };
export const SYS = ['OBS', 'DOM', 'VB', 'BOS'];
const DOM_CAP = 2 * 86400, DOM_RR = 4;

// ─── walkers: the study's own order of checks, plus the levers. lev = { be: x | null, part: x | null } ───
// engine (simulate4): on the fill candle only the stop; then open through the stop, low / high through the stop, the target;
// time exit at the close of candle fi + hold.
export function walkEngine(D, x, hold, lev = {}) {
  const s = x.side, fill = x.fill, dist = x.dist, tgt = x.tgt; let stop = x.stop, armed = false, half = null, tHalf = null, ex = null, j = x.fi;
  const fav = (k) => (s > 0 ? D.h[k] : D.l[k]), beLvl = fill + s * COST, beAt = lev.be ? fill + s * lev.be * dist : null, pl = lev.part ? fill + s * lev.part * dist : null;
  if (s > 0 ? D.l[j] <= stop : D.h[j] >= stop) ex = stop;
  else {
    if (beAt != null && s * (fav(j) - beAt) >= 0) armed = true;
    for (j = x.fi + 1; j <= x.fi + hold && j < D.n; j++) {
      if (armed && s * (beLvl - stop) > 0) stop = beLvl;
      if (s * (D.o[j] - stop) <= 0) { ex = D.o[j]; break; }
      if (s > 0 ? D.l[j] <= stop : D.h[j] >= stop) { ex = stop; break; }
      if (pl != null && half == null && s * (fav(j) - pl) >= 0) { half = pl; tHalf = D.t[j] + D.sec; }
      if (tgt != null && s * (fav(j) - tgt) >= 0) { ex = tgt; break; }
      if (beAt != null && s * (fav(j) - beAt) >= 0) armed = true;
    }
  }
  if (ex == null) { j = Math.min(x.fi + hold, D.n - 1); ex = D.c[j]; }
  const exitT = D.t[Math.min(j, D.n - 1)] + D.sec;
  return { gross: half != null ? (0.5 * s * (half - fill) + 0.5 * s * (ex - fill)) / dist : (s * (ex - fill)) / dist, exitT, tHalf };
}
// DOM (dom-gold-hourcost walk, kind 4R): from the second candle a gap through the stop / target at the open; the low against the
// stop; from the second candle the high against the target; the 2-day limit at a candle's end
export function walkDom(M5, r, fi, lev = {}) {
  const s = r.side, fill = r.fill, risk = r.risk, tgt = fill + s * DOM_RR * risk, deadline = M5[fi].t + DOM_CAP;
  let stop = r.stop, armed = false, half = null, tHalf = null;
  const beLvl = fill + s * COST, beAt = lev.be ? fill + s * lev.be * risk : null, pl = lev.part ? fill + s * lev.part * risk : null;
  const out = (px, j) => ({ gross: half != null ? (0.5 * s * (half - fill) + 0.5 * s * (px - fill)) / risk : (s * (px - fill)) / risk, exitT: M5[j].e, tHalf });
  for (let j = fi; j < M5.length; j++) { const b = M5[j], first = j === fi;
    if (armed && s * (beLvl - stop) > 0) stop = beLvl;
    if (!first) { if (s * (b.o - stop) <= 0) return out(b.o, j); if (s * (b.o - tgt) >= 0) return out(b.o, j); }
    const low = s > 0 ? b.l : b.h, high = s > 0 ? b.h : b.l;
    if (s * (low - stop) <= 0) return out(stop, j);
    if (!first && pl != null && half == null && s * (high - pl) >= 0) { half = pl; tHalf = b.e; }
    if (!first && s * (high - tgt) >= 0) return out(tgt, j);
    if (beAt != null && s * (high - beAt) >= 0) armed = true;
    if (b.e >= deadline) return out(b.c, j);
  }
  return null;
}
// VB (original.mjs vbTrade / walk): the fill candle touching the stop = stopped; then the open beyond the stop, the low / high
// through it; out at the last candle's close before 21:00 UTC
export function walkVb(bars, i, x, lev = {}) {
  const s = x.side, fill = x.entry, r = x.r; let stop = x.stop, armed = false, half = null, tHalf = null;
  const fav = (b) => (s > 0 ? b.h : b.l), beLvl = fill + s * COST, beAt = lev.be ? fill + s * lev.be * r : null, pl = lev.part ? fill + s * lev.part * r : null;
  const out = (px, t) => ({ gross: half != null ? (0.5 * s * (half - fill) + 0.5 * s * (px - fill)) / r : (s * (px - fill)) / r, exitT: t, tHalf });
  if (s > 0 ? bars[i].l <= stop : bars[i].h >= stop) return out(stop, bars[i].t + 300);
  if (beAt != null && s * (fav(bars[i]) - beAt) >= 0) armed = true;
  for (let j = i + 1; j < bars.length; j++) { const b = bars[j];
    if (armed && s * (beLvl - stop) > 0) stop = beLvl;
    if (s * (b.o - stop) <= 0) return out(b.o, b.t + 300);
    if (s > 0 ? b.l <= stop : b.h >= stop) return out(stop, b.t + 300);
    if (pl != null && half == null && s * (fav(b) - pl) >= 0) { half = pl; tHalf = b.t + 300; }
    if (beAt != null && s * (fav(b) - beAt) >= 0) armed = true;
  }
  const b = bars.at(-1); return out(b.c, b.t + 300);
}

// ─── the trade lists ───
// each: { sys, ts, side, fill, dist, base: gross R from the study, run(lev) -> { gross, exitT, tHalf } }
function engineTrades(sys, set, g, from, hold) {
  const D = set[g.tf]; D.cost = COST; D.costRel = 0; let lo = 0; while (lo < D.n && D.t[lo] < from) lo++;
  const out = []; simulate4(set, g, lo, D.n, false, (x) => { const ts = D.t[x.fi]; if (ts < from) return;
    out.push({ sys, rule: g.tf + (g.rr ?? ''), ts, side: x.side, fill: x.fill, dist: x.dist, base: x.R + COST / x.dist, baseExit: D.t[x.j] + D.sec, run: (lev) => walkEngine(D, x, g.hold, lev) }); });
  return out;
}
export function obsTrades(m5) {
  const set = obsSetOf('xau', m5, null), out = [];
  for (const L of obsRules().filter((r) => ['g1', 'g2', 'g3'].includes(r.id))) for (const t of engineTrades('OBS', set, L.g, U(2021), L.g.hold)) out.push({ ...t, rule: L.id });
  return out;
}
export function bosTrades(m5) { return engineTrades('BOS', grsSetOf(m5), BOS_G, U(2020), BOS_G.hold).map((t) => ({ ...t, rule: 'bos' })); }
const firstAt = (B, t) => { let lo = 0, hi = B.length; while (lo < hi) { const m = (lo + hi) >> 1; if (B[m].t < t) lo = m + 1; else hi = m; } return lo; };
export function domList(m5) {
  const M5 = m5.map((b) => ({ ...b, e: b.t + 300 })), { rows } = domTrades(M5), out = [];
  for (const r of rows) { if (!r.ex['4R']) continue; const fi = firstAt(M5, r.t);
    out.push({ sys: 'DOM', rule: 'dom4', ts: r.t, side: r.side, fill: r.fill, dist: r.risk, base: r.ex['4R'].R, baseExit: r.ex['4R'].end, run: (lev) => walkDom(M5, r, fi, lev) }); }
  return out;
}
export function vbList(m5) {
  const rows = m5.map((b) => [b.t, b.o, b.h, b.l, b.c]), out = [];
  for (const d of GO.buildDays(rows)) { if (d.d0 < U(2020) || GO.daySkip(d)) continue;
    const x = GO.vbTrade(d.bars, { k: GO.TESTS.T1.k, sides: 'both', prevRange: d.prevRange, cost: 0 }); if (x.skip) continue;
    const i = d.bars.findIndex((b) => b.t === x.fillT), bars = d.bars;
    out.push({ sys: 'VB', rule: 'vb', ts: x.fillT, side: x.side, fill: x.entry, dist: x.r, base: x.R, baseExit: x.t, run: (lev) => walkVb(bars, i, x, lev) }); }
  return out;
}

// net R of one walked trade at k x the cost
export function netOf(t, w, k = 1) {
  let fin = 0; if (t.side > 0) { const nh = w.tHalf != null ? 0.5 * nights(t.ts, w.tHalf) + 0.5 * nights(t.ts, w.exitT) : nights(t.ts, w.exitT); fin = nh * FINL * t.fill / t.dist; }
  return w.gross - k * COST / t.dist - k * fin;
}

// ─── book levers (fill-time order; closed trades counted at their exit) ───
const dayOf = (t) => Math.floor(t / 86400), weekOf = (t) => Math.floor((t / 86400 + 3) / 7);   // weeks start Monday 00:00 UTC
const nyOff = (ymd) => { const y = +ymd.slice(0, 4), m2 = new Date(Date.UTC(y, 2, 1)).getUTCDay(), n1 = new Date(Date.UTC(y, 10, 1)).getUTCDay();
  const a = `${y}-03-${String(1 + ((7 - m2) % 7) + 7).padStart(2, '0')}`, b = `${y}-11-${String(1 + ((7 - n1) % 7)).padStart(2, '0')}`; return ymd >= a && ymd < b ? 4 : 5; };
export function newsWindows() { const W = [], at = (d, h, m) => Date.parse(d + 'T00:00:00Z') / 1000 + (h + nyOff(d)) * 3600 + m * 60;
  for (const o of [...cpiDates(), ...nfpDates()]) { const c = at(o.d, 8, 30); W.push([c - 1800, c + 3600]); }
  for (const d of fomcDates()) { const c = at(d, 14, 0); W.push([c - 1800, c + 3600]); }
  return W.sort((a, b) => a[0] - b[0]); }
let NEWS = null; const inNews = (t) => { let lo = 0, hi = NEWS.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (NEWS[m][1] < t) lo = m + 1; else if (NEWS[m][0] > t) hi = m - 1; else return true; } return false; };
class Heap { constructor() { this.a = []; } push(x) { const a = this.a; a.push(x); let i = a.length - 1; while (i) { const p = (i - 1) >> 1; if (a[p].exitT <= a[i].exitT) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  peek() { return this.a[0]; } pop() { const a = this.a, top = a[0], last = a.pop(); if (a.length) { a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && a[l].exitT < a[m].exitT) m = l; if (r < a.length && a[r].exitT < a[m].exitT) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } } return top; } get size() { return this.a.length; } }
// L: [{ ts, exitT, side, net, w }] sorted by ts; lever { kind, x } -> the kept trades
export function applyBook(L, lev) {
  if (!lev || lev.kind === 'none') return L;
  const H = new Heap(), dayAcc = new Map(), weekAcc = new Map(), kept = []; let open = 0, openSide = { 1: 0, '-1': 0 };
  for (const t of L) {
    while (H.size && H.peek().exitT <= t.ts) { const c = H.pop(); const r = c.net * c.w; dayAcc.set(dayOf(c.exitT), (dayAcc.get(dayOf(c.exitT)) || 0) + r); weekAcc.set(weekOf(c.exitT), (weekAcc.get(weekOf(c.exitT)) || 0) + r); open--; openSide[c.side]--; }
    let skip = false;
    if (lev.kind === 'DAY') skip = (dayAcc.get(dayOf(t.ts)) || 0) <= -lev.x;
    else if (lev.kind === 'WEEK') skip = (weekAcc.get(weekOf(t.ts)) || 0) <= -lev.x;
    else if (lev.kind === 'OPEN') skip = open >= lev.x;
    else if (lev.kind === 'SIDE') skip = openSide[t.side] >= lev.x;
    else if (lev.kind === 'NEWS') skip = inNews(t.ts);
    if (skip) continue;
    kept.push(t); H.push(t); open++; openSide[t.side]++;
  }
  return kept;
}

// ─── measures ───
const ym = (t) => { const d = new Date(t * 1000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
export function measure(L, [a, b], key = 'net') {
  const T = L.filter((t) => t.ts >= a && t.ts < b); if (!T.length) return { n: 0 };
  const end = Math.min(b, Math.max(...T.map((t) => t.ts)) + 1), m = new Map(); let tot = 0;
  for (const t of T) { const r = t[key] * t.w; tot += r; m.set(ym(t.ts), (m.get(ym(t.ts)) || 0) + r); }
  const v = []; for (let k = ym(a); k <= ym(end - 1); k++) v.push(m.get(k) || 0);
  const mu = v.reduce((s, x) => s + x, 0) / v.length, sd = Math.sqrt(v.reduce((s, x) => s + (x - mu) ** 2, 0) / (v.length - 1));
  const E = [...T].sort((p, q) => p.exitT - q.exitT); let eq = 0, pk = 0, dd = 0, run = 0, streak = 0;
  for (const t of E) { eq += t[key] * t.w; pk = Math.max(pk, eq); dd = Math.max(dd, pk - eq); if (t[key] < 0) { run++; streak = Math.max(streak, run); } else run = 0; }
  const side = (s) => { const q = T.filter((t) => t.side === s); return { n: q.length, net: q.length ? +(q.reduce((z, t) => z + t[key], 0) / q.length).toFixed(4) : null }; };
  return { n: T.length, net: +(T.reduce((z, t) => z + t[key], 0) / T.length).toFixed(4), total: +tot.toFixed(2), monthT: sd > 0 ? +(mu / (sd / Math.sqrt(v.length))).toFixed(2) : 0,
    maxDD: +dd.toFixed(2), streak, worstMonth: +Math.min(...v).toFixed(2), score: +(tot / Math.max(dd, 1e-9)).toFixed(3), buys: side(1), sells: side(-1) };
}
// score of a list of month groups taken in a given order
function scoreSeq(groups) { let eq = 0, pk = 0, dd = 0, tot = 0; for (const g of groups) for (const t of g) { const r = t.net * t.w; eq += r; tot += r; pk = Math.max(pk, eq); dd = Math.max(dd, pk - eq); } return tot / Math.max(dd, 1e-9); }
const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; };
const inP = (L, [a, b]) => L.filter((t) => t.ts >= a && t.ts < b);
const byMonth = (L) => { const m = new Map(); for (const t of [...L].sort((p, q) => p.exitT - q.exitT)) { const k = ym(t.ts); if (!m.has(k)) m.set(k, []); m.get(k).push(t); } return m; };
// paired month bootstrap on C: p = share of draws with score after <= score before
export function bootP(before, after, per, draws = 2000, seed = 7) {
  const A = byMonth(inP(before, per)), B = byMonth(inP(after, per)), keys = [...new Set([...A.keys(), ...B.keys()])].sort((a, b) => a - b), r = rng(seed); let worse = 0;
  for (let d = 0; d < draws; d++) { const ks = keys.map(() => keys[Math.floor(r() * keys.length)]); if (scoreSeq(ks.map((k) => B.get(k) || [])) <= scoreSeq(ks.map((k) => A.get(k) || []))) worse++; }
  return worse / draws;
}
// random-skip twins on C: the same number of C trades dropped at random
export function twinP(before, after, per, seeds = 500) {
  const Bc = inP(before, per), m = Bc.length - inP(after, per).length, score = measure(after, per).score, r = rng(11); let ge = 0;
  const E = [...Bc].sort((p, q) => p.exitT - q.exitT);
  for (let s = 0; s < seeds; s++) { const drop = new Set(); while (drop.size < m) drop.add(Math.floor(r() * E.length));
    let eq = 0, pk = 0, dd = 0, tot = 0; E.forEach((t, k) => { if (drop.has(k)) return; const x = t.net * t.w; eq += x; tot += x; pk = Math.max(pk, eq); dd = Math.max(dd, pk - eq); });
    if (tot / Math.max(dd, 1e-9) >= score) ge++; }
  return { p: ge / seeds, dropped: m };
}
export function holm(ps) { const o = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]), out = new Array(ps.length); let run = 0;
  o.forEach(([p, i], k) => { run = Math.max(run, Math.min(1, p * (ps.length - k))); out[i] = run; }); return out; }

// ─── described: overlap and risk per trade ───
function weekly(L, [a, b]) { const m = new Map(); for (const t of inP(L, [a, b])) m.set(weekOf(t.ts), (m.get(weekOf(t.ts)) || 0) + t.net); const out = []; for (let k = weekOf(a); k < weekOf(b); k++) out.push(m.get(k) || 0); return out; }
const corr = (x, y) => { const n = x.length, mx = x.reduce((s, v) => s + v, 0) / n, my = y.reduce((s, v) => s + v, 0) / n; let a = 0, b = 0, c = 0; for (let i = 0; i < n; i++) { a += (x[i] - mx) * (y[i] - my); b += (x[i] - mx) ** 2; c += (y[i] - my) ** 2; } return a / Math.sqrt(b * c); };
export function riskMC(L, per, risks, paths = 5000, seed = 3) {
  const M = [...byMonth(inP(L, per)).values()], r = rng(seed), out = {};
  for (const rk of risks) { const dds = [];
    for (let p = 0; p < paths; p++) { let eq = 1, pk = 1, dd = 0; for (let m = 0; m < 12; m++) for (const t of M[Math.floor(r() * M.length)]) { eq *= Math.max(0, 1 + rk * t.net * t.w); pk = Math.max(pk, eq); dd = Math.max(dd, 1 - eq / pk); } dds.push(dd); }
    dds.sort((a, b) => a - b); out[rk] = { medDD: +dds[paths >> 1].toFixed(3), p95DD: +dds[Math.floor(paths * 0.95)].toFixed(3), p20: +(dds.filter((d) => d >= 0.2).length / paths).toFixed(3), p50: +(dds.filter((d) => d >= 0.5).length / paths).toFixed(3) }; }
  return out;
}

// ─── run ───
export const GRID = { BE: [1, 1.5, 2], PART: [1, 1.5], DAY: [2, 3, 4], WEEK: [4, 6, 8], OPEN: [1, 2, 3], SIDE: [1, 2], NEWS: [1] };
const TGT = { OBS: 2, DOM: 4, VB: Infinity, BOS: 2 };   // the lowest target of the book (g2's 2R for OBS); x must be below it
if (process.argv[1]?.endsWith('gold-systems-drawdown/study.mjs')) {
  const t0 = Date.now(), m5 = load(process.argv[2], Infinity, process.argv[3] || null).filter((b) => b.t >= U(2019, 3));
  NEWS = newsWindows();
  const raw = { OBS: obsTrades(m5), BOS: bosTrades(m5), VB: vbList(m5) }; console.error('engine lists', Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, v.length])), (Date.now() - t0) / 1000);
  raw.DOM = domList(m5); console.error('dom', raw.DOM.length, (Date.now() - t0) / 1000);
  // gate: the walker with no lever gives every trade's study R
  const gate = {}; for (const s of SYS) { let bad = 0, worst = 0; for (const t of raw[s]) { const w = t.run({}); const d = Math.abs(w.gross - t.base); if (d > 1e-9) bad++; worst = Math.max(worst, d); } gate[s] = { n: raw[s].length, mismatch: bad, worst }; }
  console.error('gate', JSON.stringify(gate)); if (SYS.some((s) => gate[s].mismatch)) { fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify({ stopped: 'gate', gate }, null, 1)); process.exit(1); }
  // a trade list under an exit lever, with net and net at 2x cost
  const listOf = (s, lev = {}, w = 1) => raw[s].map((t) => { const x = t.run(lev); return { sys: s, rule: t.rule, ts: t.ts, side: t.side, exitT: x.exitT, net: netOf(t, x, 1), net2: netOf(t, x, 2), w }; }).sort((a, b) => a.ts - b.ts);
  const base = Object.fromEntries(SYS.map((s) => [s, listOf(s)]));
  // BOOK weights: 1 / monthly SD of net R on D, scaled to sum to 4
  const msd = (L) => { const m = new Map(); for (const t of inP(L, P.D)) m.set(ym(t.ts), (m.get(ym(t.ts)) || 0) + t.net); const v = []; for (let k = ym(P.D[0]); k < ym(P.D[1]); k++) v.push(m.get(k) || 0); const mu = v.reduce((a, b) => a + b, 0) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - mu) ** 2, 0) / (v.length - 1)); };
  const inv = Object.fromEntries(SYS.map((s) => [s, 1 / msd(base[s])])), sumInv = SYS.reduce((a, s) => a + inv[s], 0), W = Object.fromEntries(SYS.map((s) => [s, +(4 * inv[s] / sumInv).toFixed(4)]));
  const bookOf = (lists) => SYS.flatMap((s) => lists[s].map((t) => ({ ...t, w: W[s] }))).sort((a, b) => a.ts - b.ts);
  base.BOOK = bookOf(base);
  const two = (L) => L.map((t) => ({ ...t, net: t.net2 }));
  const full = (L) => ({ early: measure(L, P.early), D: measure(L, P.D), C: measure(L, P.C), C2x: measure(two(L), P.C), D2x: measure(two(L), P.D) });
  const baseline = Object.fromEntries([...SYS, 'BOOK'].map((s) => [s, full(base[s])]));
  // levers: choose on D, gate on D
  const cand = [];
  for (const b of [...SYS, 'BOOK']) for (const [kind, xs] of Object.entries(GRID)) {
    const exit = kind === 'BE' || kind === 'PART'; if (exit && b === 'BOOK') continue;
    const vars = [];
    for (const x of xs) { if (exit && !(x < TGT[b])) continue;
      const L = exit ? listOf(b, kind === 'BE' ? { be: x } : { part: x }) : applyBook(base[b], { kind, x });
      const d = measure(L, P.D), changed = exit ? true : inP(L, P.D).length !== inP(base[b], P.D).length;
      vars.push({ x, L, D: d, changed }); }
    const live = vars.filter((v) => v.changed && v.D.n); if (!live.length) { cand.push({ book: b, lever: kind, noEffect: true }); continue; }
    const best = live.sort((p, q) => q.D.score - p.D.score)[0], bd = baseline[b].D;
    const toC = bd.total > 0 && best.D.score >= 1.2 * bd.score && best.D.monthT >= bd.monthT;
    cand.push({ book: b, lever: kind, exit, x: best.x, L: best.L, grid: vars.map((v) => ({ x: v.x, D: { n: v.D.n, net: v.D.net, total: v.D.total, maxDD: v.D.maxDD, score: v.D.score, monthT: v.D.monthT } })), toC, ...full(best.L) });
  }
  // test on C
  const tests = cand.filter((c) => c.toC);
  for (const c of tests) { const bL = base[c.book];
    c.pBoot = bootP(bL, c.L, P.C); if (!c.exit) { const tw = twinP(bL, c.L, P.C); c.pTwin = tw.p; c.droppedC = tw.dropped; }
    c.p = Math.max(c.pBoot, c.pTwin ?? 0); }
  const hp = holm(tests.map((c) => c.p)); tests.forEach((c, i) => { const bc = baseline[c.book].C; c.holm = +hp[i].toFixed(4);
    c.bar = { scoreUp: bc.total > 0 && c.C.score >= 1.2 * bc.score, monthT: c.C.monthT >= bc.monthT, holm: c.holm < 0.05 }; c.holds = c.bar.scoreUp && c.bar.monthT && c.bar.holm; });
  // described
  const W21 = [U(2021), P.C[1]], wk = Object.fromEntries(SYS.map((s) => [s, weekly(base[s], [U(2021), U(2026, 10, 23)])]));
  const corrM = {}, worstShare = {}; for (const a of SYS) { corrM[a] = {}; worstShare[a] = {}; const qa = [...wk[a]].sort((x, y) => x - y)[Math.floor(wk[a].length * 0.1)];
    for (const b of SYS) { corrM[a][b] = +corr(wk[a], wk[b]).toFixed(3); if (a === b) continue; const qb = [...wk[b]].sort((x, y) => x - y)[Math.floor(wk[b].length * 0.1)];
      const idx = wk[a].map((v, i) => (v <= qa ? i : -1)).filter((i) => i >= 0); worstShare[a][b] = +(idx.filter((i) => wk[b][i] <= qb).length / idx.length).toFixed(3); } }
  const sumParts = Object.fromEntries(['D', 'C'].map((p) => [p, +SYS.reduce((z, s) => z + measure(base[s].map((t) => ({ ...t, w: W[s] })), P[p]).maxDD, 0).toFixed(2)]));
  const RISKS = [0.0025, 0.005, 0.01, 0.02, 0.025], risk = {};
  for (const b of [...SYS, 'BOOK']) risk[b] = { recent: riskMC(base[b], [U(2024), P.C[1]], RISKS), early: riskMC(base[b], [U(2021), U(2024)], RISKS) };
  const strip = (c) => { const { L, ...rest } = c; return rest; };
  const held = tests.filter((c) => c.holds);
  const res = { study: 'gold-systems-drawdown', built: '2026-12-05', dataEnd: new Date(m5.at(-1).t * 1000).toISOString(), periods: P, gate, weights: W,
    verdict: held.length ? 'PASS' : 'FAIL', held: held.map((c) => `${c.book} ${c.lever} ${c.x}`), baseline, levers: cand.map(strip), tested: tests.length,
    overlap: { weeklyCorr: corrM, worstWeeksShared: worstShare, bookMaxDD: { D: baseline.BOOK.D.maxDD, C: baseline.BOOK.C.maxDD }, sumOfPartsMaxDD: sumParts },
    riskPerTrade: risk, news: NEWS.length, seconds: (Date.now() - t0) / 1000 };
  fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(res, null, 1) + '\n');
  console.log(JSON.stringify({ verdict: res.verdict, held: res.held, gate, W, tested: tests.map((c) => [c.book, c.lever, c.x, c.C.score, baseline[c.book].C.score, c.C.monthT, baseline[c.book].C.monthT, c.pBoot, c.pTwin, c.holm, c.holds]) }, null, 1));
}
