// obsidian-fvg-push-check: skip an Obsidian gold trade that goes with a fast push (M15 FVGs left) into a fresh opposite H1 zone
// touched in the last 4 hours and not closed through. PREREGISTRATION.md (committed alone first) says what passes.
// Not named run.mjs: the imported obsidian-holdout/run.mjs starts itself for any file of that name.
// node research/edge/obsidian-fvg-push-check/study.mjs <dir with xau-5m-2020-2024.json.gz and xau-5m-2025-2026.json.gz>
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { build, simulate4 } from '../auto-researcher/engine.mjs';
import { rules, setOf, COSTS } from '../obsidian-holdout/run.mjs';
import { nights } from '../nas100-leads-exec/run.mjs';
import { summary, welch } from '../obsidian-h1-direction/run.mjs';
import { zones } from '../obsidian-m15-target/run.mjs';
import { fvgs } from '../gold-fvg-fails/study.mjs';

const lastIdx = (a, t) => { let lo = 0, hi = a.length - 1, r = -1; while (lo <= hi) { const k = (lo + hi) >> 1; if (a[k] <= t) { r = k; lo = k + 1; } else hi = k - 1; } return r; };

// arrival: 'fvg' (the check) or 'quiet' (the control). Returns (t, side, fill, dist) => blocked
export function checker(m5, sec = 3600, arrival = 'fvg') {
  const M15 = build(m5, 300, 900), F = fvgs(M15, 900).sort((a, b) => a.end - b.end), fe = F.map((g) => g.end), t5 = m5.map((b) => b.t), t15 = M15.map((b) => b.t);
  const B = build(m5, 300, sec), ev = [];
  for (const z of zones(B)) { const ready = B[z.ready].t + sec, lim = ready + 480 * sec;
    let j = lastIdx(t5, ready - 1) + 1;
    for (; j < m5.length && t5[j] < lim; j++) if (z.s > 0 ? m5[j].l <= z.hi : m5[j].h >= z.lo) break;
    if (j >= m5.length || t5[j] >= lim) continue;
    const tt = t5[j]; let nf = 0;
    for (let a = lastIdx(fe, tt); a >= 0 && fe[a] > tt - 8 * 900; a--) if (F[a].s === -z.s) nf++;
    if ((nf > 0) !== (arrival === 'fvg')) continue;
    let brk = Infinity;   // close time of the first M15 candle closing beyond the far side after the touch
    let k = lastIdx(t15, tt); if (k < 0) k = 0;
    for (; k < M15.length; k++) { if (M15[k].t + 900 <= tt) continue; if (z.s > 0 ? M15[k].c < z.lo : M15[k].c > z.hi) { brk = M15[k].t + 900; break; } }
    ev.push({ tt, made: B[z.i].t, s: z.s, lo: z.lo, hi: z.hi, brk }); }
  ev.sort((a, b) => a.tt - b.tt); const et = ev.map((e) => e.tt);
  return (t, side, fill, dist) => {
    for (let a = lastIdx(et, t - 300); a >= 0 && et[a] >= t - 16 * 900; a--) { const z = ev[a];
      if (z.s !== -side || z.made < t - 480 * sec || z.brk <= t) continue;
      if (side < 0 ? fill >= z.lo && fill <= z.hi + 0.5 * dist : fill <= z.hi && fill >= z.lo - 0.5 * dist) return true; }
    return false;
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

if (process.argv[1]?.endsWith('obsidian-fvg-push-check/study.mjs')) {
  const dir = process.argv[2], rd = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, f))));
  const map = new Map(); for (const b of [...rd('xau-5m-2020-2024.json.gz'), ...rd('xau-5m-2025-2026.json.gz')]) map.set(b.t, b);
  const m5 = [...map.values()].sort((a, b) => a.t - b.t);
  const HOLD = Date.UTC(2025, 0, 1) / 1000, MID = Date.UTC(2023, 0, 1) / 1000;
  const tag = (L, chk) => L.map((t) => ({ ...t, blocked: chk(t.ts, t.side, t.fill, t.dist) }));
  const all1 = obsidian(m5, 1), all2 = obsidian(m5, 2), c = checker(m5), c4 = checker(m5, 14400), cq = checker(m5, 3600, 'quiet');
  const T = tag(all1, c), B = T.filter((t) => t.ts < HOLD), Bsel = T.filter((t) => t.ts >= HOLD), B2 = tag(all2, c).filter((t) => t.ts < HOLD);
  const K = (L) => L.filter((t) => !t.blocked), X = (L) => L.filter((t) => t.blocked);
  const pair = (L) => ({ kept: summary(K(L)), blocked: summary(X(L)) });
  const w = welch(K(B).map((t) => t.net), X(B).map((t) => t.net)), halves = [B.filter((t) => t.ts < MID), B.filter((t) => t.ts >= MID)].map(pair);
  const tests = { T1: w >= 2 && X(B).length >= 30, T2: halves.every((p) => p.kept.net > p.blocked.net), T3: X(B).length > 0 && summary(X(B)).net < 0 };
  const r = { built: '2026-12-05', to: new Date(m5[m5.length - 1].t * 1000).toISOString().slice(0, 10), tested: '2021-2024',
    all: summary(B), kept: summary(K(B)), blocked: summary(X(B)), shareBlocked: +(X(B).length / B.length).toFixed(3), welchT: +w.toFixed(3), halves,
    tests, verdict: tests.T1 && tests.T2 && tests.T3 ? 'PASS' : 'FAIL',
    perRule: ['g1', 'g2', 'g3'].map((id) => ({ id, ...pair(B.filter((t) => t.id === id)) })),
    sides: { buys: pair(B.filter((t) => t.side > 0)), sells: pair(B.filter((t) => t.side < 0)) },
    twiceCosts: pair(B2), h4Zones: pair(tag(B, c4)), quietControl: pair(tag(B, cq)), selectionYears2025on: pair(Bsel) };
  fs.writeFileSync(new URL('./result.json', import.meta.url), JSON.stringify(r, null, 1) + '\n');
  console.log(JSON.stringify(r, null, 1));
}
