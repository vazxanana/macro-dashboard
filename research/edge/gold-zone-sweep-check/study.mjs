// gold-zone-sweep-check: the owner's two "no trade" reasons as mechanical checks on gold trades. Z: the fill sits in (or just past)
// an opposing M15 zone tapped in the last 2 hours and not broken since; S: an M5 candle in the last hour swept the latest M5 swing
// against the trade and closed back. BLOCKED = Z or S. PREREGISTRATION.md (committed alone first) says what passes.
// Not named run.mjs: the imported obsidian-holdout/run.mjs starts itself for any file of that name.
// node research/edge/gold-zone-sweep-check/study.mjs <dir with xau-5m-2020-2024.json.gz and xau-5m-2025-2026.json.gz>
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { build, simulate4 } from '../auto-researcher/engine.mjs';
import { rules, setOf, COSTS } from '../obsidian-holdout/run.mjs';
import { nights } from '../nas100-leads-exec/run.mjs';
import { summary, welch } from '../obsidian-h1-direction/run.mjs';
import { zones } from '../obsidian-m15-target/run.mjs';
import { candidates, SPLIT } from '../m15-move-gold/study.mjs';

const lastIdx = (ends, t) => { let lo = 0, hi = ends.length - 1, r = -1; while (lo <= hi) { const k = (lo + hi) >> 1; if (ends[k] <= t) { r = k; lo = k + 1; } else hi = k - 1; } return r; };
export function checker(m5) {
  const M15 = build(m5, 300, 900), e15 = M15.map((b) => b.t + 900), Z = zones(M15);
  for (const z of Z) { z.brk = Infinity; for (let k = z.tap + 1; k < M15.length; k++) if (z.s > 0 ? M15[k].c < z.lo : M15[k].c > z.hi) { z.brk = k; break; } }
  const byTap = Z.filter((z) => z.tap < Infinity).sort((a, b) => a.tap - b.tap), taps = byTap.map((z) => z.tap);
  const n = m5.length, sl = new Float64Array(n).fill(NaN), sh = new Float64Array(n).fill(NaN); let curL = NaN, curH = NaN;
  for (let j = 0; j < n; j++) { const m = j - 3;   // a swing at m (2 a side) is confirmed at the close of m+2, usable from candle m+3 = j
    if (m >= 2) { const b = m5[m]; let lo = true, hi = true;
      for (let q = 1; q <= 2; q++) { if (!(b.l < m5[m - q].l && b.l < m5[m + q].l)) lo = false; if (!(b.h > m5[m - q].h && b.h > m5[m + q].h)) hi = false; }
      if (lo) curL = b.l; if (hi) curH = b.h; }
    sl[j] = curL; sh[j] = curH; }
  const t5 = m5.map((b) => b.t);
  return (t, side, fill, dist) => {
    const h = lastIdx(e15, t); let Zf = false;
    if (h >= 0) { let a = lastIdx(taps, h - 8) + 1;
      for (; a < byTap.length && byTap[a].tap <= h; a++) { const z = byTap[a]; if (z.s !== -side || z.i < h - 480 || z.brk <= h) continue;
        if (side < 0 ? fill >= z.lo && fill <= z.hi + 0.5 * dist : fill <= z.hi && fill >= z.lo - 0.5 * dist) { Zf = true; break; } } }
    const j = lastIdx(t5, t - 300); let Sf = false;
    for (let q = Math.max(0, j - 11); q <= j; q++) { const b = m5[q];
      if (side < 0 ? (b.l < sl[q] && b.c > sl[q]) : (b.h > sh[q] && b.c < sh[q])) { Sf = true; break; } }
    return { Z: Zf, S: Sf, blocked: Zf || Sf };
  };
}

function obsidian(m5, chk, k) {   // g1, g2, g3 on the holdout harness, every fill from 2021 to the end of the candles
  const set = setOf('xau', m5, null), C = COSTS.xau, out = [], FROMB = Date.UTC(2021, 0, 1) / 1000;
  for (const L of rules().filter((r) => ['g1', 'g2', 'g3'].includes(r.id))) { const D = set[L.g.tf]; let lo = 0; while (lo < D.n && D.t[lo] < FROMB) lo++;
    D.cost = C.fixed * k; D.costRel = 0;
    simulate4(set, L.g, lo, D.n, false, (x) => { const ts = D.t[x.fi], at = D.t[x.j] + D.sec, nn = nights(ts, at);
      const night = x.side > 0 ? C.finRelLong * D.o[x.fi] : C.finShort;
      out.push({ id: L.id, ts, side: x.side, net: x.R - k * nn * night / x.dist, ...chk(ts, x.side, x.fill, x.dist) }); }); }
  return out;
}

if (process.argv[1]?.endsWith('gold-zone-sweep-check/study.mjs')) {
  const dir = process.argv[2], rd = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, f))));
  const map = new Map(); for (const b of [...rd('xau-5m-2020-2024.json.gz'), ...rd('xau-5m-2025-2026.json.gz')]) map.set(b.t, b);
  const m5 = [...map.values()].sort((a, b) => a.t - b.t), chk = checker(m5);
  const tagA = (k) => candidates(m5, k).filter((c) => c.taken).map((c) => ({ ts: c.ts, side: c.side, net: c.net, ...chk(c.ts, c.side, c.fill, c.dist) }));
  const A = tagA(1), A2 = tagA(2), Ball = obsidian(m5, chk, 1), B2all = obsidian(m5, chk, 2);
  const HOLD = Date.UTC(2025, 0, 1) / 1000, MID = Date.UTC(2023, 0, 1) / 1000;
  const B = Ball.filter((t) => t.ts < HOLD), B2 = B2all.filter((t) => t.ts < HOLD), Bsel = Ball.filter((t) => t.ts >= HOLD);
  const K = (L) => L.filter((t) => !t.blocked), X = (L) => L.filter((t) => t.blocked);
  const judge = (L, cut) => { const P1 = L.filter((t) => t.ts < cut), P2 = L.filter((t) => t.ts >= cut), w = welch(K(L).map((t) => t.net), X(L).map((t) => t.net)), s = summary(K(L));
    const per = [P1, P2].map((P) => ({ kept: summary(K(P)), blocked: summary(X(P)) }));
    const tests = { T1: w >= 2, T2: per.every((p) => p.kept.net > p.blocked.net), T3: s.net > 0 && s.monthT >= 2 };
    return { all: summary(L), kept: s, blocked: summary(X(L)), shareBlocked: +(X(L).length / L.length).toFixed(3), welchT: +w.toFixed(3), periods: per,
      zOnly: summary(L.filter((t) => t.Z)), sOnly: summary(L.filter((t) => t.S)), zAndS: L.filter((t) => t.Z && t.S).length,
      sides: { buyKept: summary(K(L.filter((t) => t.side > 0))), buyBlocked: summary(X(L.filter((t) => t.side > 0))), sellKept: summary(K(L.filter((t) => t.side < 0))), sellBlocked: summary(X(L.filter((t) => t.side < 0))) },
      tests, verdict: tests.T1 && tests.T2 && tests.T3 ? 'PASS' : 'FAIL' }; };
  const ra = judge(A, SPLIT), rb = judge(B, MID);
  ra.twiceCosts = { kept: summary(K(A2)), blocked: summary(X(A2)) }; rb.twiceCosts = { kept: summary(K(B2)), blocked: summary(X(B2)) };
  rb.perRule = ['g1', 'g2', 'g3'].map((id) => ({ id, kept: summary(K(B.filter((t) => t.id === id))), blocked: summary(X(B.filter((t) => t.id === id))) }));
  rb.selectionYears2025on = { kept: summary(K(Bsel)), blocked: summary(X(Bsel)) };
  const r = { built: '2026-12-05', to: new Date(m5[m5.length - 1].t * 1000).toISOString().slice(0, 10), setA: ra, setB: rb };
  fs.writeFileSync(new URL('./result.json', import.meta.url), JSON.stringify(r, null, 1) + '\n');
  console.log(JSON.stringify(r, null, 1));
}
