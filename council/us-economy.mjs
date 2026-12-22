// Council · the US economy and the Treasury yield curve (22 Dec 2026, owner: "Improve Markets and Macro", with a terminal's FED and TREAS
// screens as the example), for the Markets page's Monitor and the Macro desk.
//
// FRED's keyless CSV (the St. Louis Fed; checked on 22 Dec 2026, every series current): the eleven Treasury maturities as of the latest day,
// a month and a year before; and the releases that move the Fed, each as its latest print, the one before, a year ago and its last two years.
//  - A change over a year or a month is matched by DATE, never by position: a month nobody published (October 2025) must not shift the sums.
//  - The figures are the latest revised ones, not the first prints: the Red folder study keeps those.
// A failed series keeps its last good entry; a file younger than five hours is not fetched again. Information only: no rule, size or trade
// reads it. Usage: node council/us-economy.mjs [dataDir]
import fs from 'node:fs';
import path from 'node:path';
import { parse, url } from './crucial.mjs';

export const TENORS = [['1M', 'DGS1MO', 1 / 12], ['3M', 'DGS3MO', 0.25], ['6M', 'DGS6MO', 0.5], ['1Y', 'DGS1', 1], ['2Y', 'DGS2', 2], ['3Y', 'DGS3', 3], ['5Y', 'DGS5', 5], ['7Y', 'DGS7', 7], ['10Y', 'DGS10', 10], ['20Y', 'DGS20', 20], ['30Y', 'DGS30', 30]];
// as: 'yoy' per cent over the same month a year before, 'mom' per cent over the month before, 'diff' change on the month before, 'level'
export const ECON = {
  cpi: { id: 'CPIAUCNS', g: 'Inflation', label: 'CPI', sub: 'over a year', as: 'yoy', unit: '%', f: 'm' },
  corecpi: { id: 'CPILFENS', g: 'Inflation', label: 'Core CPI', sub: 'no food or energy, over a year', as: 'yoy', unit: '%', f: 'm' },
  corepce: { id: 'PCEPILFE', g: 'Inflation', label: 'Core PCE', sub: 'the Fed’s own gauge, goal 2%', as: 'yoy', unit: '%', f: 'm', goal: 2 },
  wages: { id: 'CES0500000003', g: 'Jobs', label: 'Hourly pay', sub: 'over a year', as: 'yoy', unit: '%', f: 'm' },
  payrolls: { id: 'PAYEMS', g: 'Jobs', label: 'Payrolls', sub: 'jobs added in the month', as: 'diff', unit: 'k', f: 'm' },
  unemp: { id: 'UNRATE', g: 'Jobs', label: 'Unemployment', sub: 'share of the workforce', as: 'level', unit: '%', f: 'm' },
  claims: { id: 'ICSA', g: 'Jobs', label: 'Jobless claims', sub: 'new claims in the week', as: 'level', unit: 'k', f: 'w', scale: 0.001 },
  openings: { id: 'JTSJOL', g: 'Jobs', label: 'Job openings', sub: 'JOLTS', as: 'level', unit: 'm', f: 'm', scale: 0.001 },
  gdp: { id: 'A191RL1Q225SBEA', g: 'Growth', label: 'GDP', sub: 'quarter, yearly pace', as: 'level', unit: '%', f: 'q' },
  retail: { id: 'RSAFS', g: 'Growth', label: 'Retail sales', sub: 'over the month', as: 'mom', unit: '%', f: 'm' },
  indpro: { id: 'INDPRO', g: 'Growth', label: 'Industrial output', sub: 'over a year', as: 'yoy', unit: '%', f: 'm' },
  sentiment: { id: 'UMCSENT', g: 'Growth', label: 'Consumer sentiment', sub: 'Michigan survey', as: 'level', unit: '', f: 'm' },
  starts: { id: 'HOUST', g: 'Growth', label: 'Housing starts', sub: 'yearly pace', as: 'level', unit: 'k', f: 'm' }
};
const FED = { hi: 'DFEDTARU', lo: 'DFEDTARL' }, MAX_AGE_H = 5, OLD = { w: 24, m: 100, q: 220 };
const DEC = { '%': 1, k: 0, m: 2, '': 1 }, round = (v, d) => { const r = Math.round(v * 10 ** d) / 10 ** d; return r === 0 ? 0 : r; };
const back = (day, months) => { const d = new Date(day + 'T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() - months); return d.toISOString().slice(0, 10); };

// raw rows [[date, value]] → the series as it is read; a value whose comparison month is missing is left out
export function shape(spec, rows) {
  const at = new Map(rows), k = spec.scale || 1, d = DEC[spec.unit] ?? 1;
  return rows.flatMap(([day, v]) => {
    if (spec.as === 'level') return [[day, round(v * k, d)]];
    const b = at.get(back(day, spec.as === 'yoy' ? 12 : 1)); if (b == null || !b) return [];
    return [[day, round(spec.as === 'diff' ? (v - b) * k : (v / b - 1) * 100, d)]];
  });
}
export function item(spec, rows, now = new Date()) {
  const s = shape(spec, rows || []); if (s.length < 5) return null;
  const last = s[s.length - 1]; if ((now - Date.parse(last[0])) / 864e5 > OLD[spec.f]) return null;
  const keep = { w: 104, m: 25, q: 12 }[spec.f], yr = back(last[0], 12), old = spec.f === 'w' ? s.filter((x) => x[0] <= yr).pop() : s.find((x) => x[0] === yr);
  return { g: spec.g, label: spec.label, sub: spec.sub, unit: spec.unit, f: spec.f, ...(spec.goal ? { goal: spec.goal } : {}), v: last[1], date: last[0], prev: s[s.length - 2][1], prevDate: s[s.length - 2][0], y1: old ? old[1] : null, hist: s.slice(-keep) };
}
// the curve on the newest day every maturity has, and on the last trading day a month and a year before it
export function curve(rowsBy, now = new Date()) {
  const M = TENORS.map(([, id]) => new Map(rowsBy[id] || [])); if (M.some((m) => m.size < 200)) return null;
  const days = [...M[8].keys()].filter((d) => M.every((m) => m.has(d))), last = days[days.length - 1]; if (!last || (now - Date.parse(last)) / 864e5 > 12) return null;
  const on = (day) => (day ? { date: day, y: M.map((m) => m.get(day)) } : null), before = (n) => on(days.filter((d) => d <= back(last, n)).pop());
  const two = M[4], ten = M[8], gap = days.slice(-520).map((d) => [d, round((ten.get(d) - two.get(d)) * 100, 0)]);
  return { t: TENORS.map((x) => x[0]), now: on(last), m1: before(1), y1: before(12), gap: gap.filter((x, i) => i % 5 === (gap.length - 1) % 5) };
}
export function build(rowsBy, at, now = new Date()) {
  const econ = {}; for (const [k, s] of Object.entries(ECON)) { const x = item(s, rowsBy[s.id], now); if (x) econ[k] = x; }
  const end = (id) => { const r = rowsBy[id]; return r && r.length ? r[r.length - 1] : null; }, hi = end(FED.hi), lo = end(FED.lo);
  let fed = null; if (hi && lo) { const was = rowsBy[FED.hi].findLast((x) => x[1] !== hi[1]), i = was ? rowsBy[FED.hi].indexOf(was) + 1 : 0; fed = { lo: lo[1], hi: hi[1], date: hi[0], since: was ? rowsBy[FED.hi][i][0] : null, move: was ? round((hi[1] - was[1]) * 100, 0) : null }; }
  // the Sahm reading: the three-month average of unemployment less its lowest three-month average of the year before; 0.5 marked past recessions early
  let sahm = null; const U = rowsBy.UNRATE || []; if (U.length > 15) { const a = U.map((x, i) => (i < 2 ? null : (U[i][1] + U[i - 1][1] + U[i - 2][1]) / 3)).slice(2); sahm = { v: round(a[a.length - 1] - Math.min(...a.slice(-13, -1)), 2), date: U[U.length - 1][0] }; }
  return { v: 1, at, src: 'FRED (St. Louis Fed), fred.stlouisfed.org', note: 'Latest revised figures, not the first prints. Information only; paper desk.', fed, sahm, econ, curve: curve(rowsBy, now) };
}
async function get(u) {
  const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (macro desk; public data)', accept: 'text/csv,*/*' }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error('FRED ' + r.status); return r.text();
}
export async function run({ dir = 'data', getImpl = get, log = console.log, now = new Date() } = {}) {
  const f = path.join(dir, 'macro', 'us-economy.json'); let old = null; try { old = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { /* none */ }
  if (old && old.at && now - Date.parse(old.at) < MAX_AGE_H * 36e5) { log('us-economy: fresh, kept'); return old; }
  const ids = [...TENORS.map((x) => x[1]), ...Object.values(ECON).map((x) => x.id), FED.hi, FED.lo], rows = {}, from = (now.getUTCFullYear() - 4) + '-01-01';
  let i = 0; const work = async () => { while (i < ids.length) { const id = ids[i++]; try { rows[id] = parse(await getImpl(url(id) + '&cosd=' + from)); } catch (e) { log('us-economy: ' + id + ' failed (' + (e && e.message) + ')'); } } };
  await Promise.all([work(), work(), work()]);
  const out = build(rows, now.toISOString(), now), n = Object.keys(out.econ).length;
  if (n < 6 && !out.curve) throw new Error('only ' + n + ' series parsed; the last good file is kept');
  if (old) { for (const [k, v] of Object.entries(old.econ || {})) if (!out.econ[k] && ECON[k]) out.econ[k] = v; for (const k of ['fed', 'sahm', 'curve']) if (!out[k]) out[k] = old[k] || null; }
  fs.mkdirSync(path.dirname(f), { recursive: true }); const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(out) + '\n'); fs.renameSync(tmp, f);
  log('us-economy: ' + n + ' releases' + (out.curve ? ', curve of ' + out.curve.now.date : '')); return out;
}
if (import.meta.url === `file://${process.argv[1]}`) run({ dir: process.argv[2] || 'data' }).catch((e) => { console.error('us-economy failed:', e && e.message); process.exitCode = 0; });
