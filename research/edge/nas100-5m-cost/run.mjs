// nas100-5m-cost: the auto-researcher's NAS100 5-minute results at the demo's measured spread (PREREGISTRATION.md).
//   node --use-env-proxy run.mjs [cache dir]   (MD_BASE = the candle service)
import fs from 'node:fs';
import { loadSet6, simulate4 } from '../auto-researcher/engine.mjs';
const HERE = new URL('.', import.meta.url).pathname, UTC = (y, m = 0, d = 1) => Date.UTC(y, m, d) / 1000;
export const FROM = UTC(2025), SPLIT = UTC(2025, 7), TO = UTC(2026, 10, 21), SPREAD = 2.7e-5;
export const PRIMARY = 'nas100|5m|choch2-|noctx|mid12|atr|both|none|1.5|0';
const idx = (D, t) => { let lo = 0, hi = D.n; while (lo < hi) { const m = (lo + hi) >> 1; if (D.t[m] < t) lo = m + 1; else hi = m; } return lo; };
export const monthT = (months) => { const v = [...months.values()]; const n = v.length; if (n < 2) return null; const m = v.reduce((s, x) => s + x, 0) / n;
  const sd = Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1)); return sd > 0 ? +(m / (sd / Math.sqrt(n))).toFixed(2) : null; };
const sum = (o) => ({ n: o.n, mean: o.n ? +(o.sum / o.n).toFixed(4) : null, win: o.n ? +(100 * o.wins / o.n).toFixed(1) : null, t: monthT(o.months) });
export function runRule(set, g, rel) {
  const D = set[g.tf]; D.cost = 0; D.costRel = rel;
  const a = idx(D, FROM), s = idx(D, SPLIT), b = idx(D, TO);
  return { all: sum(simulate4(set, g, a, b)), search: sum(simulate4(set, g, a, s)), check: sum(simulate4(set, g, s, b)) };
}
if (process.argv[1] && process.argv[1].endsWith('run.mjs')) {
  const fam = JSON.parse(fs.readFileSync(HERE + 'family.json', 'utf8'));
  const set = await loadSet6('nas100', process.argv[2] || '/tmp/nq-cache', false);
  const P = fam.find((r) => r.group === PRIMARY && r.found === 'worker-10.json') || fam.find((r) => r.group === PRIMARY);
  const prim = { C0: runRule(set, P.g, 0), C1: runRule(set, P.g, SPREAD), C2: runRule(set, P.g, 2 * SPREAD) };
  const c1 = prim.C1;
  const pass = c1.all.mean > 0 && c1.all.t >= 2 && c1.search.mean > 0 && c1.check.mean > 0 && prim.C2.all.mean > 0;
  const rows = []; for (const r of fam) { const z = runRule(set, r.g, 0).all, c = runRule(set, r.g, SPREAD).all; rows.push({ group: r.group, n: c.n, gross: z.mean, net: c.mean, t: c.t }); }
  const ok = rows.filter((r) => r.n > 0), med = (v) => { v = v.slice().sort((x, y) => x - y); return v[v.length >> 1]; };
  const fam1 = { rules: ok.length, positive: ok.filter((r) => r.net > 0).length, t2: ok.filter((r) => r.net > 0 && r.t >= 2).length,
    medianLost: +med(ok.map((r) => r.gross - r.net)).toFixed(4), medianNet: +med(ok.map((r) => r.net)).toFixed(4), gateFirst: { group: rows[0].group, n: rows[0].n, gross: rows[0].gross, foundN: fam[0].ALL.n, foundMean: fam[0].ALL.mean } };
  const best = ok.filter((r) => r.net > 0).sort((x, y) => y.t - x.t).slice(0, 10);
  const out = { study: 'nas100-5m-cost', built: new Date().toISOString().slice(0, 10), verdict: pass ? 'PASS' : 'FAIL', primary: { group: PRIMARY, found: P.found, ...prim }, family: fam1, bestAfterCost: best };
  fs.writeFileSync(HERE + 'result.json', JSON.stringify(out, null, 1)); console.log(JSON.stringify(out, null, 1));
}
