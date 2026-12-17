// Council · the crucial series (11 Dec 2026, owner: "I want crucial data for each one", for the Markets page).
//
// A short list of the public series that matter most to the markets the page lists, one reading each, from FRED's keyless CSV
// (fred.stlouisfed.org/graph/fredgraph.csv, checked from this machine on 11 Dec 2026, every one current):
//  - daily: the US 10-year real yield and the inflation the bond market prices over ten years (gold's rival and the dollar's
//    anchor), the broad trade-weighted dollar, the VIX, the high-yield and investment-grade credit spreads, the 10-year less
//    2-year curve, Henry Hub natural gas;
//  - weekly: the St. Louis and Chicago financial stress indexes;
//  - monthly (the IMF's price series): iron ore, copper, aluminium, nickel, wheat, and European and Japanese gas.
// Each series is kept as its latest value and date, its changes over about a week, a month, three months and a year, and its place
// in the last year's range (percentile). The page decides which series sit beside which market and says why. A failed series keeps its
// last good entry; a file younger than five hours is not fetched again. Information only: no rule, size or trade reads it.
// Usage: node council/crucial.mjs [dataDir]
import fs from 'node:fs';
import path from 'node:path';

// kind: 'diff' = a rate or index (changes in points), 'pct' = a price (changes in per cent). freq: d daily, w weekly, m monthly.
export const SERIES = {
  real10: { id: 'DFII10', label: 'US 10-year real yield', unit: '%', kind: 'diff', freq: 'd' },
  be10: { id: 'T10YIE', label: 'Inflation priced in over 10 years', unit: '%', kind: 'diff', freq: 'd' },
  dollar: { id: 'DTWEXBGS', label: 'Broad US dollar index', unit: '', kind: 'pct', freq: 'd' },
  vix: { id: 'VIXCLS', label: 'VIX (stock market fear)', unit: '', kind: 'diff', freq: 'd' },
  hy: { id: 'BAMLH0A0HYM2', label: 'High-yield credit spread', unit: '%', kind: 'diff', freq: 'd' },
  ig: { id: 'BAMLC0A0CM', label: 'Investment-grade credit spread', unit: '%', kind: 'diff', freq: 'd' },
  curve: { id: 'T10Y2Y', label: 'US yield curve (10-year less 2-year)', unit: '%', kind: 'diff', freq: 'd' },
  gas: { id: 'DHHNGSP', label: 'Henry Hub natural gas', unit: '$/MMBtu', kind: 'pct', freq: 'd' },
  stress: { id: 'STLFSI4', label: 'St. Louis financial stress index', unit: '', kind: 'diff', freq: 'w' },
  fci: { id: 'NFCI', label: 'Chicago financial conditions index', unit: '', kind: 'diff', freq: 'w' },
  iron: { id: 'PIORECRUSDM', label: 'Iron ore', unit: '$/t', kind: 'pct', freq: 'm' },
  copper: { id: 'PCOPPUSDM', label: 'Copper (spot)', unit: '$/t', kind: 'pct', freq: 'm' },
  alum: { id: 'PALUMUSDM', label: 'Aluminium', unit: '$/t', kind: 'pct', freq: 'm' },
  nickel: { id: 'PNICKUSDM', label: 'Nickel', unit: '$/t', kind: 'pct', freq: 'm' },
  wheat: { id: 'PWHEAMTUSDM', label: 'Wheat', unit: '$/t', kind: 'pct', freq: 'm' },
  eugas: { id: 'PNGASEUUSDM', label: 'European natural gas', unit: '$/MMBtu', kind: 'pct', freq: 'm' },
  jpgas: { id: 'PNGASJPUSDM', label: 'Japanese LNG', unit: '$/MMBtu', kind: 'pct', freq: 'm' }
};
const BACK = { d: [5, 21, 63, 252], w: [1, 4, 13, 52], m: [1, 3, 6, 12] };   // observations back for the four changes
const MAX_AGE_H = 5;
const num = (x) => { const v = parseFloat(x); return Number.isFinite(v) ? v : null; };
const r3 = (v) => Math.round(v * 1000) / 1000;

export const url = (id) => `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}`;
// FRED csv → [[date, value]] oldest first ('.' is a missing day)
export function parse(csv) {
  return String(csv || '').trim().split(/\r?\n/).slice(1).map((l) => l.split(',')).filter((r) => r.length === 2 && /^\d{4}-\d{2}-\d{2}$/.test(r[0]) && num(r[1]) != null).map((r) => [r[0], num(r[1])]);
}
// latest value, the four changes and the percentile of the latest within the observations of the last year
export function summarize(spec, rows, now = new Date()) {
  if (!rows || rows.length < 14) return null;
  const last = rows[rows.length - 1], ageDays = (now - Date.parse(last[0] + 'T00:00:00Z')) / 864e5;
  if (ageDays > { d: 12, w: 21, m: 75 }[spec.freq]) return null;
  const b = BACK[spec.freq], ch = b.map((n) => { const p = rows[rows.length - 1 - n]; if (!p) return null; return spec.kind === 'pct' ? (p[1] ? r3((last[1] / p[1] - 1) * 100) : null) : r3(last[1] - p[1]); });
  const yr = rows.slice(-(b[3] + 1)), pct = yr.length >= Math.min(b[3], 12) ? Math.round(yr.filter((x) => x[1] <= last[1]).length / yr.length * 100) : null;
  return { v: r3(last[1]), date: last[0], ch1: ch[0], ch2: ch[1], ch3: ch[2], ch4: ch[3], pct, lo: r3(Math.min(...yr.map((x) => x[1]))), hi: r3(Math.max(...yr.map((x) => x[1]))) };
}
export function build(rowsByKey, at, now = new Date()) {
  const series = {};
  for (const [k, spec] of Object.entries(SERIES)) { const s = summarize(spec, rowsByKey[k], now); if (s) series[k] = { label: spec.label, unit: spec.unit, kind: spec.kind, freq: spec.freq, ...s }; }
  return { v: 1, at, src: 'FRED (St. Louis Fed): market, credit and IMF commodity series, fred.stlouisfed.org', note: 'Public series as published. Information only; paper desk.', series };
}

async function get(u) {
  const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (macro desk; public data)', accept: 'text/csv,*/*' }, signal: AbortSignal.timeout(40000) });
  if (!r.ok) throw new Error('FRED ' + r.status); return r.text();
}
export async function run({ dir = 'data', getImpl = get, log = console.log, now = new Date() } = {}) {
  const f = path.join(dir, 'macro', 'crucial.json');
  let old = null; try { old = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { /* none */ }
  if (old && old.at && now - Date.parse(old.at) < MAX_AGE_H * 36e5) { log('crucial: fresh, kept'); return old; }
  const rows = {};
  for (const [k, spec] of Object.entries(SERIES)) { try { rows[k] = parse(await getImpl(url(spec.id))); } catch (e) { log('crucial: ' + k + ' failed (' + (e && e.message) + ')'); } await new Promise((r) => setTimeout(r, 250)); }
  const out = build(rows, now.toISOString(), now);
  if (old && old.series) for (const [k, v] of Object.entries(old.series)) if (!out.series[k]) out.series[k] = v;   // a failed series keeps its last entry
  const n = Object.keys(out.series).length;
  if (n < 8) throw new Error('only ' + n + ' series parsed; the last good file is kept');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(out) + '\n'); fs.renameSync(tmp, f);
  log('crucial: ' + n + ' series');
  return out;
}
if (import.meta.url === `file://${process.argv[1]}`) run({ dir: process.argv[2] || 'data' }).catch((e) => { console.error('crucial failed:', e && e.message); process.exitCode = 0; });
