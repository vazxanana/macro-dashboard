// gold-bos-london-neighbours: the M30 BOS London rule's 486 neighbours on the months none was chosen on (PREREGISTRATION.md).
//   node study.mjs <cache dir> <extra file>   -> result.json
import fs from 'node:fs'; import path from 'node:path';
import { load, setOf, trades, stats } from '../gold-robust-search/search.mjs';
import { G } from '../gold-bos-london-exec/orders.mjs';

const U = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const PERIODS = { C: [U(2025, 6), U(2026, 11, 5)], D: [U(2024), U(2025, 6)], before: [U(2020), U(2024)] };
export const AXES = { P: [2, 3], k: [0.25, 0.5, 0.75], wait: [3, 6, 12], stop: [2, 3, 4], rr: [1.5, 2, 3], hours: [[6, 11], [7, 12], [8, 13]] };
export function neighbours() { const out = [];
  for (const P of AXES.P) for (const k of AXES.k) for (const wait of AXES.wait) for (const stop of AXES.stop) for (const rr of AXES.rr) for (const hours of AXES.hours)
    out.push({ ...G, trig: [{ kind: 'bo', P, bo: 'bos' }], entry: { kind: 'lim', k, wait }, stop, rr, hours, set: { P, k, wait, stop, rr, hours: hours.join('-') } });
  return out; }
const med = (v) => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export function summary(rows, p, key = 'net') { const v = rows.map((r) => r[p][key]); return { share: +(v.filter((x) => x > 0).length / v.length).toFixed(3), median: +med(v).toFixed(4) }; }

const HERE = path.dirname(new URL(import.meta.url).pathname);
if (process.argv[1]?.endsWith('gold-bos-london-neighbours/study.mjs')) {
  const set = setOf(load(process.argv[2], Infinity, process.argv[3] || null)), N = neighbours(), rows = [];
  for (const g of N) { const r = { set: g.set };
    for (const [p, [a, b]] of Object.entries(PERIODS)) { r[p] = stats(trades(set, g, a, b), a, b); r[p + 'Flip'] = stats(trades(set, g, a, b, 1, true), a, b); }
    rows.push(r); }
  const C = summary(rows, 'C'), Cf = summary(rows, 'CFlip'), tests = { T1: C.share >= 0.75, T2: C.median >= 0.10, T3: Cf.share <= 0.5 };
  const bySetting = Object.fromEntries(Object.keys(AXES).map((ax) => [ax, Object.fromEntries(AXES[ax].map((v) => { const key = Array.isArray(v) ? v.join('-') : v;
    const sub = rows.filter((r) => String(r.set[ax]) === String(key)); return [key, { n: sub.length, medianC: +med(sub.map((r) => r.C.net)).toFixed(4), shareC: +(sub.filter((r) => r.C.net > 0).length / sub.length).toFixed(3) }]; }))]));
  const r = { built: '2026-12-05', rules: rows.length, verdict: tests.T1 && tests.T2 && tests.T3 ? 'PASS' : 'FAIL', tests,
    C, CFlip: Cf, D: summary(rows, 'D'), DFlip: summary(rows, 'DFlip'), before: summary(rows, 'before'), beforeFlip: summary(rows, 'beforeFlip'),
    CmonthT2: +(rows.filter((r) => r.C.monthT >= 2).length / rows.length).toFixed(3), CmedianN: med(rows.map((r) => r.C.n)), bySetting,
    rows: rows.map((r) => ({ set: r.set, C: [r.C.n, r.C.net, r.C.monthT], D: [r.D.n, r.D.net, r.D.monthT], before: [r.before.n, r.before.net, r.before.monthT], CFlip: r.CFlip.net })) };
  fs.writeFileSync(path.join(HERE, 'result.json'), JSON.stringify(r) + '\n');
  console.log(JSON.stringify({ verdict: r.verdict, tests, C, CFlip: Cf, D: r.D, DFlip: r.DFlip, before: r.before, beforeFlip: r.beforeFlip, CmonthT2: r.CmonthT2, CmedianN: r.CmedianN }, null, 1));
  console.log(JSON.stringify(bySetting));
}
