// m15-move-gold: the owner's small trade on gold, a new M15 move entered on the M5 and aimed at the move's own target, split by
// the H4 read at entry. PREREGISTRATION.md (committed alone first) says what passes. Not named run.mjs: the imported
// obsidian-holdout/run.mjs starts itself for any file of that name.
// node research/edge/m15-move-gold/study.mjs <dir with xau-5m-2020-2024.json.gz and xau-5m-2025-2026.json.gz>
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { build } from '../auto-researcher/engine.mjs';
import { COSTS } from '../obsidian-holdout/run.mjs';
import { nights } from '../nas100-leads-exec/run.mjs';
import { summary, welch } from '../obsidian-h1-direction/run.mjs';
import { moves, swings } from '../obsidian-tf-chain/run.mjs';
import { zones } from '../obsidian-m15-target/run.mjs';

export const FROM = Date.UTC(2020, 6, 1) / 1000, SPLIT = Date.UTC(2024, 0, 1) / 1000, COST = 0.30;
const lastIdx = (ends, t) => { let lo = 0, hi = ends.length - 1, r = -1; while (lo <= hi) { const k = (lo + hi) >> 1; if (ends[k] <= t) { r = k; lo = k + 1; } else hi = k - 1; } return r; };
const readAt = (F, t) => { const i = lastIdx(F.e, t); return i < 0 ? 0 : F.mv[i]; };
const frame = (m5, sec) => { const B = build(m5, 300, sec), c = B.map((b) => b.c); return { B, c, e: B.map((b) => b.t + sec), mv: moves(c) }; };

// every candidate (one per M15 move) with its trade when the target is >= 1R; k = cost multiple
export function candidates(m5, k = 1) {
  const M15 = frame(m5, 900), H1 = frame(m5, 3600), H4 = frame(m5, 14400), Z = zones(M15.B), sw = swings(M15.c);
  const t5 = m5.map((b) => b.t), mv5 = moves(m5.map((b) => b.c)), zi = Z.map((z) => z.i), swAt = sw.map((s) => s.at), out = [];
  for (let i = 1; i < M15.B.length; i++) {
    const d = M15.mv[i]; if (!d || !M15.mv[i - 1] || d === M15.mv[i - 1]) continue;
    const ts = M15.e[i]; if (ts < FROM) continue;
    let end = ts + 32 * 900; for (let q = i + 1; q < M15.B.length && M15.e[q] <= end; q++) if (M15.mv[q] !== d) { end = M15.e[q]; break; }
    let j = lastIdx(t5, ts - 1) + 1, pb = -1, ent = -1;   // first M5 candle opening at or after the M15 close
    for (; j < m5.length && t5[j] + 300 <= end; j++) { if (pb < 0 && mv5[j] === -d) pb = j; else if (pb >= 0 && mv5[j] === d) { ent = j; break; } }
    if (ent < 0 || ent + 1 >= m5.length) continue;
    let head = d < 0 ? -Infinity : Infinity; for (let q = pb; q <= ent; q++) head = d < 0 ? Math.max(head, m5[q].h) : Math.min(head, m5[q].l);
    const fi = ent + 1, fill = m5[fi].o, fT = t5[fi], stop = head - d * COST, dist = (fill - stop) * d; if (!(dist > 0)) continue;
    const h = lastIdx(M15.e, fT); let T = null;
    for (let a = lastIdx(zi, h); a >= 0 && Z[a].i >= h - 480; a--) { const z = Z[a]; if (z.s !== -d || z.ready > h || z.tap <= h) continue;
      const edge = d > 0 ? z.lo : z.hi; if ((edge - fill) * d > 0 && (T == null || Math.abs(edge - fill) < Math.abs(T - fill))) T = edge; }
    let src = 'zone';
    if (T == null) { src = 'swing'; for (let a = lastIdx(swAt, h); a >= 0 && sw[a].m >= h - 96; a--) { const s = sw[a];
      if (s.s === d && (s.p - fill) * d > 0 && (T == null || Math.abs(s.p - fill) < Math.abs(T - fill))) T = s.p; } }
    if (T == null) continue;
    const tgtR = (T - fill) * d / dist, h4 = readAt(H4, fT), h1 = readAt(H1, fT);
    const c = { ts: fT, side: d, fill, stop, T, src, dist, tgtR: +tgtR.toFixed(3), h4: h4 === d ? 'with' : h4 === -d ? 'against' : 'none', h1: h1 === d ? 'with' : h1 === -d ? 'against' : 'none' };
    let x = fi, exit = null, how = 'time';
    for (; x < m5.length && t5[x] + 300 <= fT + 86400; x++) { const b = m5[x];
      if (d < 0 ? b.h >= stop : b.l <= stop) { exit = stop; how = 'stop'; break; }
      if (d < 0 ? b.l <= T : b.h >= T) { exit = T; how = 'target'; break; } }
    if (exit == null) { x = Math.min(x, m5.length) - 1; exit = m5[x].c; }
    const R = (exit - fill) * d / dist, n = nights(fT, t5[x] + 300), fin = d > 0 ? COSTS.xau.finRelLong * fill : COSTS.xau.finShort;
    c.how = how; c.R = +R.toFixed(4); c.net = R - k * (COST + n * fin) / dist; c.taken = tgtR >= 1; out.push(c);
  }
  return out;
}

if (process.argv[1]?.endsWith('m15-move-gold/study.mjs')) {
  const dir = process.argv[2], rd = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, f))));
  const map = new Map(); for (const b of [...rd('xau-5m-2020-2024.json.gz'), ...rd('xau-5m-2025-2026.json.gz')]) map.set(b.t, b);
  const m5 = [...map.values()].sort((a, b) => a.t - b.t), C1 = candidates(m5, 1), C2 = candidates(m5, 2);
  const T = C1.filter((c) => c.taken), T2 = C2.filter((c) => c.taken);
  const IS = (L) => L.filter((c) => c.ts < SPLIT), OOS = (L) => L.filter((c) => c.ts >= SPLIT), G = (L, g, v) => L.filter((c) => c[g] === v);
  const A = G(T, 'h4', 'against'), W = G(T, 'h4', 'with'), s = (L) => summary(L);
  const tests = { T1: s(IS(A)).net > 0 && s(IS(A)).monthT >= 2, T2: s(OOS(A)).net > 0 && s(OOS(A)).monthT >= 2,
    T3: welch(A.map((c) => c.net), W.map((c) => c.net)) > -1 };
  const grp = (L) => ({ all: s(L), inSample: s(IS(L)), outOfSample: s(OOS(L)) });
  const med = (a) => { const v = [...a].sort((p, q) => p - q); return v.length ? v[v.length >> 1] : null; };
  const r = { built: '2026-12-05', from: '2020-07-01', split: '2024-01-01', to: new Date(m5[m5.length - 1].t * 1000).toISOString().slice(0, 10),
    candidates: C1.length, taken: T.length, below1R: s(C1.filter((c) => !c.taken)),
    all: grp(T), againstH4: grp(A), withH4: grp(W), noH4: s(G(T, 'h4', 'none')),
    welchAgainstMinusWith: +welch(A.map((c) => c.net), W.map((c) => c.net)).toFixed(3),
    h1: { with: s(G(T, 'h1', 'with')), against: s(G(T, 'h1', 'against')) },
    againstH4byH1: { h1With: s(G(A, 'h1', 'with')), h1Against: s(G(A, 'h1', 'against')) },
    sides: { buy: s(T.filter((c) => c.side > 0)), sell: s(T.filter((c) => c.side < 0)), againstH4Buy: s(A.filter((c) => c.side > 0)), againstH4Sell: s(A.filter((c) => c.side < 0)) },
    twiceCosts: { all: s(T2), againstH4: s(G(T2, 'h4', 'against')) },
    exits: Object.fromEntries(['target', 'stop', 'time'].map((h) => [h, T.filter((c) => c.how === h).length])),
    target: { medianR: med(T.map((c) => c.tgtR)), fromZone: T.filter((c) => c.src === 'zone').length, fromSwing: T.filter((c) => c.src === 'swing').length },
    rawR: +(T.reduce((a, c) => a + c.R, 0) / T.length).toFixed(4),
    tests, verdict: tests.T1 && tests.T2 && tests.T3 ? 'PASS' : 'FAIL' };
  fs.writeFileSync(new URL('./result.json', import.meta.url), JSON.stringify(r, null, 1) + '\n');
  console.log(JSON.stringify(r, null, 1));
}
