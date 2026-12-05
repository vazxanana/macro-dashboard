// obsidian-m15-target: the Obsidian rules on 2021-2024 (obsidian-holdout's harness), each trade checked by the owner's M15 target
// rule: with the M15 (continuation) -> the M15 high / low; against it (reversal) -> the near edge of the next fresh M15 zone.
// A trade whose own take-profit lies beyond that target is BLOCKED. PREREGISTRATION.md says what passes.
// node --use-env-proxy research/edge/obsidian-m15-target/run.mjs <candle cache dir>
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { simulate4, build } from '../auto-researcher/engine.mjs';
import { rules, setOf, COSTS, FROM, TO } from '../obsidian-holdout/run.mjs';
import { nights } from '../nas100-leads-exec/run.mjs';
import { IDS, summary, welch } from '../obsidian-h1-direction/run.mjs';
import { moves, swings } from '../obsidian-tf-chain/run.mjs';
const lastIdx = (ends, t) => { let lo = 0, hi = ends.length - 1, r = -1; while (lo <= hi) { const k = (lo + hi) >> 1; if (ends[k] <= t) { r = k; lo = k + 1; } else hi = k - 1; } return r; };
// M15 engulf zones: s = -1 supply (up candle closed under within 3), +1 demand; ready = engulf candle index, tap = first touch after
export function zones(B) { const Z = [];
  for (let i = 0; i + 1 < B.length; i++) { const b = B[i];
    for (let j = i + 1; j <= i + 3 && j < B.length; j++) { const c = B[j].c;
      if (b.c >= b.o && c < b.l) { Z.push({ i, ready: j, s: -1, lo: b.l, hi: b.h }); break; }
      if (b.c <= b.o && c > b.h) { Z.push({ i, ready: j, s: 1, lo: b.l, hi: b.h }); break; }
      if (c > b.h || c < b.l) break; } }
  for (const z of Z) { z.tap = Infinity; for (let k = z.ready + 1; k < B.length; k++) if (z.s < 0 ? B[k].h >= z.lo : B[k].l <= z.hi) { z.tap = k; break; } }
  return Z; }
export function checker(m5) {
  const M15 = build(m5, 300, 900), c15 = M15.map((b) => b.c), e15 = M15.map((b) => b.t + 900), mv = moves(c15), sw = swings(c15), Z = zones(M15);
  const zi = Z.map((z) => z.i), swAt = sw.map((s) => s.at);
  return (t, side, fill, dist, tp) => { const h = lastIdx(e15, t); if (h < 0) return { cont: false, T: null, blocked: false };
    const cont = mv[h] === side; let T = null;
    if (cont) { const a = lastIdx(swAt, h); for (let k = a; k >= 0 && sw[k].m >= h - 96; k--) { const s = sw[k];
        if (s.s === side && (s.p - fill) * side > 0 && (T == null || Math.abs(s.p - fill) < Math.abs(T - fill))) T = s.p; } }
    else { const a = lastIdx(zi, h); for (let k = a; k >= 0 && Z[k].i >= h - 480; k--) { const z = Z[k];
        if (z.s !== -side || z.ready > h || z.tap <= h) continue; const edge = side > 0 ? z.lo : z.hi;
        if ((edge - fill) * side > 0 && (T == null || Math.abs(edge - fill) < Math.abs(T - fill))) T = edge; } }
    const blocked = T != null && tp != null && (tp - T) * side > 0.1 * dist; return { cont, T, blocked }; };   // no take-profit (rr 0): never blocked
}
async function bars(dir, mk) { return JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, `${mk}-5m-2020-2024.json.gz`)))); }
function trades(set, L, k, chk) { const D = set[L.g.tf], C = COSTS[L.g.mk]; let lo = 0; while (lo < D.n && D.t[lo] < FROM) lo++;
  D.cost = C.fixed ? C.fixed * k : 0; D.costRel = C.rel ? C.rel * k : 0; const tr = [];
  simulate4(set, L.g, lo, D.n, false, (x) => { if (D.t[x.fi] >= TO) return; const ts = D.t[x.fi], at = D.t[x.j] + D.sec, n = nights(ts, at);
    const night = x.side > 0 ? (C.finRelLong ? C.finRelLong * D.o[x.fi] : C.finLong) : C.finShort;
    tr.push({ id: L.id, ts, side: x.side, net: x.R - k * n * night / x.dist, ...chk(ts, x.side, x.fill, x.dist, x.tgt) }); }); return tr; }
if (process.argv[1]?.endsWith('obsidian-m15-target/run.mjs')) {
  const dir = process.argv[2], all = [], all2 = [];
  for (const mk of ['nas100', 'xau', 'usdcad']) { const m5 = await bars(dir, mk), set = setOf(mk, m5, null), chk = checker(m5);
    for (const L of rules().filter((r) => r.g.mk === mk && IDS.includes(r.id))) { all.push(...trades(set, L, 1, chk)); all2.push(...trades(set, L, 2, chk)); }
    console.error(mk, 'done'); }
  const K_ = (T) => T.filter((t) => !t.blocked), B_ = (T) => T.filter((t) => t.blocked);
  const half = (T, a, b) => T.filter((t) => { const y = new Date(t.ts * 1000).getUTCFullYear(); return y >= a && y <= b; });
  const wt = welch(K_(all).map((t) => t.net), B_(all).map((t) => t.net)), s = summary(K_(all));
  const h = [[2021, 2022], [2023, 2024]].map(([a, b]) => { const T = half(all, a, b); return { years: `${a}-${b}`, kept: summary(K_(T)), blocked: summary(B_(T)) }; });
  const tests = { T1: wt >= 2, T2: s.net > 0 && s.monthT >= 2, T3: h.every((x) => x.kept.net > x.blocked.net) };
  const kind = (c) => { const T = all.filter((t) => t.cont === c); return { all: summary(T), kept: summary(K_(T)), blocked: summary(B_(T)) }; };
  const r = { built: '2026-12-05', rules: IDS, all: summary(all), kept: s, blocked: summary(B_(all)), noTarget: all.filter((t) => t.T == null).length,
    welchT: +wt.toFixed(3), halves: h, continuation: kind(true), reversal: kind(false), kept2x: summary(K_(all2)),
    perRule: IDS.map((id) => { const T = all.filter((t) => t.id === id); return { id, kept: summary(K_(T)), blocked: summary(B_(T)) }; }),
    tests, verdict: tests.T1 && tests.T2 && tests.T3 ? 'PASS' : 'FAIL' };
  fs.writeFileSync(new URL('./result.json', import.meta.url), JSON.stringify(r, null, 1) + '\n');
  console.log(JSON.stringify({ all: r.all, kept: r.kept, blocked: r.blocked, noTarget: r.noTarget, welchT: r.welchT, halves: r.halves, continuation: r.continuation, reversal: r.reversal, kept2x: r.kept2x, tests, verdict: r.verdict }, null, 1));
}
