// Council · central bank rates (10 Dec 2026, owner: "add the central bank rates for every currency", for the Markets page).
//
// Reads the BIS central bank policy rate series (WS_CBPOL, daily, keyless public SDMX API at stats.bis.org) for the central banks
// of the currencies the Markets page lists, and writes macro/cbrates.json: per currency the rate, the day it is from, the last
// change (when, from what, by how much), the rate a year before, and a month-end history for two years.
// The BIS updates the series a few days after a decision, so the page also shows any decision the council's calendar holds after
// `asOf`. The US value is the middle of the Fed's target range (the BIS convention); the page shows the range (±0.125).
// A failed fetch keeps the last good file; a file younger than six hours is not fetched again. Information only: it changes no rule,
// size or trade. Usage: node council/cbrates.mjs [dataDir]
import fs from 'node:fs';
import path from 'node:path';

// BIS reference area → currency and its central bank. Singapore steers its dollar with an exchange-rate band (no policy rate).
export const AREAS = {
  US: ['USD', 'Federal Reserve'], XM: ['EUR', 'European Central Bank'], GB: ['GBP', 'Bank of England'], JP: ['JPY', 'Bank of Japan'],
  AU: ['AUD', 'Reserve Bank of Australia'], NZ: ['NZD', 'Reserve Bank of New Zealand'], CA: ['CAD', 'Bank of Canada'],
  CH: ['CHF', 'Swiss National Bank'], SE: ['SEK', 'Riksbank'], NO: ['NOK', 'Norges Bank'], MX: ['MXN', 'Bank of Mexico'],
  ZA: ['ZAR', 'South African Reserve Bank'], PL: ['PLN', 'National Bank of Poland'], TR: ['TRY', 'Central Bank of Turkey'],
  CN: ['CNH', "People's Bank of China"], HK: ['HKD', 'Hong Kong Monetary Authority']
};
const MAX_AGE_H = 6;
const DAYS_BACK = 800;

export function url(now = new Date()) {
  const from = new Date(now.getTime() - DAYS_BACK * 864e5).toISOString().slice(0, 10);
  return `https://stats.bis.org/api/v2/data/dataflow/BIS/WS_CBPOL/1.0/D.${Object.keys(AREAS).join('+')}?c%5BTIME_PERIOD%5D=ge:${from}`;
}

// SDMX-JSON 1.0 data message → { AREA: [[YYYY-MM-DD, value], ...] } in date order; a blank or non-number value is skipped
export function parse(j) {
  const d = (j && j.data) || j, ds = d && d.dataSets && d.dataSets[0], st = d && (d.structure || (d.structures && d.structures[0]));
  if (!ds || !ds.series || !st || !st.dimensions) throw new Error('not an SDMX-JSON data message');
  const sd = st.dimensions.series, ai = sd.findIndex((x) => x.id === 'REF_AREA'), od = st.dimensions.observation[0];
  if (ai < 0 || !od) throw new Error('no REF_AREA or time dimension');
  const out = {};
  for (const key of Object.keys(ds.series)) {
    const area = sd[ai].values[+key.split(':')[ai]]; if (!area) continue;
    const obs = ds.series[key].observations || {}, rows = [];
    for (const i of Object.keys(obs)) { const t = od.values[+i], v = obs[i] && obs[i][0]; if (!t || v == null || v === '' || !isFinite(+v)) continue; rows.push([String(t.id || t.name).slice(0, 10), +v]); }
    rows.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    if (rows.length) out[area.id] = rows;
  }
  return out;
}

// one currency's summary from its daily rows
export function summarize(rows) {
  const last = rows[rows.length - 1]; let changed = null, prev = null;
  for (let i = rows.length - 1; i > 0; i--) if (rows[i][1] !== rows[i - 1][1]) { changed = rows[i][0]; prev = rows[i - 1][1]; break; }
  const yearAgo = new Date(Date.parse(last[0] + 'T00:00:00Z') - 365 * 864e5).toISOString().slice(0, 10);
  let y1 = null; for (const r of rows) { if (r[0] <= yearAgo) y1 = r[1]; else break; }
  const months = {}; for (const r of rows) months[r[0].slice(0, 7)] = r[1];
  const hist = Object.keys(months).sort().slice(-24).map((m) => [m, months[m]]);
  const r2 = (x) => (x == null ? null : Math.round(x * 1000) / 1000);
  return { rate: r2(last[1]), asOf: last[0], changed, prev: r2(prev), chg: prev == null ? null : Math.round((last[1] - prev) * 100), y1: r2(y1), hist };
}

export function build(series, at = new Date().toISOString()) {
  const rates = {};
  for (const [area, [ccy, bank]] of Object.entries(AREAS)) {
    const rows = series[area]; if (!rows || !rows.length) continue;
    rates[ccy] = { bank, area, ...summarize(rows) };
    if (ccy === 'USD') rates[ccy].range = [rates[ccy].rate - 0.125, rates[ccy].rate + 0.125];   // the Fed sets a 25 bp range; BIS gives its middle
  }
  return { v: 1, at, src: 'BIS central bank policy rates (WS_CBPOL), stats.bis.org', note: 'Official policy rates as the BIS publishes them, a few days after each decision. Information only; paper desk.', rates };
}

async function main(dir) {
  const f = path.join(dir, 'macro', 'cbrates.json');
  let old = null; try { old = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) {}
  if (old && old.at && Date.now() - Date.parse(old.at) < MAX_AGE_H * 36e5) { console.log('cbrates: fresh, kept'); return; }
  const r = await fetch(url(), { headers: { Accept: 'application/vnd.sdmx.data+json;version=1.0.0' }, signal: AbortSignal.timeout(45000) });
  if (!r.ok) throw new Error('BIS ' + r.status);
  const out = build(parse(await r.json()));
  const n = Object.keys(out.rates).length;
  if (n < 10) throw new Error('only ' + n + ' central banks parsed; the last good file is kept');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(out) + '\n'); fs.renameSync(tmp, f);
  console.log('cbrates: ' + n + ' central banks, ' + Object.entries(out.rates).map(([c, x]) => c + ' ' + x.rate).join(', '));
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv[2] || 'data').catch((e) => { console.error('cbrates failed:', e && e.message); process.exitCode = 0; });
