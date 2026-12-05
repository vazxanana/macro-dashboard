// gold-fvg-fails: the owner's "price coming from an FVG normally fails", two readings (PREREGISTRATION.md, committed alone first).
// A: the respect trade at the first return into an M15 FVG (does it lose before costs?). B: the zone trade at the first touch of a
// fresh H1 / H4 engulf zone, after a push that left M15 FVGs against the zone vs a quiet arrival.
// Not named run.mjs: the imported obsidian-holdout/run.mjs starts itself for any file of that name.
// node research/edge/gold-fvg-fails/study.mjs <dir with xau-5m-2020-2024.json.gz and xau-5m-2025-2026.json.gz>
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { build } from '../auto-researcher/engine.mjs';
import { COSTS } from '../obsidian-holdout/run.mjs';
import { nights } from '../nas100-leads-exec/run.mjs';
import { summary, welch } from '../obsidian-h1-direction/run.mjs';
import { zones } from '../obsidian-m15-target/run.mjs';

export const FROM = Date.UTC(2020, 6, 1) / 1000, SPLIT = Date.UTC(2024, 0, 1) / 1000, COST = 0.30;
const lastIdx = (a, t) => { let lo = 0, hi = a.length - 1, r = -1; while (lo <= hi) { const k = (lo + hi) >> 1; if (a[k] <= t) { r = k; lo = k + 1; } else hi = k - 1; } return r; };
export function atr(B, n = 14) { const out = new Float64Array(B.length); let s = 0; const tr = B.map((b, i) => i ? Math.max(b.h - b.l, Math.abs(b.h - B[i - 1].c), Math.abs(b.l - B[i - 1].c)) : b.h - b.l);
  for (let i = 0; i < B.length; i++) { s += tr[i]; if (i >= n) s -= tr[i - n]; out[i] = s / Math.min(i + 1, n); } return out; }
// FVGs of a frame: { i, end (close time of i), s (+1 up / -1 down), top, bot }
export function fvgs(B, sec) { const A = atr(B), out = [];
  for (let i = 2; i < B.length; i++) { const a = B[i - 2], c = B[i];
    if (c.l > a.h && c.l - a.h >= 0.2 * A[i]) out.push({ i, end: c.t + sec, s: 1, top: c.l, bot: a.h });
    if (c.h < a.l && a.l - c.h >= 0.2 * A[i]) out.push({ i, end: c.t + sec, s: -1, top: a.l, bot: c.h }); }
  return out; }
// one trade from M5 candle j (the fill candle): stop / target on highs and lows, both in a candle = stop, 24 h cap; the fill candle checks the stop only
export function run(m5, j, side, fill, stop, tgt, k = 1) {
  const dist = (fill - stop) * side, t0 = m5[j].t; let x = j, exit = null;
  for (; x < m5.length && m5[x].t + 300 <= t0 + 86400; x++) { const b = m5[x];
    if (side > 0 ? b.l <= stop : b.h >= stop) { exit = stop; break; }
    if (x > j && (side > 0 ? b.h >= tgt : b.l <= tgt)) { exit = tgt; break; } }
  const how = exit == null ? 'time' : exit === stop ? 'stop' : 'target';
  if (exit == null) { x = Math.min(x, m5.length) - 1; exit = m5[x].c; }
  const gross = (exit - fill) * side / dist, n = nights(t0, m5[x].t + 300), fin = side > 0 ? COSTS.xau.finRelLong * fill : COSTS.xau.finShort;
  return { ts: t0, side, gross, net: gross - k * (COST + n * fin) / dist, how, dist };
}

export function readingA(m5, sec = 900, k = 1) {
  const B = build(m5, 300, sec), F = fvgs(B, sec), t5 = m5.map((b) => b.t), out = [];
  for (const g of F) { if (g.end < FROM) continue;
    const j0 = lastIdx(t5, g.end - 1) + 1, lim = g.end + 86400; let ext = g.s > 0 ? Math.max(B[g.i - 1].h, B[g.i].h) : Math.min(B[g.i - 1].l, B[g.i].l), j = j0;
    for (; j < m5.length && t5[j] < lim; j++) { const b = m5[j]; if (g.s > 0 ? b.l <= g.top : b.h >= g.bot) break; ext = g.s > 0 ? Math.max(ext, b.h) : Math.min(ext, b.l); }
    if (j >= m5.length || t5[j] >= lim) continue;
    const fill = g.s > 0 ? Math.min(g.top, m5[j].o) : Math.max(g.bot, m5[j].o), stop = g.s > 0 ? g.bot - COST : g.top + COST, dist = (fill - stop) * g.s;
    if (!(dist > 0) || (ext - fill) * g.s < dist) continue;
    out.push(run(m5, j, g.s, fill, stop, ext, k)); }
  return out;
}

export function readingB(m5, k = 1) {
  const M15 = build(m5, 300, 900), F = fvgs(M15, 900).sort((a, b) => a.end - b.end), fe = F.map((g) => g.end), t5 = m5.map((b) => b.t), out = [];
  for (const [tf, sec] of [['H1', 3600], ['H4', 14400]]) { const B = build(m5, 300, sec), A = atr(B), Z = zones(B);
    for (const z of Z) { const ready = B[z.ready].t + sec; if (ready < FROM) continue;
      let j = lastIdx(t5, ready - 1) + 1; const lim = ready + 480 * sec;
      for (; j < m5.length && t5[j] < lim; j++) if (z.s > 0 ? m5[j].l <= z.hi : m5[j].h >= z.lo) break;
      if (j >= m5.length || t5[j] >= lim) continue;
      const side = z.s, fill = side > 0 ? Math.min(z.hi, m5[j].o) : Math.max(z.lo, m5[j].o), stop = side > 0 ? z.lo - COST : z.hi + COST, dist = (fill - stop) * side;
      if (!(dist > 0)) continue;
      const tall = dist > 3 * A[z.ready], t = t5[j];
      let nf = 0; for (let a = lastIdx(fe, t); a >= 0 && fe[a] > t - 8 * 900; a--) if (F[a].s === -side) nf++;
      out.push({ ...run(m5, j, side, fill, stop, fill + side * 2 * dist, k), tf, fvg: nf > 0, tall }); } }
  return out;
}

if (process.argv[1]?.endsWith('gold-fvg-fails/study.mjs')) {
  const dir = process.argv[2], rd = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, f))));
  const map = new Map(); for (const b of [...rd('xau-5m-2020-2024.json.gz'), ...rd('xau-5m-2025-2026.json.gz')]) map.set(b.t, b);
  const m5 = [...map.values()].sort((a, b) => a.t - b.t);
  const IS = (L) => L.filter((t) => t.ts < SPLIT), OOS = (L) => L.filter((t) => t.ts >= SPLIT), G = (L) => L.map((t) => ({ ts: t.ts, net: t.gross }));
  const rate = (L, h) => L.length ? +(L.filter((t) => t.how === h).length / L.length).toFixed(3) : null;
  // A
  const A = readingA(m5), A1h = readingA(m5, 3600);
  const gi = summary(G(IS(A))), go = summary(G(OOS(A)));
  const testsA = { A1: gi.net < 0 && gi.monthT <= -2, A2: go.net < 0 && go.monthT <= -2 };
  const rA = { trades: A.length, grossInSample: gi, grossOutOfSample: go, gross: summary(G(A)), net: summary(A), stopRate: rate(A, 'stop'), targetRate: rate(A, 'target'),
    buys: summary(G(A.filter((t) => t.side > 0))), sells: summary(G(A.filter((t) => t.side < 0))), h1Gross: summary(G(A1h)), h1Net: summary(A1h),
    tests: testsA, verdict: testsA.A1 && testsA.A2 ? 'HOLDS' : 'DOES NOT HOLD' };
  // B
  const Ball = readingB(m5), B2 = readingB(m5, 2).filter((t) => !t.tall), Bk = Ball.filter((t) => !t.tall), Fv = Bk.filter((t) => t.fvg), Q = Bk.filter((t) => !t.fvg);
  const w = welch(Fv.map((t) => t.net), Q.map((t) => t.net)), sf = summary(Fv);
  const testsB = { B1: w >= 2, B2: [IS, OOS].every((P) => summary(P(Fv)).net > summary(P(Q)).net), B3: sf.net > 0 && sf.monthT >= 2 };
  const grp = (L) => ({ all: summary(L), inSample: summary(IS(L)), outOfSample: summary(OOS(L)), holdRate: rate(L, 'target'), gross: summary(G(L)) });
  const rB = { trades: Bk.length, leftOutTall: Ball.length - Bk.length, fvgArrival: grp(Fv), quietArrival: grp(Q), welchT: +w.toFixed(3),
    h1: { fvg: summary(Fv.filter((t) => t.tf === 'H1')), quiet: summary(Q.filter((t) => t.tf === 'H1')) }, h4: { fvg: summary(Fv.filter((t) => t.tf === 'H4')), quiet: summary(Q.filter((t) => t.tf === 'H4')) },
    twiceCosts: { fvg: summary(B2.filter((t) => t.fvg)), quiet: summary(B2.filter((t) => !t.fvg)) },
    // added after the run, not part of the verdict: the trades overlap, so the difference is also read month by month and year by year
    monthPaired: (() => { const M = {}; for (const t of Bk) { const k = new Date(t.ts * 1000).toISOString().slice(0, 7); M[k] ??= { f: [], q: [] }; (t.fvg ? M[k].f : M[k].q).push(t.net); }
      const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length, d = Object.values(M).filter((m) => m.f.length && m.q.length).map((m) => mean(m.f) - mean(m.q)), md = mean(d);
      const sd = Math.sqrt(d.reduce((s, x) => s + (x - md) ** 2, 0) / (d.length - 1));
      return { months: d.length, meanDiff: +md.toFixed(4), t: +(md / (sd / Math.sqrt(d.length))).toFixed(2), fvgBetter: d.filter((x) => x > 0).length }; })(),
    byYear: [2020, 2021, 2022, 2023, 2024, 2025, 2026].map((y) => { const L = Bk.filter((t) => new Date(t.ts * 1000).getUTCFullYear() === y);
      return { year: y, fvg: summary(L.filter((t) => t.fvg)), quiet: summary(L.filter((t) => !t.fvg)) }; }),
    tests: testsB, verdict: testsB.B1 && testsB.B2 && testsB.B3 ? 'HOLDS' : 'DOES NOT HOLD' };
  const r = { built: '2026-12-05', from: '2020-07-01', split: '2024-01-01', to: new Date(m5[m5.length - 1].t * 1000).toISOString().slice(0, 10), readingA: rA, readingB: rB };
  fs.writeFileSync(new URL('./result.json', import.meta.url), JSON.stringify(r, null, 1) + '\n');
  console.log(JSON.stringify(r, null, 1));
}
