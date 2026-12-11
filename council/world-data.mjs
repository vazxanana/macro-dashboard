// Council · the numbers of each currency's country (11 Dec 2026, owner: "I need data that is actually important", for the Markets page).
//
// The Markets page shows the central bank's rate and, for the eight majors, the calendar's data. This job adds the same four
// readings for all seventeen currencies from keyless public sources, so no currency is left with a rate and nothing else:
//  - inflation, year on year (BIS WS_LONG_CPI, monthly, unit 771, stats.bis.org): the month, the one before and three months back;
//  - the real effective exchange rate (BIS WS_EER, broad basket, monthly, 2020 = 100): the latest reading against its ten-year
//    average, the plain measure of whether a currency is dear or cheap against its trading partners after inflation;
//  - the ten-year government bond yield (FRED, the OECD's monthly series IRLTLT01<area>M156N; the euro is Germany's);
//  - the unemployment rate (FRED, LRHUTTTT<area>M156S, and UNRATE for the US), where FRED has a current series.
// The page sets the inflation beside the policy rate (real rate) and the ten-year yield beside the US one. A source that fails
// keeps the last good entry; a currency with no series simply has no tile. Information only: it changes no rule, size or trade.
// Usage: node council/world-data.mjs [dataDir]
import fs from 'node:fs';
import path from 'node:path';

// BIS area → currency; the FRED area code where it differs; the euro's yield is Germany's, its inflation and exchange rate the euro area's.
export const AREAS = {
  US: ['USD', 'US'], XM: ['EUR', 'DE'], GB: ['GBP', 'GB'], JP: ['JPY', 'JP'], AU: ['AUD', 'AU'], NZ: ['NZD', 'NZ'], CA: ['CAD', 'CA'], CH: ['CHF', 'CH'],
  MX: ['MXN', 'MX'], ZA: ['ZAR', 'ZA'], SE: ['SEK', 'SE'], NO: ['NOK', 'NO'], PL: ['PLN', 'PL'], TR: ['TRY', 'TR'], CN: ['CNH', 'CN'], HK: ['HKD', 'HK'], SG: ['SGD', 'SG']
};
const CCY = Object.fromEntries(Object.entries(AREAS).map(([a, [c]]) => [c, a]));
const MAX_AGE_H = 20;
const BIS = 'https://stats.bis.org/api/v2/data/dataflow/BIS';
const FRED = (id) => `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}`;
const num = (x) => { const v = parseFloat(x); return Number.isFinite(v) ? v : null; };
const r2 = (v) => Math.round(v * 100) / 100;

export const cpiUrl = () => `${BIS}/WS_LONG_CPI/1.0/M.${Object.keys(AREAS).join('+')}.771?lastNObservations=14&format=csv`;
export const eerUrl = () => `${BIS}/WS_EER/1.0/M.R.B.${Object.keys(AREAS).join('+')}?lastNObservations=125&format=csv`;
export const yieldId = (area) => area === 'US' ? 'IRLTLT01USM156N' : `IRLTLT01${AREAS[area][1]}M156N`;
export const unempId = (area) => area === 'US' ? 'UNRATE' : `LRHUTTTT${AREAS[area][1]}M156S`;

// CSV with a header row → rows of {column: value}
export function rows(csv) {
  const L = String(csv || '').trim().split(/\r?\n/); if (L.length < 2 || !/,/.test(L[0])) return [];
  const H = L[0].split(',');
  return L.slice(1).map((l) => { const c = l.split(','); const o = {}; H.forEach((h, i) => { o[h] = c[i]; }); return o; });
}
// BIS rows → { area: [[month 'YYYY-MM', value], ...] } oldest first, skipping a month with no number
export function byArea(csv) {
  const out = {};
  for (const r of rows(csv)) { const v = num(r.OBS_VALUE); if (v == null || !r.REF_AREA || !/^\d{4}-\d{2}/.test(r.TIME_PERIOD || '')) continue; (out[r.REF_AREA] = out[r.REF_AREA] || []).push([r.TIME_PERIOD.slice(0, 7), v]); }
  for (const k of Object.keys(out)) out[k].sort((a, b) => a[0] < b[0] ? -1 : 1);
  return out;
}
// FRED csv (observation_date, id) → [[month, value]] oldest first
export function fredRows(csv) {
  const L = String(csv || '').trim().split(/\r?\n/).slice(1).map((l) => l.split(',')).filter((r) => r.length === 2 && /^\d{4}-\d{2}/.test(r[0]) && num(r[1]) != null);
  return L.map((r) => [r[0].slice(0, 7), num(r[1])]);
}
const monthsBetween = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7));
const stale = (m, now, maxMonths) => monthsBetween(m, now.toISOString().slice(0, 7)) > maxMonths;

export function cpiOf(list, now = new Date()) {
  if (!list || !list.length) return null; const last = list[list.length - 1]; if (stale(last[0], now, 4)) return null;
  const back = (n) => { const t = list.find((x) => monthsBetween(x[0], last[0]) === n); return t ? r2(t[1]) : null; };
  return { v: r2(last[1]), month: last[0], prev: back(1), ago3: back(3) };
}
// the latest real effective rate against the mean of the readings in the ten years to it (at least eight years of them)
export function eerOf(list, now = new Date()) {
  if (!list || list.length < 96) return null; const last = list[list.length - 1]; if (stale(last[0], now, 4)) return null;
  const win = list.filter((x) => monthsBetween(x[0], last[0]) <= 119); if (win.length < 96) return null;
  const mean = win.reduce((s, x) => s + x[1], 0) / win.length;
  return { v: r2(last[1]), month: last[0], avg10: r2(mean), vs: r2((last[1] / mean - 1) * 100), years: Math.round(win.length / 12) };
}
export function levelOf(list, now = new Date(), maxMonths = 4) {
  if (!list || !list.length) return null; const last = list[list.length - 1]; if (stale(last[0], now, maxMonths)) return null;
  const p = list.length > 1 ? list[list.length - 2] : null;
  return { v: r2(last[1]), month: last[0], prev: p ? r2(p[1]) : null };
}

export function build(cpi, eer, yields, unemp, at, now = new Date()) {
  const ccys = {};
  for (const [area, [ccy]] of Object.entries(AREAS)) {
    const e = { area };
    const c = cpiOf(cpi[area], now), q = eerOf(eer[area], now), y = levelOf(yields[area], now), u = levelOf(unemp[area], now);
    if (c) e.cpi = c; if (q) e.reer = q; if (y) e.y10 = y; if (u) e.unemp = u;
    if (Object.keys(e).length > 1) ccys[ccy] = e;
  }
  return { v: 1, at, src: 'BIS consumer prices (WS_LONG_CPI) and effective exchange rates (WS_EER), stats.bis.org; FRED (OECD monthly series) for yields and unemployment', note: 'Public statistics as published, a few weeks behind. The euro\'s yield is Germany\'s. Information only; paper desk.', ccys };
}

async function get(url) {
  const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (macro desk; public data)', accept: 'text/csv,*/*' }, signal: AbortSignal.timeout(40000) });
  if (!r.ok) throw new Error(new URL(url).host + ' ' + r.status); return r.text();
}

async function main(dir) {
  const f = path.join(dir, 'macro', 'world.json');
  let old = null; try { old = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { /* none */ }
  if (old && old.at && Date.now() - Date.parse(old.at) < MAX_AGE_H * 36e5) { console.log('world-data: fresh, kept'); return; }
  const now = new Date(), [cpi, eer] = await Promise.all([get(cpiUrl()).then(byArea), get(eerUrl()).then(byArea)]);
  const yields = {}, unemp = {};
  for (const area of Object.keys(AREAS)) {   // one at a time, politely: FRED answers a CSV a call
    for (const [store, id] of [[yields, yieldId(area)], [unemp, unempId(area)]]) {
      try { store[area] = fredRows(await get(FRED(id))); } catch (e) { /* a missing series is no tile */ }
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  const out = build(cpi, eer, yields, unemp, now.toISOString(), now);
  // a failed source keeps the last good entry of that kind
  for (const [c, e] of Object.entries(out.ccys)) { const o = old && old.ccys && old.ccys[c]; if (o) for (const k of ['cpi', 'reer', 'y10', 'unemp']) if (!e[k] && o[k]) e[k] = o[k]; }
  const n = Object.keys(out.ccys).length;
  if (n < 10) throw new Error('only ' + n + ' currencies parsed; the last good file is kept');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(out) + '\n'); fs.renameSync(tmp, f);
  console.log('world-data: ' + n + ' currencies, ' + Object.entries(out.ccys).map(([c, x]) => c + ' ' + ['cpi', 'reer', 'y10', 'unemp'].filter((k) => x[k]).join('/')).join(', '));
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv[2] || 'data').catch((e) => { console.error('world-data failed:', e && e.message); process.exitCode = 0; });
export { CCY };
