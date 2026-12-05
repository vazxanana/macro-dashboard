// fx-recent-search: gold-robust-search's grid on six forex pairs, 2024 to today, chosen on 2024-01 to 2025-06, confirmed on
// 2025-07 to the cache's last candle (PREREGISTRATION.md, committed alone first).
//   node search.mjs discover <cache dir> <pair> <part 0-3> <work dir>   -> <work dir>/<pair>-<part>.json (candles before 2025-07-01 only)
//   node search.mjs pick <work dir>                                     -> finalists.json
//   node search.mjs confirm <cache dir>                                 -> result.json
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { simulate4, build, prep, toArrays } from '../auto-researcher/engine.mjs';
import { COSTS as K } from '../_lib/edgekit.mjs';
import { grid as xauGrid, TFS, key, family, clean, stats, pOne } from '../gold-robust-search/search.mjs';
import { sideStats, passesD, pick } from '../gold-recent-search/search.mjs';

const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const PERIODS = { D: [U(2024), U(2025, 6)], C: [U(2025, 6), U(2027)], before: [U(2020), U(2024)] };
export const PAIRS = ['eurusd', 'gbpusd', 'usdjpy', 'usdcad', 'audusd', 'gbpjpy'];
export const COST = { eurusd: K.eurusd, gbpusd: K.gbpusd, usdjpy: K.usdjpy, usdcad: K.usdcad, audusd: K.audusd, gbpjpy: 0.014 };
export const grid = (mk) => xauGrid().map((g) => ({ ...g, mk }));
export function load(dir, mk, toT = Infinity) { const m5 = [];
  for (let y = 2019; y <= 2026; y++) { const f = path.join(dir, mk, `5m-${y}.json.gz`); if (!fs.existsSync(f)) continue;
    for (const [t, o, h, l, c] of JSON.parse(zlib.gunzipSync(fs.readFileSync(f)))) if (t < toT) m5.push({ t, o, h, l, c }); }
  m5.sort((a, b) => a.t - b.t); const u = []; for (const b of m5) if (clean(b) && (!u.length || u[u.length - 1].t !== b.t)) u.push(b); return u; }
export function setOf(m5, mk) { const set = {};
  for (const [tf, sec] of [...Object.entries(TFS), ['1d', 86400]]) { const D = prep(toArrays(build(m5, 300, sec)), mk); D.sec = sec; D.tf = tf; D.cost = COST[mk]; D.costRel = 0; set[tf] = D; }
  return set; }
// net R of each trade with its fill in [from, to); k = 2 doubles the cost on the same trades
export function trades(set, g, from, to, k = 1, flip = false) { const D = set[g.tf], c = COST[g.mk], find = (x) => { let lo = 0, hi = D.n; while (lo < hi) { const m = (lo + hi) >> 1; if (D.t[m] < x) lo = m + 1; else hi = m; } return lo; };
  D.cost = c; const out = [];
  simulate4(set, g, find(from), find(to), flip, (x) => { const ts = D.t[x.fi]; if (ts < from || ts >= to) return; out.push({ ts, side: x.side, net: x.R - (k - 1) * c / x.dist }); });
  return out; }
export function judge(F) { const ps = F.map((r) => pOne(r.C.monthT)), ord = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]); let run = 0;
  ord.forEach(([p, i], r) => { run = Math.max(run, Math.min(1, p * (ps.length - r))); F[i].holm = +run.toFixed(4); });
  for (const r of F) { r.tests = { T1: r.C.net > 0 && r.C.monthT >= 2 && r.holm < 0.05, T2: r.Cx2.net > 0,
    T3: r.Cside.sells.n >= 10 && r.Cside.sells.net >= 0 && r.Cside.buys.n >= 10 && r.Cside.buys.net >= 0 };
    r.verdict = r.tests.T1 && r.tests.T2 && r.tests.T3 ? 'HOLDS' : 'FAILS'; }
  return F; }

const HERE = path.dirname(new URL(import.meta.url).pathname);
if (process.argv[1]?.endsWith('fx-recent-search/search.mjs')) { const [, , stage, a1, a2, a3, a4] = process.argv;
  if (stage === 'discover') { const mk = a2, set = setOf(load(a1, mk, PERIODS.D[1]), mk), G = grid(mk), [a, b] = PERIODS.D, rows = [];
    for (let i = 0; i < G.length; i++) { if (i % 4 !== +a3) continue; const g = G[i], T = trades(set, g, a, b), P = trades(set, g, a, b, 1, true);
      rows.push({ i, key: key(g), D: stats(T, a, b), Dside: sideStats(T), placeboD: stats(P, a, b), placeboDside: sideStats(P) }); }
    fs.writeFileSync(path.join(a4, `${mk}-${a3}.json`), JSON.stringify({ rows })); }
  if (stage === 'pick') { const out = { tried: 0, pairs: {}, finalists: [] };
    for (const mk of PAIRS) { const G = grid(mk), rows = []; for (let p = 0; p < 4; p++) for (const r of JSON.parse(fs.readFileSync(path.join(a1, `${mk}-${p}.json`))).rows) rows.push({ ...r, g: G[r.i] });
      const F = pick(rows); out.tried += rows.length;
      out.pairs[mk] = { tried: rows.length, passedD: rows.filter(passesD).length, placeboPassedD: rows.filter((r) => passesD({ D: r.placeboD, Dside: r.placeboDside })).length,
        positive: rows.filter((r) => r.D.net > 0).length, placeboPositive: rows.filter((r) => r.placeboD.net > 0).length };
      out.finalists.push(...F.map((r) => ({ mk, i: r.i, key: r.key, family: family(r.g), D: r.D, Dside: r.Dside, g: r.g }))); }
    fs.writeFileSync(path.join(HERE, 'finalists.json'), JSON.stringify(out, null, 1) + '\n');
    console.log(JSON.stringify(out.pairs)); for (const f of out.finalists) console.log(f.mk, f.key, JSON.stringify(f.D), JSON.stringify(f.Dside)); }
  if (stage === 'confirm') { const fin = JSON.parse(fs.readFileSync(path.join(HERE, 'finalists.json'))), sets = {}, [ca, cb] = PERIODS.C, [ba, bb] = PERIODS.before;
    const F = judge(fin.finalists.map((f) => { const set = sets[f.mk] ||= setOf(load(a1, f.mk), f.mk), T = trades(set, f.g, ca, cb);
      return { ...f, C: stats(T, ca, cb), Cside: sideStats(T), Cx2: stats(trades(set, f.g, ca, cb, 2), ca, cb), before2024: stats(trades(set, f.g, ba, bb), ba, bb) }; }));
    const r = { built: '2026-12-05', tried: fin.tried, pairs: fin.pairs, finalists: F, holds: F.filter((f) => f.verdict === 'HOLDS').map((f) => f.mk + ' ' + f.key) };
    fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(r, null, 1) + '\n');
    console.log(JSON.stringify(F.map((f) => ({ mk: f.mk, key: f.key, D: f.D.net, C: f.C, Cside: f.Cside, x2: f.Cx2.net, before: f.before2024.net, holm: f.holm, v: f.verdict })), null, 1)); }
}
