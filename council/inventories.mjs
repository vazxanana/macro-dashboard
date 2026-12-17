// Council · the weekly oil and gas inventories (11 Dec 2026, owner: "try to find where to get the inventory", for the Markets page).
//
// The EIA's weekly petroleum and natural gas storage numbers, the readings oil and gas traders wait for every Wednesday and Thursday.
// Where they are: the EIA's own history pages on www.eia.gov (dnav), plain HTML tables, no key, open at any hour (checked from this
// machine on 11 Dec 2026; the ir.eia.gov release files answer "access restricted" outside the release window and FRED dropped the
// weekly EIA series, so those two are not used). One page a series:
//   https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=<series>&f=W   and   .../dnav/ng/hist/nw2_epg0_swo_r48_bcfw.htm
// Each page lists every week since 1982 (or 2004...) as rows of a month with up to five (week-ending, value) pairs. Per series this job
// keeps the latest week, the change on the week before and four weeks before, the same week a year earlier, and the average of the same
// week in the five years before (the comparison the trade quotes: "x million barrels above the five-year average"). Crude, gasoline,
// distillate, Cushing and the SPR are in million barrels, flows in million barrels a day, refinery use in per cent, gas in Bcf.
// A failed page keeps its last entry; a file younger than four hours is not fetched again. Information only: no rule, size or trade
// reads it. Usage: node council/inventories.mjs [dataDir]
import fs from 'node:fs';
import path from 'node:path';

const PET = (s) => `https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=${s}&f=W`;
export const SERIES = {
  crude: { id: 'WCESTUS1', url: PET('WCESTUS1'), label: 'US crude oil stocks (excluding the SPR)', unit: 'million bbl', div: 1000, group: 'oil' },
  cushing: { id: 'W_EPC0_SAX_YCUOK_MBBL', url: PET('W_EPC0_SAX_YCUOK_MBBL'), label: 'Crude oil stocks at Cushing, Oklahoma', unit: 'million bbl', div: 1000, group: 'oil' },
  gasoline: { id: 'WGTSTUS1', url: PET('WGTSTUS1'), label: 'US gasoline stocks', unit: 'million bbl', div: 1000, group: 'oil' },
  distillate: { id: 'WDISTUS1', url: PET('WDISTUS1'), label: 'US distillate (diesel and heating oil) stocks', unit: 'million bbl', div: 1000, group: 'oil' },
  spr: { id: 'WCSSTUS1', url: PET('WCSSTUS1'), label: 'Strategic Petroleum Reserve', unit: 'million bbl', div: 1000, group: 'oil' },
  util: { id: 'WPULEUS3', url: PET('WPULEUS3'), label: 'US refinery utilisation', unit: '%', div: 1, group: 'oil' },
  prod: { id: 'WCRFPUS2', url: PET('WCRFPUS2'), label: 'US crude oil production', unit: 'million bbl a day', div: 1000, group: 'oil' },
  imports: { id: 'WCRIMUS2', url: PET('WCRIMUS2'), label: 'US crude oil imports', unit: 'million bbl a day', div: 1000, group: 'oil' },
  exports: { id: 'WCREXUS2', url: PET('WCREXUS2'), label: 'US crude oil exports', unit: 'million bbl a day', div: 1000, group: 'oil' },
  gasdemand: { id: 'WGFUPUS2', url: PET('WGFUPUS2'), label: 'US gasoline demand (product supplied)', unit: 'million bbl a day', div: 1000, group: 'oil' },
  ngstor: { id: 'NW2_EPG0_SWO_R48_BCF', url: 'https://www.eia.gov/dnav/ng/hist/nw2_epg0_swo_r48_bcfw.htm', label: 'US natural gas in storage (Lower 48)', unit: 'Bcf', div: 1, group: 'gas' }
};
const MAX_AGE_H = 4;
const MON = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
const num = (s) => { const v = parseFloat(String(s).replace(/,/g, '')); return Number.isFinite(v) ? v : null; };
const r2 = (v) => Math.round(v * 100) / 100;
const day = (iso) => Date.parse(iso + 'T00:00:00Z') / 864e5;

// the EIA history page → [[ 'YYYY-MM-DD', value ]] oldest first, plus the page's release dates
export function parseHistory(html) {
  const h = String(html || ''), out = [];
  for (const r of h.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
    const cells = [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => c[1].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim());
    const m = /^(\d{4})-([A-Z][a-z]{2})$/.exec(cells[0] || ''); if (!m || !MON[m[2]]) continue;
    for (let i = 1; i + 1 < cells.length; i += 2) {
      const d = /^(\d{2})\/(\d{2})$/.exec(cells[i] || ''), v = num(cells[i + 1]); if (!d || v == null) continue;
      out.push([`${m[1]}-${d[1]}-${d[2]}`, v]);
    }
  }
  out.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const rel = /Release Date:\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(h.replace(/<[^>]+>/g, ' ').replace(/Next Release Date/g, 'Next')), nxt = /Next Release Date:\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(h.replace(/<[^>]+>/g, ' '));
  const iso = (m) => (m ? `${m[3]}-${String(m[1]).padStart(2, '0')}-${String(m[2]).padStart(2, '0')}` : null);
  return { rows: out, release: iso(rel), next: iso(nxt) };
}

// latest week with the comparisons; the five-year average takes, in each of the five years before, the reading nearest the same
// calendar day (within four days) and needs at least four of the five years
export function summarize(spec, rows, now = new Date()) {
  if (!rows || rows.length < 60) return null;
  const last = rows[rows.length - 1], age = (now - Date.parse(last[0] + 'T00:00:00Z')) / 864e5; if (age > 24) return null;
  const sc = (v) => v / spec.div, at = (n) => rows[rows.length - 1 - n];
  const near = (iso) => { let best = null; for (const r of rows) { const dd = Math.abs(day(r[0]) - day(iso)); if (dd <= 4 && (!best || dd < best[0])) best = [dd, r[1]]; } return best ? best[1] : null; };
  const back = (y) => { const d = new Date(Date.parse(last[0] + 'T00:00:00Z')); d.setUTCFullYear(d.getUTCFullYear() - y); return d.toISOString().slice(0, 10); };
  const five = [1, 2, 3, 4, 5].map((y) => near(back(y))).filter((v) => v != null), ago = near(back(1));
  const avg = five.length >= 4 ? five.reduce((s, v) => s + v, 0) / five.length : null;
  return { v: r2(sc(last[1])), date: last[0], ch1: at(1) ? r2(sc(last[1] - at(1)[1])) : null, ch2: at(4) ? r2(sc(last[1] - at(4)[1])) : null, yago: ago == null ? null : r2(sc(ago)), avg5: avg == null ? null : r2(sc(avg)), vsAvg: avg == null ? null : r2(sc(last[1] - avg)),
    ch4: ago == null ? null : r2(sc(last[1] - ago)), pct: pctile(rows, last), lo: r2(sc(Math.min(...rows.slice(-260).map((r) => r[1])))), hi: r2(sc(Math.max(...rows.slice(-260).map((r) => r[1])))) };
}
// place of the latest reading among the last five years' weeks
function pctile(rows, last) { const w = rows.slice(-261); return w.length >= 52 ? Math.round(w.filter((r) => r[1] <= last[1]).length / w.length * 100) : null; }

export function build(parsed, at, now = new Date()) {
  const series = {}; let release = null, next = null;
  for (const [k, spec] of Object.entries(SERIES)) {
    const p = parsed[k]; if (!p) continue; const s = summarize(spec, p.rows, now); if (!s) continue;
    series[k] = { label: spec.label, unit: spec.unit, kind: 'diff', freq: 'w', group: spec.group, ...s };
    if (p.release && (!release || p.release > release)) release = p.release; if (p.next && (!next || p.next > next)) next = p.next;
  }
  return { v: 1, at, src: 'EIA weekly petroleum and natural gas storage histories, www.eia.gov/dnav', release, next, note: 'US Energy Information Administration weekly data as published. Information only; paper desk.', series };
}

async function get(url) {
  const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (macro desk; public data)', accept: 'text/html,*/*' }, signal: AbortSignal.timeout(40000), redirect: 'follow' });
  if (!r.ok) throw new Error('EIA ' + r.status); return r.text();
}
export async function run({ dir = 'data', getImpl = get, log = console.log, now = new Date() } = {}) {
  const f = path.join(dir, 'macro', 'inventories.json');
  let old = null; try { old = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { /* none */ }
  if (old && old.at && now - Date.parse(old.at) < MAX_AGE_H * 36e5) { log('inventories: fresh, kept'); return old; }
  const parsed = {};
  for (const [k, spec] of Object.entries(SERIES)) { try { parsed[k] = parseHistory(await getImpl(spec.url)); } catch (e) { log('inventories: ' + k + ' failed (' + (e && e.message) + ')'); } await new Promise((r) => setTimeout(r, 400)); }
  const out = build(parsed, now.toISOString(), now);
  if (old && old.series) for (const [k, v] of Object.entries(old.series)) if (!out.series[k]) out.series[k] = v;   // a failed page keeps its last entry
  const n = Object.keys(out.series).length;
  if (n < 5) throw new Error('only ' + n + ' series parsed; the last good file is kept');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(out) + '\n'); fs.renameSync(tmp, f);
  log('inventories: ' + n + ' series, release ' + out.release);
  return out;
}
if (import.meta.url === `file://${process.argv[1]}`) run({ dir: process.argv[2] || 'data' }).catch((e) => { console.error('inventories failed:', e && e.message); process.exitCode = 0; });
