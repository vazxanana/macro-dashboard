// obsidian-room-chase: skip an Obsidian gold trade with no room to a fresh opposite H1 / H4 zone (R), a chased entry candle (C)
// or the previous day's extreme already taken (L). PREREGISTRATION.md (committed alone first) says what passes.
// Not named run.mjs: the imported obsidian-holdout/run.mjs starts itself for any file of that name.
// node research/edge/obsidian-room-chase/study.mjs <dir with xau-5m-2020-2024.json.gz and xau-5m-2025-2026.json.gz>
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { build, simulate4 } from '../auto-researcher/engine.mjs';
import { rules, setOf, COSTS, holm } from '../obsidian-holdout/run.mjs';
import { nights } from '../nas100-leads-exec/run.mjs';
import { summary, welch } from '../obsidian-h1-direction/run.mjs';
import { zones } from '../obsidian-m15-target/run.mjs';

const lastIdx = (a, t) => { let lo = 0, hi = a.length - 1, r = -1; while (lo <= hi) { const k = (lo + hi) >> 1; if (a[k] <= t) { r = k; lo = k + 1; } else hi = k - 1; } return r; };
export const dayKey = (t) => Math.floor((t + 7200) / 86400);   // trading days end at 22:00 UTC

// returns (t, side, fill, dist) => { R, C, L, skip }; only M5 candles closed by t are read
export function checker(m5) {
  const n = m5.length, t5 = m5.map((b) => b.t);
  // R: fresh opposite H1 / H4 zones; first M5 touch after ready
  const Zs = [];
  for (const sec of [3600, 14400]) { const B = build(m5, 300, sec);
    for (const z of zones(B)) { const ready = B[z.ready].t + sec; let k = lastIdx(t5, ready - 1) + 1;
      for (; k < n; k++) if (z.s > 0 ? m5[k].l <= z.hi : m5[k].h >= z.lo) break;
      Zs.push({ s: z.s, lo: z.lo, hi: z.hi, made: B[z.i].t, ready, touch: k, win: 480 * sec }); } }
  Zs.sort((a, b) => a.ready - b.ready); const zr = Zs.map((z) => z.ready), maxWin = 480 * 14400;
  // C: true range
  const tr = m5.map((b, i) => i ? Math.max(b.h - b.l, Math.abs(b.h - m5[i - 1].c), Math.abs(b.l - m5[i - 1].c)) : b.h - b.l);
  // L: previous trading day's high / low; first candle of each day beyond them
  const dk = t5.map(dayKey), days = [], st = new Map();
  for (let i = 0; i < n; i++) { let d = st.get(dk[i]); if (!d) { d = { h: -Infinity, l: Infinity, first: i }; st.set(dk[i], d); days.push(dk[i]); } d.h = Math.max(d.h, m5[i].h); d.l = Math.min(d.l, m5[i].l); }
  const below = new Map(), above = new Map();
  for (let a = 1; a < days.length; a++) { const p = st.get(days[a - 1]), d = st.get(days[a]); let fb = Infinity, fa = Infinity;
    for (let i = d.first; i < n && dk[i] === days[a]; i++) { if (fb === Infinity && m5[i].l < p.l) fb = i; if (fa === Infinity && m5[i].h > p.h) fa = i; }
    below.set(days[a], { lvl: p.l, at: fb }); above.set(days[a], { lvl: p.h, at: fa }); }
  return (t, side, fill, dist) => {
    const j = lastIdx(t5, t - 300); if (j < 15) return { R: false, C: false, L: false, skip: false };
    let R = false;
    for (let a = lastIdx(zr, t); a >= 0 && zr[a] > t - maxWin; a--) { const z = Zs[a];
      if (z.s !== -side || z.made < t - z.win || z.touch <= j) continue;
      if (side < 0 ? z.hi < fill && z.hi >= fill - dist : z.lo > fill && z.lo <= fill + dist) { R = true; break; } }
    let m = 0; for (let k = j - 14; k < j; k++) m += tr[k]; m /= 14;
    const C = m5[j].h - m5[j].l >= 2 * m && (m5[j].c - m5[j].o) * side > 0;
    const x = (side < 0 ? below : above).get(dayKey(t));
    const L = !!x && x.at <= j - 6 && (side < 0 ? fill <= x.lvl + 0.5 * dist : fill >= x.lvl - 0.5 * dist);
    return { R, C, L, skip: R || C || L };
  };
}

function obsidian(m5, k) {   // g1, g2, g3 on the holdout harness, every fill from 2021 to the end of the candles
  const set = setOf('xau', m5, null), C = COSTS.xau, out = [], FROMB = Date.UTC(2021, 0, 1) / 1000;
  for (const L of rules().filter((r) => ['g1', 'g2', 'g3'].includes(r.id))) { const D = set[L.g.tf]; let lo = 0; while (lo < D.n && D.t[lo] < FROMB) lo++;
    D.cost = C.fixed * k; D.costRel = 0;
    simulate4(set, L.g, lo, D.n, false, (x) => { const ts = D.t[x.fi], at = D.t[x.j] + D.sec, nn = nights(ts, at);
      const night = x.side > 0 ? C.finRelLong * D.o[x.fi] : C.finShort;
      out.push({ id: L.id, ts, side: x.side, fill: x.fill, dist: x.dist, net: x.R - k * nn * night / x.dist }); }); }
  return out;
}

const pNorm = (z) => { const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x);
  const e = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return 1 - e; };
export function twoProp(a, b) { const wa = a.filter((v) => v > 0).length, wb = b.filter((v) => v > 0).length, p = (wa + wb) / (a.length + b.length);
  return (wa / a.length - wb / b.length) / Math.sqrt(p * (1 - p) * (1 / a.length + 1 / b.length)); }

if (process.argv[1]?.endsWith('obsidian-room-chase/study.mjs')) {
  const dir = process.argv[2], rd = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, f))));
  const map = new Map(); for (const b of [...rd('xau-5m-2020-2024.json.gz'), ...rd('xau-5m-2025-2026.json.gz')]) map.set(b.t, b);
  const m5 = [...map.values()].sort((a, b) => a.t - b.t), chk = checker(m5);
  const HOLD = Date.UTC(2025, 0, 1) / 1000, MID = Date.UTC(2023, 0, 1) / 1000;
  const tag = (L) => L.map((t) => ({ ...t, ...chk(t.ts, t.side, t.fill, t.dist) }));
  const T = tag(obsidian(m5, 1)), B = T.filter((t) => t.ts < HOLD), Bsel = T.filter((t) => t.ts >= HOLD), B2 = tag(obsidian(m5, 2)).filter((t) => t.ts < HOLD);
  const K = (L, f = 'skip') => L.filter((t) => !t[f]), X = (L, f = 'skip') => L.filter((t) => t[f]), nets = (L) => L.map((t) => t.net);
  const pair = (L, f = 'skip') => ({ kept: summary(K(L, f)), skipped: summary(X(L, f)) });
  const w = welch(nets(K(B)), nets(X(B))), z = twoProp(nets(K(B)), nets(X(B)));
  const halves = [B.filter((t) => t.ts < MID), B.filter((t) => t.ts >= MID)].map((L) => pair(L)), sx = summary(X(B));
  const tests = { T1: w >= 2 && X(B).length >= 30, T2: halves.every((p) => p.kept.net > p.skipped.net), T3: sx.net < 0, T4: z >= 2 };
  const parts = ['R', 'C', 'L'].map((f) => { const wt = welch(nets(K(B, f)), nets(X(B, f)));
    return { id: f, ...pair(B, f), welchT: +wt.toFixed(3), winZ: +twoProp(nets(K(B, f)), nets(X(B, f))).toFixed(3), p: 2 * pNorm(wt) }; });
  const H = holm(parts.map((q) => ({ ...q }))); for (const q of parts) { const h = H.find((r) => r.id === q.id); q.p = +q.p.toFixed(4); q.holm = h.holm; }
  const r = { built: '2026-12-05', to: new Date(m5[m5.length - 1].t * 1000).toISOString().slice(0, 10), tested: '2021-2024',
    all: summary(B), kept: summary(K(B)), skipped: sx, shareSkipped: +(X(B).length / B.length).toFixed(3), welchT: +w.toFixed(3), winZ: +z.toFixed(3), halves,
    tests, verdict: tests.T1 && tests.T2 && tests.T3 && tests.T4 ? 'PASS' : 'FAIL', parts,
    perRule: ['g1', 'g2', 'g3'].map((id) => ({ id, ...pair(B.filter((t) => t.id === id)) })),
    sides: { buys: pair(B.filter((t) => t.side > 0)), sells: pair(B.filter((t) => t.side < 0)) },
    twiceCosts: pair(B2), selectionYears2025on: pair(Bsel) };
  fs.writeFileSync(new URL('./result.json', import.meta.url), JSON.stringify(r, null, 1) + '\n');
  console.log(JSON.stringify(r, null, 1));
}
