// auto4-yen-holdout (28 Nov 2026): the 383 frozen USD/JPY and EUR/JPY rules of the auto-4 run on 2007-2020 (PREREGISTRATION.md)
// node research/edge/auto4-yen-holdout/run.mjs [outDir]   (candles: the shared 5-minute cache, EDGE_DATA)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as K from '../_lib/edgekit.mjs';
import { build, setOf } from '../auto-researcher/engine.mjs';
import { test, WIN } from '../gold-h4-ef-holdout/run.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const FROZEN = JSON.parse(fs.readFileSync(path.join(HERE, 'family.json'), 'utf8'));
export const MARKETS = ['usdjpy', 'eurjpy'];
const pOne = (t) => { const z = Math.abs(t) / Math.SQRT2, k = 1 / (1 + 0.3275911 * z), erf = 1 - (((((1.061405429 * k - 1.453152027) * k) + 1.421413741) * k - 0.284496736) * k + 0.254829592) * k * Math.exp(-z * z), p = 0.5 * (1 - erf); return t > 0 ? p : 1 - p; };
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0; };
// Holm over the two primaries (one-sided p of the month t), then each primary's own conditions
export function verdicts(P) {
  const ks = Object.keys(P), ps = ks.map((k) => pOne(P[k].all.t)), order = ks.map((k, i) => i).sort((a, b) => ps[a] - ps[b]), holm = {};
  let run = 0; order.forEach((i, r) => { run = Math.max(run, Math.min(1, ps[i] * (ks.length - r))); holm[ks[i]] = +run.toFixed(5); });
  const out = {}; for (const k of ks) { const x = P[k];
    out[k] = { holm: holm[k], pass: x.all.n >= 100 && x.all.mean > 0 && x.all.t >= 2 && holm[k] < 0.05 && x.halves.every((h) => h.mean > 0) && x.flip.mean < 0 }; }
  return out;
}
export function familyOf(rows) {
  const pos = rows.filter((r) => r.mean > 0).length, mm = med(rows.map((r) => r.mean));
  return { positive: pos, of: rows.length, medianMean: +mm.toFixed(4), medianT: +med(rows.map((r) => r.t)).toFixed(2), holds: pos >= (2 / 3) * rows.length && mm > 0 };
}

async function main() {
  const out = process.argv[2] || HERE, sets = {}, P = {}, fam = {}, rows = [];
  for (const mk of MARKETS) sets[mk] = setOf(build(K.load(mk, '5m', { from: '2006-01-01', to: '2021-03-01' }), 300, 900), mk);
  for (const mk of MARKETS) {
    const lead = FROZEN.rules.find((r) => r.group === FROZEN.primary[mk]).g, set = sets[mk];
    const years = {}; for (let y = 2007; y <= 2020; y++) years[y] = test(set, lead, Date.UTC(y, 0, 1) / 1000, Date.UTC(y + 1, 0, 1) / 1000);
    P[mk] = { group: FROZEN.primary[mk], all: test(set, lead, WIN.from, WIN.to), beforeCosts: test(set, lead, WIN.from, WIN.to, { noCost: true }),
      flip: test(set, lead, WIN.from, WIN.to, { flip: true }), halves: [test(set, lead, WIN.from, WIN.mid), test(set, lead, WIN.mid, WIN.to)], years };
  }
  for (const r of FROZEN.rules) rows.push({ group: r.group, mk: r.g.mk, side: r.g.side, research: r.ALL, ...test(sets[r.g.mk], r.g, WIN.from, WIN.to) });
  for (const mk of MARKETS) { const m = rows.filter((r) => r.mk === mk); fam[mk] = { all: familyOf(m), long: familyOf(m.filter((r) => r.side === 'long')), both: familyOf(m.filter((r) => r.side !== 'long')) }; }
  const V = verdicts(P), verdict = Object.values(V).some((v) => v.pass) ? 'PASS' : 'FAIL';
  const res = { study: 'auto4-yen-holdout', built: new Date().toISOString().slice(0, 10), verdict, primaries: Object.fromEntries(MARKETS.map((k) => [k, { ...P[k], ...V[k] }])), family: fam, rules: rows };
  fs.writeFileSync(path.join(out, 'result.json'), JSON.stringify(res, null, 1) + '\n');
  console.log(JSON.stringify({ verdict, V, P: Object.fromEntries(MARKETS.map((k) => [k, { all: P[k].all, gross: P[k].beforeCosts, flip: P[k].flip, halves: P[k].halves }])), fam }, null, 1));
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main();
