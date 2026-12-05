// obsidian-tf-chain: the Obsidian rules on 2021-2024 (obsidian-holdout's harness), each trade checked by the owner's
// timeframe chain: WITH the M15 move (fast read, 2 closes a side) AND the H1 target >= 1R ahead. PREREGISTRATION.md.
// node --use-env-proxy research/edge/obsidian-tf-chain/run.mjs <candle cache dir>
import fs from 'node:fs';
import { simulate4, build } from '../auto-researcher/engine.mjs';
import { rules, setOf, COSTS, FROM, TO, monthT } from '../obsidian-holdout/run.mjs';
import { nights } from '../nas100-leads-exec/run.mjs';
import { IDS, summary, welch } from '../obsidian-h1-direction/run.mjs';
import zlib from 'node:zlib'; import path from 'node:path';
const K = 2;
// per closed candle i: the M15 move (fast read) after its close
export function moves(C) { const tr = new Int8Array(C.length); let sh = null, sl = null, d = 0;
  for (let j = 0; j < C.length; j++) { const m = j - K;
    if (m >= K) { let hi = true, lo = true; for (let q = 1; q <= K; q++) { if (!(C[m] > C[m - q] && C[m] > C[m + q])) hi = false; if (!(C[m] < C[m - q] && C[m] < C[m + q])) lo = false; }
      if (hi) sh = C[m]; if (lo) sl = C[m]; }
    if (sh != null && C[j] > sh) { d = 1; sh = null; } if (sl != null && C[j] < sl) { d = -1; sl = null; }
    tr[j] = d; } return tr; }
// swing points (2 closes a side) confirmed at candle index m+K
export function swings(C) { const S = []; for (let m = K; m + K < C.length; m++) { let hi = true, lo = true;
  for (let q = 1; q <= K; q++) { if (!(C[m] > C[m - q] && C[m] > C[m + q])) hi = false; if (!(C[m] < C[m - q] && C[m] < C[m + q])) lo = false; }
  if (hi) S.push({ m, at: m + K, p: C[m], s: 1 }); if (lo) S.push({ m, at: m + K, p: C[m], s: -1 }); } return S; }
const lastIdx = (ends, t) => { let lo = 0, hi = ends.length - 1, r = -1; while (lo <= hi) { const k = (lo + hi) >> 1; if (ends[k] <= t) { r = k; lo = k + 1; } else hi = k - 1; } return r; };
export function checker(m5) {
  const M15 = build(m5, 300, 900), H1 = build(m5, 300, 3600), c15 = M15.map((b) => b.c), c1 = H1.map((b) => b.c);
  const e15 = M15.map((b) => b.t + 900), e1 = H1.map((b) => b.t + 3600), mv = moves(c15), sw = swings(c1);
  return (t, side, entry, dist) => { const i = lastIdx(e15, t), h = lastIdx(e1, t);
    const w = i >= 0 && mv[i] === side;
    const pts = sw.filter((s) => s.at <= h && s.m >= h - 120 && s.s === side && (s.p - entry) * side > 0);
    const tgt = pts.length ? (side > 0 ? Math.min(...pts.map((s) => s.p)) : Math.max(...pts.map((s) => s.p))) : null;
    const room = tgt == null || Math.abs(tgt - entry) >= dist; return { w, room, keep: w && room }; };
}
async function bars(dir, mk) { return JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, `${mk}-5m-2020-2024.json.gz`)))); }
function trades(set, L, k, chk) { const D = set[L.g.tf], C = COSTS[L.g.mk]; let lo = 0; while (lo < D.n && D.t[lo] < FROM) lo++;
  D.cost = C.fixed ? C.fixed * k : 0; D.costRel = C.rel ? C.rel * k : 0; const tr = [];
  simulate4(set, L.g, lo, D.n, false, (x) => { if (D.t[x.fi] >= TO) return; const ts = D.t[x.fi], at = D.t[x.j] + D.sec, n = nights(ts, at);
    const night = x.side > 0 ? (C.finRelLong ? C.finRelLong * D.o[x.fi] : C.finLong) : C.finShort;
    tr.push({ id: L.id, ts, side: x.side, net: x.R - k * n * night / x.dist, ...chk(ts, x.side, x.fill, x.dist) }); }); return tr; }
if (process.argv[1]?.endsWith('obsidian-tf-chain/run.mjs')) {
  const dir = process.argv[2], all = [], all2 = [];
  for (const mk of ['nas100', 'xau', 'usdcad']) { const m5 = await bars(dir, mk), set = setOf(mk, m5, null), chk = checker(m5);
    for (const L of rules().filter((r) => r.g.mk === mk && IDS.includes(r.id))) { all.push(...trades(set, L, 1, chk)); all2.push(...trades(set, L, 2, chk)); }
    console.error(mk, 'done'); }
  const K_ = (T) => T.filter((t) => t.keep), D_ = (T) => T.filter((t) => !t.keep);
  const half = (T, a, b) => T.filter((t) => { const y = new Date(t.ts * 1000).getUTCFullYear(); return y >= a && y <= b; });
  const wt = welch(K_(all).map((t) => t.net), D_(all).map((t) => t.net)), s = summary(K_(all));
  const h = [[2021, 2022], [2023, 2024]].map(([a, b]) => { const T = half(all, a, b); return { years: `${a}-${b}`, kept: summary(K_(T)), dropped: summary(D_(T)) }; });
  const tests = { T1: wt >= 2, T2: s.net > 0 && s.monthT >= 2, T3: h.every((x) => x.kept.net > x.dropped.net) };
  const r = { built: '2026-12-04', rules: IDS, all: summary(all), kept: s, dropped: summary(D_(all)), welchT: +wt.toFixed(3), halves: h,
    withOnly: summary(all.filter((t) => t.w)), roomOnly: summary(all.filter((t) => t.room)), kept2x: summary(K_(all2)),
    perRule: IDS.map((id) => { const T = all.filter((t) => t.id === id); return { id, kept: summary(K_(T)), dropped: summary(D_(T)) }; }),
    tests, verdict: tests.T1 && tests.T2 && tests.T3 ? 'PASS' : 'FAIL' };
  fs.writeFileSync(new URL('./result.json', import.meta.url), JSON.stringify(r, null, 1) + '\n');
  console.log(JSON.stringify({ all: r.all, kept: r.kept, dropped: r.dropped, welchT: r.welchT, halves: r.halves, withOnly: r.withOnly, roomOnly: r.roomOnly, kept2x: r.kept2x, tests, verdict: r.verdict }, null, 1));
}
