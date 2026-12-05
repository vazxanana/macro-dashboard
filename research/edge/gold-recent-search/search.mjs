// gold-recent-search: gold-robust-search's grid on 2024 to today, chosen on 2024-01 to 2025-06, confirmed on 2025-07 to 2026-12-04.
// PREREGISTRATION.md (committed alone first) fixes the periods, selection and tests.
//   node search.mjs discover <cache dir> <part 0-3>   -> discover-<part>.json (reads candles before 2025-07-01 only)
//   node search.mjs pick                              -> finalists.json
//   node search.mjs confirm <cache dir> <extra file>  -> result.json
import fs from 'node:fs'; import path from 'node:path';
import { grid, key, family, load, setOf, trades, stats, pOne } from '../gold-robust-search/search.mjs';

const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const PERIODS = { D: [U(2024), U(2025, 6)], C: [U(2025, 6), U(2026, 11, 5)], before: [U(2020), U(2024)] };
export const SELECT = { n: 100, t: 2.5, sells: 20, finalists: 5 };

export function sideStats(T) { const S = T.filter((x) => x.side < 0), B = T.filter((x) => x.side > 0), m = (a) => a.length ? +(a.reduce((s, x) => s + x.net, 0) / a.length).toFixed(4) : 0;
  return { buys: { n: B.length, net: m(B) }, sells: { n: S.length, net: m(S) } }; }
export const passesD = (r) => r.D.n >= SELECT.n && r.D.net > 0 && r.D.monthT >= SELECT.t && r.Dside.sells.n >= SELECT.sells && r.Dside.sells.net >= 0;
export function pick(rows) { const seen = new Set(), out = [];
  for (const r of rows.filter(passesD).sort((a, b) => b.D.monthT - a.D.monthT)) { const f = family(r.g); if (seen.has(f)) continue; seen.add(f); out.push(r); if (out.length >= SELECT.finalists) break; }
  return out; }
export function judge(F) {
  const ord = [...F].sort((a, b) => pOne(a.C.monthT) - pOne(b.C.monthT));
  ord.forEach((r, i) => { r.holm = Math.min(1, Math.max(...ord.slice(0, i + 1).map((q, j) => pOne(q.C.monthT) * (ord.length - j)))); });
  for (const r of F) { r.tests = { T1: r.C.net > 0 && r.C.monthT >= 2 && r.holm < 0.05, T2: r.Cx2.net > 0, T3: r.Cside.sells.n >= 10 && r.Cside.sells.net >= 0 };
    r.verdict = r.tests.T1 && r.tests.T2 && r.tests.T3 ? 'HOLDS' : 'FAILS'; }
  return F; }

const HERE = path.dirname(new URL(import.meta.url).pathname);
if (process.argv[1]?.endsWith('gold-recent-search/search.mjs')) { const [, , stage, dir, part] = process.argv;
  if (stage === 'discover') { const set = setOf(load(dir, PERIODS.D[1])), G = grid(), [a, b] = PERIODS.D, rows = []; let k = 0;
    for (let i = 0; i < G.length; i++) { if (i % 4 !== +part) continue; const g = G[i], T = trades(set, g, a, b), P = trades(set, g, a, b, 1, true);
      rows.push({ i, key: key(g), D: stats(T, a, b), Dside: sideStats(T), placeboD: stats(P, a, b), placeboDside: sideStats(P) });
      if (++k % 1000 === 0) console.error(part, k); }
    fs.writeFileSync(path.join(HERE, `discover-${part}.json`), JSON.stringify({ rows })); }
  if (stage === 'pick') { const G = grid(), rows = []; for (let p = 0; p < 4; p++) for (const r of JSON.parse(fs.readFileSync(path.join(HERE, `discover-${p}.json`))).rows) rows.push({ ...r, g: G[r.i] });
    const F = pick(rows), pass = rows.filter(passesD).length, placebo = rows.filter((r) => passesD({ D: r.placeboD, Dside: r.placeboDside })).length;
    fs.writeFileSync(path.join(HERE, 'finalists.json'), JSON.stringify({ tried: rows.length, passedD: pass, placeboPassedD: placebo, finalists: F.map((r) => ({ i: r.i, key: r.key, family: family(r.g), D: r.D, Dside: r.Dside, g: r.g })) }, null, 1) + '\n');
    console.log('tried', rows.length, 'passed D', pass, 'placebo passed', placebo); for (const r of F) console.log(r.key, JSON.stringify(r.D), JSON.stringify(r.Dside)); }
  if (stage === 'confirm') { const fin = JSON.parse(fs.readFileSync(path.join(HERE, 'finalists.json'))), set = setOf(load(dir, Infinity, process.argv[4] || null)), [ca, cb] = PERIODS.C, [ba, bb] = PERIODS.before;
    const F = judge(fin.finalists.map((f) => { const T = trades(set, f.g, ca, cb);
      return { ...f, C: stats(T, ca, cb), Cside: sideStats(T), Cx2: stats(trades(set, f.g, ca, cb, 2), ca, cb), before2024: stats(trades(set, f.g, ba, bb), ba, bb) }; }));
    const r = { built: '2026-12-05', tried: fin.tried, passedD: fin.passedD, placeboPassedD: fin.placeboPassedD, finalists: F, holds: F.filter((f) => f.verdict === 'HOLDS').map((f) => f.key) };
    fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(r, null, 1) + '\n');
    console.log(JSON.stringify(F.map((f) => ({ key: f.key, D: f.D.net, C: f.C, Cside: f.Cside, x2: f.Cx2.net, before: f.before2024.net, holm: f.holm, v: f.verdict })), null, 1)); }
}
