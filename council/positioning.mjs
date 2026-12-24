// Council · who is positioned in the markets the COT desk does not cover (11 Dec 2026, owner: "more more more", for the Markets page).
//
// council/cot.mjs reads the CFTC's weekly Commitments of Traders for gold, silver, six currencies and the two US index futures, with the
// desk's signals and tests. The Markets page lists more markets than that. This job reads the same public CFTC reports (keyless,
// publicreporting.cftc.gov) for the rest that have a futures contract there and writes macro/positioning.json: per market the
// speculators' net position (managed money in the disaggregated report, leveraged funds in the financial one), its size against
// open interest, its percentile over three years, and the last week's and last month's change. No signal, no test and no edge is
// claimed: it says who is holding what. A contract is accepted only when the report's own contract name matches what the code
// is meant to be (a wrong code gives no card, never another market's numbers). Positions are as of a Monday (published Wednesday)
// or a Wednesday (published Friday) since 16 Dec 2026, before that a Tuesday; the changes are against the report a week earlier. A failed fetch keeps the last good file; a file younger than 20 hours is not fetched again.
// Usage: node council/positioning.mjs [dataDir]
import fs from 'node:fs';
import path from 'node:path';
import { parseRow, features, isLate, weeklyRows } from './cot.mjs';

const DAY = 86400;
// k = the Markets page key; ds = report (tff financial futures, dis disaggregated); name = what the contract's name must match
export const MARKETS = [
  { k: 'wtico', label: 'WTI crude oil', code: '067651', ds: 'dis', name: /CRUDE OIL|WTI/i, also: ['bco'] },
  { k: 'natgas', label: 'Natural gas', code: '023651', ds: 'dis', name: /NAT(URAL)? GAS/i },
  { k: 'xcu', label: 'Copper', code: '085692', ds: 'dis', name: /COPPER/i },
  { k: 'xpt', label: 'Platinum', code: '076651', ds: 'dis', name: /PLATINUM/i },
  { k: 'xpd', label: 'Palladium', code: '075651', ds: 'dis', name: /PALLADIUM/i },
  { k: 'btc', label: 'Bitcoin', code: '133741', ds: 'tff', name: /BITCOIN/i },
  { k: 'eth', label: 'Ether', code: '146021', ds: 'tff', name: /ETHER/i },
  { k: 'mxn', label: 'Mexican peso', code: '095741', ds: 'tff', name: /MEXICAN PESO/i },
  { k: 'zar', label: 'South African rand', code: '122741', ds: 'tff', name: /SO(?:UTH)? AFRICAN RAND/i },
  { k: 'usd', label: 'US dollar index', code: '098662', ds: 'tff', name: /(?:U\.?S\.? )?DOLLAR INDEX|USD INDEX/i },
  { k: 'us2000', label: 'Russell 2000', code: '239742', ds: 'tff', name: /RUSSELL/i },
  { k: 'us30', label: 'Dow Jones', code: '124603', ds: 'tff', name: /DJIA|DOW JONES/i }
];
const URL_ = { tff: 'https://publicreporting.cftc.gov/resource/gpe5-46if.json', dis: 'https://publicreporting.cftc.gov/resource/72hh-3qpy.json' };
const MAX_AGE_H = 20;
const FROM = () => new Date(Date.now() - 4 * 365 * 864e5).toISOString().slice(0, 10);

// the weekly rows of one contract, newest last; a row whose contract name is not the expected one is dropped
export function rowsFor(m, json, seen) {
  const by = new Map();
  for (const r of Array.isArray(json) ? json : []) {
    if (String(r.cftc_contract_market_code || '').trim() !== m.code) continue;
    if (!m.name.test(String(r.contract_market_name || '') + ' ' + String(r.market_and_exchange_names || ''))) { if (seen) seen.add(String(r.market_and_exchange_names || r.contract_market_name || '').slice(0, 80)); continue; }
    const p = parseRow(r, m.ds); if (!p) continue;
    const o = by.get(p.t); if (!o || (p.oi || 0) > (o.oi || 0)) by.set(p.t, p);
  }
  return [...by.values()].sort((a, b) => a.t - b.t);
}

export function summarize(m, rows) {
  if (!rows || rows.length < 26) return null;
  const F = features(rows), c = F[F.length - 1], oi = c.oi;
  const e = { k: m.k, name: m.label, who: m.ds === 'dis' ? 'managed money' : 'leveraged funds', asOf: new Date(c.t * 1000).toISOString().slice(0, 10), ...(c.late ? { late: true } : {}),
    net: c.net, long: c.long, short: c.short, oi: oi == null ? null : oi, pctOI: oi ? Math.round(c.net / oi * 1000) / 10 : null, pct: c.pct, pctWeeks: c.pctWeeks,
    chg1: c.chg1, chg4: c.chg4, longShare: c.long + c.short ? Math.round(c.long / (c.long + c.short) * 100) : null,
    hist: weeklyRows(F).slice(-26).map((f) => [new Date(f.t * 1000).toISOString().slice(0, 10), f.net]) };
  if (m.also) e.also = m.also;
  return e;
}

export function build(rowsByKey, at) {
  const markets = {};
  for (const m of MARKETS) { const s = summarize(m, rowsByKey[m.k]); if (s) markets[m.k] = s; }
  return { v: 1, at, src: 'CFTC Commitments of Traders (disaggregated and financial futures), publicreporting.cftc.gov', note: 'Speculators\' positions, published on Wednesday for Monday and on Friday for Wednesday. Who holds what, not a signal and not a tested edge.', markets };
}

async function get(ds, codes, fetchImpl) {
  const q = `${URL_[ds]}?$where=${encodeURIComponent(`cftc_contract_market_code in(${codes.map((c) => `'${c}'`).join(',')}) AND report_date_as_yyyy_mm_dd >= '${FROM()}'`)}&$order=${encodeURIComponent('report_date_as_yyyy_mm_dd ASC')}&$limit=20000`;
  const r = await fetchImpl(q, { signal: AbortSignal.timeout(45000), headers: { 'User-Agent': 'meridian-council/1.0' } });
  if (!r.ok) throw new Error('CFTC ' + r.status); return r.json();
}

export async function run({ dir = 'data', fetchImpl = fetch, log = console.log, now = Date.now() } = {}) {
  const f = path.join(dir, 'macro', 'positioning.json');
  let old = null; try { old = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { /* none */ }
  if (old && old.at && now - Date.parse(old.at) < MAX_AGE_H * 36e5) { log('positioning: fresh, kept'); return old; }
  const rowsByKey = {};
  for (const ds of ['dis', 'tff']) {
    const ms = MARKETS.filter((m) => m.ds === ds);
    try { const j = await get(ds, ms.map((m) => m.code), fetchImpl); for (const m of ms) { const seen = new Set(); rowsByKey[m.k] = rowsFor(m, j, seen); if (!rowsByKey[m.k].length) log('positioning: ' + m.k + ' (' + m.code + ') ' + (seen.size ? 'the report names it ' + JSON.stringify([...seen].slice(0, 2)) + ', not what the code expects' : 'has no rows under that code')); } } catch (e) { log('positioning: ' + ds + ' failed (' + (e && e.message) + ')'); }
  }
  const out = build(rowsByKey, new Date(now).toISOString());
  if (old && old.markets) for (const [k, v] of Object.entries(old.markets)) if (!out.markets[k]) out.markets[k] = v;   // a failed report keeps its last entry
  const n = Object.keys(out.markets).length;
  if (n < 4) throw new Error('only ' + n + ' markets parsed; the last good file is kept');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(out) + '\n'); fs.renameSync(tmp, f);
  log('positioning: ' + n + ' markets, ' + Object.values(out.markets).map((x) => x.k + ' ' + x.pct + 'th').join(', '));
  return out;
}

export { DAY, isLate };
if (import.meta.url === `file://${process.argv[1]}`) run({ dir: process.argv[2] || 'data' }).catch((e) => { console.error('positioning failed:', e && e.message); process.exitCode = 0; });
