// nas100-recent-search: gold-robust-search's grid on the Nasdaq 100 CFD, 2024 to today, chosen on 2024-01 to 2025-06, confirmed
// on 2025-07 to the end of the cache. PREREGISTRATION.md (committed alone first) fixes the periods, costs, selection and tests.
//   node search.mjs discover <cache dir> <part 0-3>   -> discover-<part>.json (reads candles before 2025-07-01 only)
//   node search.mjs pick                              -> finalists.json
//   node search.mjs confirm <cache dir>               -> result.json
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { simulate4, build, prep, toArrays } from '../auto-researcher/engine.mjs';
import { nights } from '../../../council/fills.mjs';
import { grid as xauGrid, TFS, key, family, clean, stats } from '../gold-robust-search/search.mjs';
import { sideStats, passesD, pick, judge } from '../gold-recent-search/search.mjs';

const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const PERIODS = { D: [U(2024), U(2025, 6)], C: [U(2025, 6), U(2027)], before: [U(2020), U(2024)] };
export const COST_REL = 2.7e-5, FIN_LONG = 0.62;   // obsidian-holdout COSTS.nas100: round trip a share of price, a buy's financing a night
export const grid = () => xauGrid().map((g) => ({ ...g, mk: 'nas100' }));
export function load(dir, toT = Infinity) { const m5 = [];
  for (let y = 2019; y <= 2026; y++) { const f = path.join(dir, 'nas100', `5m-${y}.json.gz`); if (!fs.existsSync(f)) continue;
    for (const [t, o, h, l, c] of JSON.parse(zlib.gunzipSync(fs.readFileSync(f)))) if (t < toT) m5.push({ t, o, h, l, c }); }
  m5.sort((a, b) => a.t - b.t); const u = []; for (const b of m5) if (clean(b) && (!u.length || u[u.length - 1].t !== b.t)) u.push(b); return u; }
export function setOf(m5) { const set = {};
  for (const [tf, sec] of [...Object.entries(TFS), ['1d', 86400]]) { const D = prep(toArrays(build(m5, 300, sec)), 'nas100'); D.sec = sec; D.tf = tf; D.cost = 0; D.costRel = COST_REL; set[tf] = D; }
  return set; }
// net R of each trade with its fill in [from, to); k = 2 doubles the cost (the engine charges it, same 0.5R skip at k = 2) and the financing
export function trades(set, g, from, to, k = 1, flip = false) { const D = set[g.tf], find = (x) => { let lo = 0, hi = D.n; while (lo < hi) { const m = (lo + hi) >> 1; if (D.t[m] < x) lo = m + 1; else hi = m; } return lo; };
  D.cost = 0; D.costRel = COST_REL; const out = [];
  simulate4(set, g, find(from), find(to), flip, (x) => { const ts = D.t[x.fi]; if (ts < from || ts >= to) return;
    const fin = x.side > 0 ? k * nights(ts, D.t[x.j] + D.sec) * FIN_LONG / x.dist : 0;
    out.push({ ts, side: x.side, net: x.R - (k - 1) * COST_REL * D.c[x.i] / x.dist - fin }); });
  return out; }

const HERE = path.dirname(new URL(import.meta.url).pathname);
if (process.argv[1]?.endsWith('nas100-recent-search/search.mjs')) { const [, , stage, dir, part] = process.argv;
  if (stage === 'discover') { const set = setOf(load(dir, PERIODS.D[1])), G = grid(), [a, b] = PERIODS.D, rows = []; let k = 0;
    for (let i = 0; i < G.length; i++) { if (i % 4 !== +part) continue; const g = G[i], T = trades(set, g, a, b), P = trades(set, g, a, b, 1, true);
      rows.push({ i, key: key(g), D: stats(T, a, b), Dside: sideStats(T), placeboD: stats(P, a, b), placeboDside: sideStats(P) });
      if (++k % 1000 === 0) console.error(part, k); }
    fs.writeFileSync(path.join(HERE, `discover-${part}.json`), JSON.stringify({ rows })); }
  if (stage === 'pick') { const G = grid(), rows = []; for (let p = 0; p < 4; p++) for (const r of JSON.parse(fs.readFileSync(path.join(HERE, `discover-${p}.json`))).rows) rows.push({ ...r, g: G[r.i] });
    const F = pick(rows), pass = rows.filter(passesD).length, placebo = rows.filter((r) => passesD({ D: r.placeboD, Dside: r.placeboDside })).length;
    fs.writeFileSync(path.join(HERE, 'finalists.json'), JSON.stringify({ tried: rows.length, passedD: pass, placeboPassedD: placebo, positive: rows.filter((r) => r.D.net > 0).length, placeboPositive: rows.filter((r) => r.placeboD.net > 0).length, finalists: F.map((r) => ({ i: r.i, key: r.key, family: family(r.g), D: r.D, Dside: r.Dside, g: r.g })) }, null, 1) + '\n');
    console.log('tried', rows.length, 'passed D', pass, 'placebo passed', placebo); for (const r of F) console.log(r.key, JSON.stringify(r.D), JSON.stringify(r.Dside)); }
  if (stage === 'confirm') { const fin = JSON.parse(fs.readFileSync(path.join(HERE, 'finalists.json'))), set = setOf(load(dir)), last = set['15m'].t[set['15m'].n - 1], [ca] = PERIODS.C, cb = last + 1, [ba, bb] = PERIODS.before;
    const F = judge(fin.finalists.map((f) => { const T = trades(set, f.g, ca, cb);
      return { ...f, C: stats(T, ca, cb), Cside: sideStats(T), Cx2: stats(trades(set, f.g, ca, cb, 2), ca, cb), before2024: stats(trades(set, f.g, ba, bb), ba, bb) }; }));
    const r = { built: '2026-12-05', candlesTo: last, tried: fin.tried, passedD: fin.passedD, placeboPassedD: fin.placeboPassedD, finalists: F, holds: F.filter((f) => f.verdict === 'HOLDS').map((f) => f.key) };
    fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(r, null, 1) + '\n');
    console.log(JSON.stringify(F.map((f) => ({ key: f.key, D: f.D.net, C: f.C, Cside: f.Cside, x2: f.Cx2.net, before: f.before2024.net, holm: f.holm, v: f.verdict })), null, 1)); }
}
