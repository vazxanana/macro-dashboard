// gold-h4-ef-holdout (28 Nov 2026): the 56 frozen gold H4 engulf-failure rules of the auto-4 run on 2007-2020 (PREREGISTRATION.md)
// node research/edge/gold-h4-ef-holdout/run.mjs [outDir]   (candles: the shared 5-minute cache, EDGE_DATA)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as K from '../_lib/edgekit.mjs';
import { build, setOf, simulate4, summary } from '../auto-researcher/engine.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const FAMILY = JSON.parse(fs.readFileSync(path.join(HERE, 'family.json'), 'utf8')).rules;
export const LEAD = 'xau|4h|ef96|noctx|mkt|atr|both|none|3|3';
export const WIN = { from: Date.UTC(2007, 0, 1) / 1000, to: Date.UTC(2021, 0, 1) / 1000, mid: Date.UTC(2014, 0, 1) / 1000 };

const find = (D, x) => { let lo = 0, hi = D.n; while (lo < hi) { const m = (lo + hi) >> 1; if (D.t[m] < x) lo = m + 1; else hi = m; } return lo; };
// a rule on [a, b) of its working timeframe; `free` cost = 0 gives the before-cost figure
export function test(set, g, a, b, { flip = false, noCost = false } = {}) {
  const D = set[g.tf], keep = D.cost; if (noCost) D.cost = 0;
  try { return summary(simulate4(set, g, find(D, a), find(D, b), flip)); } finally { D.cost = keep; }
}
export function verdict(lead, flip, halves, fam) {
  const ok = lead.n >= 100 && lead.mean > 0 && lead.t >= 2 && halves.every((h) => h.mean > 0) && flip.mean < 0;
  const pos = fam.filter((r) => r.mean > 0).length, med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0; };
  const medMean = med(fam.map((r) => r.mean)), medT = med(fam.map((r) => r.t));
  return { primary: ok ? 'PASS' : 'FAIL', family: { positive: pos, of: fam.length, medianMean: +medMean.toFixed(4), medianT: +medT.toFixed(2), holds: pos >= (2 / 3) * fam.length && medMean > 0 } };
}

async function main() {
  const out = process.argv[2] || HERE;
  const five = K.load('xau', '5m', { from: '2006-01-01', to: '2021-03-01' });
  const set = setOf(build(five, 300, 900), 'xau');
  const lead = FAMILY.find((r) => r.group === LEAD).g, all = test(set, lead, WIN.from, WIN.to);
  const flip = test(set, lead, WIN.from, WIN.to, { flip: true }), gross = test(set, lead, WIN.from, WIN.to, { noCost: true });
  const halves = [test(set, lead, WIN.from, WIN.mid), test(set, lead, WIN.mid, WIN.to)];
  const years = {}; for (let y = 2007; y <= 2020; y++) years[y] = test(set, lead, Date.UTC(y, 0, 1) / 1000, Date.UTC(y + 1, 0, 1) / 1000);
  const sides = { long: test(set, { ...lead, side: 'long' }, WIN.from, WIN.to), short: test(set, { ...lead, side: 'short' }, WIN.from, WIN.to) };
  const fam = FAMILY.map((r) => ({ group: r.group, research: r.ALL, ...test(set, r.g, WIN.from, WIN.to) }));
  const V = verdict(all, flip, halves, fam);
  const res = { study: 'gold-h4-ef-holdout', built: new Date().toISOString().slice(0, 10), candles: { m15: set['15m'].n, h4: set['4h'].n, first: five[0] && new Date(five[0].t * 1000).toISOString() },
    verdict: V.primary, family: V.family, lead: { group: LEAD, afterCosts: all, beforeCosts: gross, flipped: flip, halves, years, sides }, rules: fam };
  fs.writeFileSync(path.join(out, 'result.json'), JSON.stringify(res, null, 1) + '\n');
  console.log(JSON.stringify({ verdict: V, lead: all, gross, flip, halves, sides }, null, 1));
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main();
