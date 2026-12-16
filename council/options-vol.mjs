// Council · options market (11 Dec 2026, owner: "use all data available to improve markets" and "use CondorEdge MCP as well").
//
// Reads CondorEdge's keyless options-surface feeds (condoredge.com/api/options-surfaces/*, crypto-options/*; their site lists them
// as zero-auth and asks for the source to be credited) for the markets the Markets page lists, and writes macro/options.json: per
// Markets key the at-the-money implied volatility, the 25-delta risk reversal (call volatility minus put volatility, so a minus sign
// means puts cost more), the option's tenor, the feed's own time and a one-word basis (quotes / settlement / model).
// The page turns that into "what options imply" (an expected day, implied against the realised volatility of the page's own
// candles, which side of the market pays more). Information only: it changes no rule, size or trade.
// Traps handled: an unsupported FX pair answers with EUR/USD data, so the pair in the answer must match the one asked for; the
// index and crypto answers are 1-4 MB, so only the few fields used are kept. A failed feed keeps its last good entry; a file
// younger than MAX_AGE_MIN is not fetched again. Usage: node council/options-vol.mjs [dataDir]
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'https://condoredge.com';
const PAGE = { fx: '/fx-vol-skew', commodity: '/commodities-options', index: '/index-options', crypto: '/crypto-options' };

// Markets key → [kind, id asked for, name shown]
export const FEEDS = {
  eur: ['fx', 'EURUSD', 'EUR/USD'], gbp: ['fx', 'GBPUSD', 'GBP/USD'], jpy: ['fx', 'USDJPY', 'USD/JPY'], aud: ['fx', 'AUDUSD', 'AUD/USD'], cad: ['fx', 'USDCAD', 'USD/CAD'],
  xau: ['commodity', 'GOLD', 'Gold futures'], xag: ['commodity', 'SILVER', 'Silver futures'], xcu: ['commodity', 'COPPER', 'Copper futures'],
  wtico: ['commodity', 'WTI', 'WTI crude futures'], bco: ['commodity', 'BRENT', 'Brent crude futures'], natgas: ['commodity', 'NATGAS', 'Natural gas futures'],
  spx500: ['index', 'SPX', 'S&P 500'], nas100: ['index', 'NDX', 'Nasdaq 100'], us2000: ['index', 'RUT', 'Russell 2000'],
  btc: ['crypto', 'BTC', 'Bitcoin'], eth: ['crypto', 'ETH', 'Ether'], sol: ['crypto', 'SOL', 'Solana'], xrp: ['crypto', 'XRP', 'XRP']
};
const MAX_AGE_MIN = 55;
const GAP_MS = 600;

export function feedUrl(kind, id) {
  if (kind === 'fx') return `${BASE}/api/options-surfaces/fx?pair=${id}`;
  if (kind === 'commodity') return `${BASE}/api/options-surfaces/commodities?asset=${id}`;
  if (kind === 'index') return `${BASE}/api/options-surfaces/index?symbol=${id}`;
  return `${BASE}/api/crypto-options/surface?asset=${id}`;
}

const num = (x) => (typeof x === 'number' && isFinite(x) ? x : null);
const r2 = (x) => (x == null ? null : Math.round(x * 100) / 100);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const plain = (iso) => `${+iso.slice(8, 10)} ${MON[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;
const days = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);

// one feed answer → the few numbers the page uses, or null when it is not the market asked for or carries no volatility
export function distil(kind, id, j, now = new Date()) {
  if (!j || typeof j !== 'object') return null;
  let iv, rr, tenor, asof, basis;
  if (kind === 'fx') {
    if (j.status !== 'ok' || j.pair !== id) return null;               // an unsupported pair answers with EUR/USD
    iv = num(j.atm_vol_1m_pct) ?? num(j.atm_vol_pct); rr = num(j.rr_25d_1m_pct) ?? num(j.rr_25d_pct);
    tenor = 'about a month out'; asof = j.updated_at; basis = 'model';
  } else if (kind === 'commodity') {
    if (j.status !== 'ok' || j.asset !== id) return null;
    iv = num(j.atm_vol_pct); rr = num(j.rr_25d_pct); tenor = 'the nearest expiry';
    asof = (j.timeliness && j.timeliness.as_of_utc) || null; basis = /settle|eod|close/i.test(String(j.vol_feed_freshness || '')) ? 'settlement' : 'quotes';
  } else if (kind === 'index') {
    if (j.symbol !== id) return null;
    const k = j.expiry_kpis || {};
    iv = num(k.atm_iv_pct) ?? num(j.atm_iv_pct);
    const c = num(k.iv_25d_call_pct), p = num(k.iv_25d_put_pct);
    rr = c != null && p != null ? c - p : null;                         // the feed gives put minus call; the page reads call minus put
    const d = /^\d{4}-\d{2}-\d{2}$/.test(j.active_expiry || '') ? days(now.toISOString().slice(0, 10), j.active_expiry) : null;
    tenor = d != null && d > 0 ? `${d} days out, to ${plain(j.active_expiry)}` : 'the active expiry'; asof = j.updated_at; basis = 'quotes';
  } else {
    if (j.asset !== id) return null;
    iv = num(j.atm_iv_30d_pct); rr = num(j.rr_25d_pct) ?? num(j.skew_25d_risk_reversal_pct);
    tenor = '30 days out'; asof = j.updated_at_utc; basis = 'quotes';
  }
  if (iv == null || iv <= 0 || iv > 400) return null;
  const at = asof && !isNaN(Date.parse(asof)) ? new Date(asof).toISOString() : now.toISOString();
  return { iv: r2(iv), rr: r2(rr), tenor, at, basis };
}

export function build(entries, prev, at = new Date().toISOString()) {
  const markets = {};
  for (const [key, [kind, id, name]] of Object.entries(FEEDS)) {
    const e = entries[key] || (prev && prev.markets && prev.markets[key]) || null;   // a failed feed keeps its last good entry
    if (e) markets[key] = { name, kind, ...e, url: BASE + PAGE[kind] };
  }
  return { v: 1, at, src: 'CondorEdge options surfaces, condoredge.com (keyless feeds)', credit: 'Source: CondorEdge (https://condoredge.com)',
    note: 'Implied volatility and the 25-delta risk reversal (call minus put volatility) of listed options or the desk\'s own model of them; some are end-of-day or model values. Information only; paper desk.', markets };
}

async function get(kind, id) {
  const r = await fetch(feedUrl(kind, id), { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(45000) });
  if (!r.ok) throw new Error(`${id} ${r.status}`);
  return r.json();
}

async function main(dir) {
  const f = path.join(dir, 'macro', 'options.json');
  let old = null; try { old = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) {}
  if (old && old.at && Date.now() - Date.parse(old.at) < MAX_AGE_MIN * 6e4) { console.log('options-vol: fresh, kept'); return; }
  const got = {}, failed = [];
  for (const [key, [kind, id]] of Object.entries(FEEDS)) {
    try { const d = distil(kind, id, await get(kind, id)); if (d) got[key] = d; else failed.push(key); } catch (e) { failed.push(key); }
    await new Promise((r) => setTimeout(r, GAP_MS));
  }
  const n = Object.keys(got).length;
  if (n < 9) throw new Error(`only ${n} of ${Object.keys(FEEDS).length} feeds parsed (${failed.join(', ')}); the last good file is kept`);
  const out = build(got, old);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(out) + '\n'); fs.renameSync(tmp, f);
  console.log(`options-vol: ${n} markets${failed.length ? '; kept old or none for ' + failed.join(', ') : ''}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv[2] || 'data').catch((e) => { console.error('options-vol failed:', e && e.message); process.exitCode = 0; });
