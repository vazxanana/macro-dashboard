// gold-recent-m5: gold-robust-search's grid on M5 (location: a standing M15 engulf zone), 2024 to today, chosen on 2024-01 to
// 2025-06, confirmed on 2025-07 to 2026-12-04. PREREGISTRATION.md (committed alone first) fixes the grid, selection and tests.
//   node search.mjs discover <cache dir> <part 0-3>   -> discover-<part>.json (reads candles before 2025-07-01 only)
//   node search.mjs pick                              -> finalists.json
//   node search.mjs confirm <cache dir> <extra file>  -> result.json
import fs from 'node:fs'; import path from 'node:path';
import { TRIGS, key, family, load, setOf, trades, stats } from '../gold-robust-search/search.mjs';
import { PERIODS, sideStats, passesD, pick, judge } from '../gold-recent-search/search.mjs';
import { build, prep, toArrays } from '../auto-researcher/engine.mjs';

export const HOLD5 = 96;
export function grid() { const out = [];
  for (const trig of TRIGS) for (const ctx of [null, { tf: '15m', kind: 'zone', life: 24 }]) for (const trend of ['none', 'with'])
    for (const entry of [{ kind: 'mkt' }, { kind: 'lim', k: 0.5, wait: 6 }]) for (const st of [['atr', 1.5], ['atr', 3], ['cdl', 0]])
      for (const rr of [1, 2, 3]) for (const hours of [null, [7, 12], [12, 17]])
        out.push({ mk: 'xau', tf: '5m', trig: [trig], ctx, trend, entry, stopMode: st[0], stop: st[1], rr, hours, side: 'both', dows: null, vol: 'none', volP: 0.5, hold: HOLD5, snrDir: false });
  return out; }
// the robust search's set (15m-1d) plus the M5 candles themselves
export function setOf5(m5) { const set = setOf(m5), D = prep(toArrays(build(m5, 300, 300)), 'xau'); D.sec = 300; D.tf = '5m'; D.cost = 0.30; D.costRel = 0; set['5m'] = D; return set; }

const HERE = path.dirname(new URL(import.meta.url).pathname);
if (process.argv[1]?.endsWith('gold-recent-m5/search.mjs')) { const [, , stage, dir, part] = process.argv;
  if (stage === 'discover') { const set = setOf5(load(dir, PERIODS.D[1])), G = grid(), [a, b] = PERIODS.D, rows = []; let k = 0;
    for (let i = 0; i < G.length; i++) { if (i % 4 !== +part) continue; const g = G[i], T = trades(set, g, a, b), P = trades(set, g, a, b, 1, true);
      rows.push({ i, key: key(g), D: stats(T, a, b), Dside: sideStats(T), placeboD: stats(P, a, b), placeboDside: sideStats(P) });
      if (++k % 200 === 0) console.error(part, k); }
    fs.writeFileSync(path.join(HERE, `discover-${part}.json`), JSON.stringify({ rows })); }
  if (stage === 'pick') { const G = grid(), rows = []; for (let p = 0; p < 4; p++) for (const r of JSON.parse(fs.readFileSync(path.join(HERE, `discover-${p}.json`))).rows) rows.push({ ...r, g: G[r.i] });
    const F = pick(rows), pass = rows.filter(passesD).length, placebo = rows.filter((r) => passesD({ D: r.placeboD, Dside: r.placeboDside })).length;
    fs.writeFileSync(path.join(HERE, 'finalists.json'), JSON.stringify({ tried: rows.length, passedD: pass, placeboPassedD: placebo, positive: rows.filter((r) => r.D.net > 0).length, placeboPositive: rows.filter((r) => r.placeboD.net > 0).length, finalists: F.map((r) => ({ i: r.i, key: r.key, family: family(r.g), D: r.D, Dside: r.Dside, g: r.g })) }, null, 1) + '\n');
    console.log('tried', rows.length, 'passed D', pass, 'placebo passed', placebo); for (const r of F) console.log(r.key, JSON.stringify(r.D), JSON.stringify(r.Dside)); }
  if (stage === 'confirm') { const fin = JSON.parse(fs.readFileSync(path.join(HERE, 'finalists.json'))), set = setOf5(load(dir, Infinity, process.argv[4] || null)), [ca, cb] = PERIODS.C, [ba, bb] = PERIODS.before;
    const F = judge(fin.finalists.map((f) => { const T = trades(set, f.g, ca, cb);
      return { ...f, C: stats(T, ca, cb), Cside: sideStats(T), Cx2: stats(trades(set, f.g, ca, cb, 2), ca, cb), before2024: stats(trades(set, f.g, ba, bb), ba, bb) }; }));
    const r = { built: '2026-12-05', tried: fin.tried, passedD: fin.passedD, placeboPassedD: fin.placeboPassedD, finalists: F, holds: F.filter((f) => f.verdict === 'HOLDS').map((f) => f.key) };
    fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(r, null, 1) + '\n');
    console.log(JSON.stringify(F.map((f) => ({ key: f.key, D: f.D.net, C: f.C, Cside: f.Cside, x2: f.Cx2.net, before: f.before2024.net, holm: f.holm, v: f.verdict })), null, 1)); }
}
