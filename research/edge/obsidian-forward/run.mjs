// Obsidian live set: the forward record (PREREGISTRATION.md, 2 Dec 2026). Paper research only: it reads the desk's own records
// and changes nothing.   node research/edge/obsidian-forward/run.mjs run <council-data dir> <out.json>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const START = Date.UTC(2026, 11, 3) / 1000;
export const RULES = ['g1', 'g2', 'g3', 'j1', 'j2', 'f1', 'l8', 'l9'];
export const COST = { nas100: (r) => 0.000054 * r.entry, xau: () => 0.20, usdjpy: () => 0.0081 };
export const MIN = 50, CHECK = [150, 300];
const marketOf = (r) => r.market || 'xau', ruleOf = (r) => String(r.kind || '').replace('obsidian-', '');

export function trades(records) {
  const out = [];
  for (const r of records || []) {
    if (!r || !RULES.includes(ruleOf(r)) || !(r.t >= START) || r.status === 'open' || r.R == null || !Number.isFinite(+r.R)) continue;
    const mk = marketOf(r), cost = COST[mk], dist = Math.abs(r.entry - r.stop); if (!cost || !(dist > 0)) continue;
    if (mk === 'nas100' && new Date(r.t * 1000).getUTCHours() >= 20) continue;
    const c = cost(r) / dist;
    out.push({ id: r.id, rule: ruleOf(r), market: mk, t: r.t, day: new Date((r.endT || r.t) * 1000).toISOString().slice(0, 10), gross: +r.R, cost: +c.toFixed(4), net: +(+r.R - c).toFixed(4) });
  }
  return out.sort((a, b) => a.t - b.t);
}
export function dayT(T) {
  const by = new Map(); for (const x of T) by.set(x.day, (by.get(x.day) || 0) + x.net);
  const v = [...by.values()], n = v.length; if (n < 5) return null;
  const m = v.reduce((a, b) => a + b, 0) / n, sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1));
  return sd > 0 ? +(m / (sd / Math.sqrt(n))).toFixed(2) : null;
}
const stat = (T) => { const n = T.length, tot = T.reduce((a, x) => a + x.net, 0); return { n, wins: T.filter((x) => x.net > 0).length, net: n ? +(tot / n).toFixed(3) : null, total: +tot.toFixed(2), gross: +T.reduce((a, x) => a + x.gross, 0).toFixed(2), dayT: dayT(T) }; };
// the reading at n trades, by the pre-registered checkpoints; the first 'fails' / 'confirmed forward' stands
export function reading(T) {
  if (T.length < MIN) return { reading: 'too few', crossed: {} };
  const crossed = {}; let final = null;
  for (const k of CHECK) { if (T.length < k) break; const s = stat(T.slice(0, k)), up = s.net > 0 && s.dayT != null && s.dayT >= 2;
    crossed[k] = s.net <= 0 ? (k === 300 ? 'fails' : 'fails so far') : up ? (k === 300 ? 'confirmed forward' : 'holds so far') : 'not shown';
    if (!final && (crossed[k] === 'fails' || crossed[k] === 'confirmed forward')) final = crossed[k]; }
  const last = Object.values(crossed).pop();
  return { reading: final || last || 'counting (first checkpoint at 150 trades)', crossed };
}
export function build(records, at) {
  const T = trades(records), s = stat(T), rd = reading(T);
  const byRule = {}; for (const k of RULES) { const x = T.filter((t) => t.rule === k); if (x.length) byRule[k] = stat(x); }
  const sgn = (v) => (v == null ? 'n/a' : (v >= 0 ? '+' : '') + v);
  return { study: 'obsidian-forward', start: '2026-12-03', dataEnd: at || null, rules: RULES, ...s, byRule, ...rd,
    verdict: `${rd.reading === 'confirmed forward' ? 'PASS' : rd.reading === 'fails' ? 'FAIL' : 'INCONCLUSIVE so far'} (forward record from 2026-12-03: ${rd.reading}, n ${s.n}, ${sgn(s.net)}R a trade after the pre-set cost, total ${sgn(s.total)}R)`,
    trades: T.slice(-400) };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]) && process.argv[2] === 'run') {
  const dir = process.argv[3], out = process.argv[4];
  const D = JSON.parse(fs.readFileSync(path.join(dir, 'obsidian', 'desk.json'), 'utf8'));   // a file that does not parse stops the run: nothing is written
  const res = build(D.records, D.at); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(res, null, 1) + '\n');
  console.log(res.verdict);
}
