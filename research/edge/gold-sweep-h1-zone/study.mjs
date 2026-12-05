// gold-sweep-h1-zone: a sweep of the previous chart day's or Asia's high / low INTO a fresh H1 zone, then the M5 CHoCH back
// (PREREGISTRATION.md, committed alone first). Chart days, levels and the trade come from gold-breakout-hold/study.mjs.
//   node study.mjs <cache dir> <extra file>   -> result.json
import fs from 'node:fs'; import path from 'node:path';
import { load } from '../gold-robust-search/search.mjs';
import { PERIODS, prepare, levelsOf, windowEnd, firstAt, cellTrades, report } from '../gold-breakout-hold/study.mjs';

// a fresh H1 zone of the reversal side (s = the sweep's side: +1 a high swept, so a sell zone) the sweep went into
export function freshZone(H1, M15, p, q, s, X) {
  for (let e = p - 1; e >= Math.max(1, p - 120); e--) for (let b = e - 1; b >= e - 3 && b >= 0; b--) {
    const bull = H1.c[b] > H1.o[b]; if (s > 0 ? !bull : bull) continue;
    if (s > 0 ? !(H1.c[e] < H1.l[b]) : !(H1.c[e] > H1.h[b])) continue;
    let first = true; for (let k = b + 1; k < e; k++) if (s > 0 ? H1.c[k] < H1.l[b] : H1.c[k] > H1.h[b]) { first = false; break; } if (!first) continue;   // e is the first engulfing close
    const near = s > 0 ? H1.l[b] : H1.h[b], far = s > 0 ? H1.h[b] : H1.l[b]; let touched = false;
    for (let j = e + 1; j < p; j++) if (s > 0 ? H1.h[j] >= near : H1.l[j] <= near) { touched = true; break; } if (touched) continue;
    if (!(s > 0 ? X >= near : X <= near)) continue;
    let through = false; for (let k = q; k <= q + 3; k++) if (s > 0 ? M15.c[k] > far : M15.c[k] < far) through = true; if (through) continue;
    return true; }
  return false; }
// last M5 swing of closes against the sweep (a low after a high sweep), 2 closes a side, confirmed before candle i
export function signals(P) { const { M5, M15, H1, days } = P, cells = { Z: [], N: [] };
  for (const d of days) for (const [lvl, L, s, w0] of levelsOf(d)) {
    const end = windowEnd(d); let pi = firstAt(M5, w0); for (; pi < M5.n && M5.t[pi] < end; pi++) if (s > 0 ? M5.h[pi] > L : M5.l[pi] < L) break;
    if (pi >= M5.n || M5.t[pi] >= end) continue;
    const q = firstAt(M15, Math.floor(M5.t[pi] / 900) * 900); if (q + 3 >= M15.n || M15.t[q] !== Math.floor(M5.t[pi] / 900) * 900) continue;
    let ok = true, X = s > 0 ? -Infinity : Infinity; for (let k = q; k <= q + 3; k++) { if (s * (M15.c[k] - L) > 0) ok = false; X = s > 0 ? Math.max(X, M15.h[k]) : Math.min(X, M15.l[k]); }
    if (!ok) continue;
    const known = M15.t[q + 3] + 900, p = firstAt(H1, Math.floor(M5.t[pi] / 3600) * 3600), zone = freshZone(H1, M15, p, q, s, X);
    let i0 = firstAt(M5, known), sig = null;
    for (let i = i0; i < M5.n && M5.t[i] < known + 7200; i++) { let sw = -1;
      for (let k = i - 3; k >= pi + 2; k--) { const c = M5.c[k]; if (s > 0 ? c < M5.c[k - 1] && c < M5.c[k - 2] && c < M5.c[k + 1] && c < M5.c[k + 2] : c > M5.c[k - 1] && c > M5.c[k - 2] && c > M5.c[k + 1] && c > M5.c[k + 2]) { sw = k; break; } }
      if (sw < 0) continue; if (s > 0 ? M5.c[i] < M5.c[sw] : M5.c[i] > M5.c[sw]) { sig = M5.t[i] + 300; break; } }
    if (sig == null) continue;
    (zone ? cells.Z : cells.N).push({ t: sig, s: -s, stop: () => X + s * 0.05 * d.A, lvl }); }
  return cells; }
const welch = (a, b) => { const m = (v) => v.reduce((s, x) => s + x, 0) / v.length, va = (v, mu) => v.reduce((s, x) => s + (x - mu) ** 2, 0) / (v.length - 1);
  const ma = m(a), mb = m(b); return (ma - mb) / Math.sqrt(va(a, ma) / a.length + va(b, mb) / b.length); };
const flip = (sigs) => sigs.map((g) => ({ ...g, s: -g.s, stop: (fill) => fill + g.s * Math.abs(fill - g.stop(fill)) }));

const HERE = path.dirname(new URL(import.meta.url).pathname);
if (process.argv[1]?.endsWith('gold-sweep-h1-zone/study.mjs')) {
  const P = prepare(load(process.argv[2], Infinity, process.argv[3] || null)), S = signals(P), out = {}, T = {};
  for (const [c, sigs] of Object.entries(S)) { T[c] = cellTrades(P.M5, sigs); const F = cellTrades(P.M5, flip(sigs));
    out[c] = Object.fromEntries(Object.entries(PERIODS).map(([p, w]) => [p, { ...report(T[c], w), twin: report(F, w),
      byLevel: Object.fromEntries(['pdh', 'pdl', 'ah', 'al'].map((l) => { const r = report(T[c].filter((x) => x.lvl === l), w); return [l, { n: r.n, net: r.net }]; })) }])); }
  const inP = (v) => v.filter((x) => x.ts >= PERIODS.E[0] && x.ts < PERIODS.C[1] && !(x.ts >= PERIODS.E[1] && x.ts < PERIODS.D[0])).map((x) => x.net);
  const wt = welch(inP(T.Z), inP(T.N)), z = out.Z;
  const tests = { T1: z.C.net > 0 && z.C.monthT >= 2, T2: z.E.net > 0 && z.E.monthT >= 2, T3: ['E', 'D', 'C'].every((p) => z[p].net > out.N[p].net) && wt >= 2, welchT: +wt.toFixed(2) };
  const r = { built: '2026-12-05', candlesTo: P.M5.t[P.M5.n - 1], tests, verdict: tests.T1 && tests.T2 && tests.T3 ? 'PASS' : 'FAIL', cells: out };
  fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(r, null, 1) + '\n');
  for (const [c, v] of Object.entries(out)) console.log(c, Object.entries(v).map(([p, s]) => `${p} n${s.n} ${s.net} t${s.monthT} win${s.win} twin${s.twin.net}`).join(' | '));
  console.log(JSON.stringify(tests), r.verdict);
}
