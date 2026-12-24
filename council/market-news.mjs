// Council · headlines for each market (11 Dec 2026, owner: "each market should have headlines, important news of the chosen coin").
//
// Reads the free news feeds the council already uses (council/macro.mjs PRESS: FT, CNBC, MarketWatch, BBC, Guardian, FXStreet), the
// central banks' press feeds, a few crypto and oil feeds, and (with the FINNHUB_KEY secret, owner decision 68) Finnhub's forex, general
// and crypto news, pools the last three days, and files each story under every market whose name or driver its TITLE mentions.
// Writes macro/market-news.json: per Markets key at most six rows {title, src, link, at}, newest first, at most two a outlet.
// Headlines only: the council never reads, scores or trades on them; the page says so. Keyless (a source without its key is skipped).
// A source that fails is skipped; fewer than 30 stories in all keeps the last good file; a file younger than MAX_AGE_MIN is kept.
// Usage: node council/market-news.mjs [dataDir]
import fs from 'node:fs';
import path from 'node:path';
import { PRESS, parseRss, parseFinnhub, parseGdelt } from './macro.mjs';

// central banks' own press feeds (names as the page shows them) and crypto / oil outlets; every one is optional
export const EXTRA = [
  ['Fed', 'https://www.federalreserve.gov/feeds/press_all.xml', 'Federal Reserve'], ['ECB', 'https://www.ecb.europa.eu/rss/press.html', 'ECB'],
  ['BoJ', 'https://www.boj.or.jp/en/rss/whatsnew.xml', 'Bank of Japan'], ['BoE', 'https://www.bankofengland.co.uk/rss/news', 'Bank of England'],
  ['RBA', 'https://www.rba.gov.au/rss/rss-cb-media-releases.xml', 'RBA'], ['BoC', 'https://www.bankofcanada.ca/content_type/press-releases/feed/', 'Bank of Canada'],
  ['CoinDesk', 'https://www.coindesk.com/arc/outboundfeeds/rss/', 'CoinDesk'], ['Cointelegraph', 'https://cointelegraph.com/rss', 'Cointelegraph'],
  ['Decrypt', 'https://decrypt.co/feed', 'Decrypt'], ['OilPrice', 'https://oilprice.com/rss/main', 'OilPrice.com']
];
export const FINNHUB_CATS = ['forex', 'general', 'crypto'];

// Markets key → [name, pattern on the title]. A story is filed under every market it matches.
const W = (s) => new RegExp(`\\b(?:${s})\\b`, 'i');
export const TAGS = {
  usd: ['US dollar', W('dollar index|dxy|greenback|us dollar|u\\.s\\. dollar|fed|federal reserve|fomc|powell|treasury yields?|treasuries')],
  eur: ['Euro', W('euro|eurozone|euro zone|euro area|ecb|european central bank|lagarde|eur/usd')],
  gbp: ['Pound sterling', W('sterling|gbp|bank of england|boe|gilts?|gbp/usd')],
  jpy: ['Japanese yen', W('yen|boj|bank of japan|ueda|jgbs?|usd/jpy')],
  aud: ['Australian dollar', W('aussie dollar|australian dollar|rba|reserve bank of australia|aud/usd')],
  nzd: ['New Zealand dollar', W('kiwi dollar|new zealand dollar|rbnz|reserve bank of new zealand|nzd/usd')],
  cad: ['Canadian dollar', W('loonie|canadian dollar|bank of canada|macklem|usd/cad')],
  chf: ['Swiss franc', W('swiss franc|snb|swiss national bank|usd/chf')],
  mxn: ['Mexican peso', W('mexican peso|peso|banxico')],
  zar: ['South African rand', W('sarb|south african (?:rand|reserve bank|economy)')],
  sek: ['Swedish krona', W('swedish krona|riksbank|krona')],
  nok: ['Norwegian krone', W('norwegian krone|norges bank')],
  sgd: ['Singapore dollar', W('singapore dollar|monetary authority of singapore')],
  hkd: ['Hong Kong dollar', W('hong kong dollar|hkma')],
  cnh: ['Chinese yuan', W('yuan|renminbi|pboc|people’s bank of china|people\'s bank of china')],
  try: ['Turkish lira', W('lira|turkish lira|central bank of turkey')],
  pln: ['Polish zloty', W('zloty|polish central bank')],
  xau: ['Gold', W('gold|bullion|xau')], xag: ['Silver', W('silver|xag')], xpt: ['Platinum', W('platinum')], xpd: ['Palladium', W('palladium')], xcu: ['Copper', W('copper')],
  nas100: ['Nasdaq 100', W('nasdaq|nasdaq 100|tech stocks')], spx500: ['S&P 500', W('s&p 500|s&p|wall street|us stocks|u\\.s\\. stocks|stock market')],
  us30: ['Dow Jones', W('dow jones|the dow|dow industrials|djia')], us2000: ['Russell 2000', W('russell 2000|small caps?|small-caps?')],
  de40: ['Germany 40', W('dax|german stocks|german shares')], uk100: ['UK 100', W('ftse|uk stocks|london stocks|london shares')],
  eu50: ['Euro Stoxx 50', W('stoxx|european stocks|european shares|european markets')], fr40: ['France 40', W('cac 40|cac|french stocks')],
  jp225: ['Japan 225', W('nikkei|japanese stocks|tokyo stocks|tokyo shares')], au200: ['Australia 200', W('asx|australian shares|australian stocks')],
  hk33: ['Hong Kong 33', W('hang seng|hong kong stocks|hong kong shares')],
  bco: ['Brent crude', W('brent|crude|opec|oil prices?|oil futures|oil market')], wtico: ['WTI crude', W('wti|crude|opec|oil prices?|oil futures|oil market')],
  natgas: ['Natural gas', W('natural gas|lng|natgas')],
  btc: ['Bitcoin', W('bitcoin|btc')], eth: ['Ether', W('ether|ethereum|eth')], sol: ['Solana', W('solana|sol')], xrp: ['XRP', W('xrp|ripple')]
};
const MAX_AGE_MIN = 25, WINDOW_H = 72, PER_MARKET = 6, PER_OUTLET = 2, MIN_POOL = 30;
const UA = { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36' };
const norm = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// a feed's placeholder in place of a headline ("News by CNBC TV18 on TradingView, 2026-12-23 — cnbctv:0fb595f29094b:0", 23 Dec 2026)
export const JUNK = /\b[a-z]+:[0-9a-f]{8,}:\d+\s*$/i;
// a shop's or a city's price page, not a story ("Silver Rate Today in Mehsana", "Silver Price Canada Today | Live Silver Price in CAD", 24 Dec 2026)
export const PRICE_PAGE = /\b(?:gold|silver|platinum) rates? today\b|\b(?:gold|silver|platinum|palladium) price (?:\w+ )?today\s*\|/i;
// pool → { key: [row] }: one row per story (same link or same title), the last WINDOW_H hours, newest first
export function file(items, now) {
  const seen = new Set(), pool = [];
  for (const it of (items || []).filter((x) => x && x.title && !JUNK.test(x.title) && !PRICE_PAGE.test(x.title) && x.at != null && x.at >= now - WINDOW_H * 3600 && x.at <= now + 3600).sort((a, b) => b.at - a.at)) {
    const k = String(it.link || '').split('?')[0], t = norm(it.title);
    if ((k && seen.has(k)) || seen.has(t)) continue;
    if (k) seen.add(k); seen.add(t); pool.push(it);
  }
  const out = {};
  Object.defineProperty(out, '_all', { enumerable: false, value: pool.slice(0, 60).map((it) => ({ title: String(it.title).replace(/\s+/g, ' ').trim(), src: it.src || 'News', link: /^https?:\/\//.test(it.link || '') ? it.link : null, at: new Date(it.at * 1000).toISOString() })) });
  for (const [key, [, re]] of Object.entries(TAGS)) {
    const rows = [], by = {};
    for (const it of pool) {
      if (!re.test(it.title)) continue;
      const o = it.src || 'News'; if ((by[o] = (by[o] || 0) + 1) > PER_OUTLET) continue;
      rows.push({ title: String(it.title).replace(/\s+/g, ' ').trim(), src: o, link: /^https?:\/\//.test(it.link || '') ? it.link : null, at: new Date(it.at * 1000).toISOString() });
      if (rows.length >= PER_MARKET) break;
    }
    if (rows.length) out[key] = rows;
  }
  return out;
}

// GDELT's news search (keyless; it asks for 5 s between calls) for a market the feeds left short: a few words that name the market
// in its news, English, the last three days, newest first. At most MAX_GDELT calls a run, the busiest markets first.
export const GQ = {
  xau: '"gold price" OR bullion OR "gold futures"', xag: '"silver price" OR "silver futures"', xpt: '"platinum price"', xpd: '"palladium price"', xcu: '"copper price" OR "copper futures"',
  bco: '"Brent crude" OR "Brent oil"', wtico: '"WTI crude" OR "US crude oil"', natgas: '"natural gas prices" OR "US natural gas"',
  btc: 'bitcoin', eth: 'ethereum OR "ether price"', sol: 'solana', xrp: 'xrp OR ripple',
  nas100: 'nasdaq', spx500: '"S&P 500"', us30: '"Dow Jones"', us2000: '"Russell 2000"', de40: 'DAX', uk100: 'FTSE', eu50: '"Euro Stoxx"', fr40: '"CAC 40"', jp225: 'Nikkei', au200: '"ASX 200"', hk33: '"Hang Seng"',
  usd: '"US dollar" OR "dollar index"', eur: 'euro (ECB OR eurozone)', gbp: 'sterling OR "Bank of England"', jpy: 'yen OR "Bank of Japan"', aud: '"Australian dollar" OR RBA', nzd: '"New Zealand dollar" OR RBNZ',
  cad: '"Canadian dollar" OR "Bank of Canada"', chf: '"Swiss franc" OR "Swiss National Bank"', mxn: '"Mexican peso"', zar: '"South African rand"', sek: 'krona OR Riksbank', nok: '"Norwegian krone"',
  sgd: '"Singapore dollar"', hkd: '"Hong Kong dollar"', cnh: 'yuan OR renminbi', try: '"Turkish lira"', pln: 'zloty'
};
export const MAX_GDELT = 24;
// A search's answer is only kept under a market its TITLE names, as the page says (24 Dec 2026: palladium listed silver stories).
const named = (k, rows) => rows.filter((x) => !TAGS[k] || TAGS[k][1].test(x.title));
// The markets still short, the one searched longest ago first: a refusal after a few calls ended every round at the same five metals,
// so the markets behind them were never searched.
const shortOf = (out, searched, max) => Object.keys(GQ).filter((k) => (out[k] || []).length < 3).map((k, i) => ({ k, i, t: Number(searched[k]) || 0 })).sort((a, b) => a.t - b.t || a.i - b.i).slice(0, max).map((x) => x.k);
// The last file's rows for a market this round left short of six: still inside the window, still named, no story or outlet too often.
export function carry(out, old, now) {
  for (const k of Object.keys(TAGS)) {
    const prev = old && Array.isArray(old[k]) ? old[k] : []; if (!prev.length) continue;
    const have = out[k] || [], seen = new Set(have.map((x) => norm(x.title))), by = {}; have.forEach((x) => { by[x.src] = (by[x.src] || 0) + 1; });
    for (const x of named(k, prev)) {
      const t = Date.parse(x.at) / 1000; if (have.length >= PER_MARKET || !(t >= now - WINDOW_H * 3600 && t <= now + 3600) || JUNK.test(x.title) || PRICE_PAGE.test(x.title) || seen.has(norm(x.title)) || (by[x.src] || 0) >= PER_OUTLET) continue;
      by[x.src] = (by[x.src] || 0) + 1; seen.add(norm(x.title)); have.push(x);
    }
    if (have.length) out[k] = have.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  }
  return out;
}
export const gdeltUrl = (q) => 'https://api.gdeltproject.org/api/v2/doc/doc?query=' + encodeURIComponent(`(${q}) sourcelang:english`) + '&mode=artlist&maxrecords=12&format=json&sort=datedesc&timespan=3d';
export async function fill(out, fetchImpl, now, { pause = 5200, max = MAX_GDELT, searched = {}, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const need = shortOf(out, searched, max); let calls = 0, got = 0;
  for (const k of need) {
    if (calls++) await sleep(pause);
    let body = null;
    try { const r = await fetchImpl(gdeltUrl(GQ[k]), { headers: UA, signal: AbortSignal.timeout(15000) }); if (!r.ok) break; body = await r.json(); } catch (e) { break; }   // a refusal or a timeout ends the round
    searched[k] = now;
    const rows = named(k, file(parseGdelt(body), now)._all || []);
    const have = out[k] = out[k] || [], seen = new Set(have.map((x) => norm(x.title)));
    const by = {}; have.forEach((x) => { by[x.src] = (by[x.src] || 0) + 1; });
    for (const x of rows) { if (have.length >= PER_MARKET) break; if (seen.has(norm(x.title)) || (by[x.src] = (by[x.src] || 0) + 1) > PER_OUTLET) continue; seen.add(norm(x.title)); have.push(x); got++; }
    have.sort((a, b) => (a.at < b.at ? 1 : -1));
    if (!have.length) delete out[k];
  }
  return { calls, got };
}

// Google News' keyless RSS search for a market the feeds left short (11 Dec 2026: the first live run found 17 markets with no headline,
// gold among them, and GDELT refusing its first call). One search a market, the same short query as GDELT, the last three days; the
// outlet is the " - Name" Google adds to a title. Calls are 1.2 s apart, at most MAX_GNEWS a run, and a refusal ends the round.
export const MAX_GNEWS = 34;
export const gnewsUrl = (q) => 'https://news.google.com/rss/search?q=' + encodeURIComponent(`${q} when:3d`) + '&hl=en-US&gl=US&ceid=US:en';
export function parseGnews(xml) {
  return parseRss(xml, 'News').map((x) => { const m = /^(.*\S)\s+-\s+([^-]{2,40})$/.exec(String(x.title || '')); return m ? { ...x, title: m[1], src: m[2].trim() } : x; });
}
export async function fillGnews(out, fetchImpl, now, { pause = 1200, max = MAX_GNEWS, searched = {}, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const need = shortOf(out, searched, max); let calls = 0, got = 0;
  for (const k of need) {
    if (calls++) await sleep(pause);
    let xml = null;
    try { const r = await fetchImpl(gnewsUrl(GQ[k]), { headers: UA, signal: AbortSignal.timeout(15000) }); if (!r.ok) break; xml = await r.text(); } catch (e) { break; }
    searched[k] = now;
    const rows = named(k, file(parseGnews(xml), now)._all || []);
    const have = out[k] = out[k] || [], seen = new Set(have.map((x) => norm(x.title)));
    const by = {}; have.forEach((x) => { by[x.src] = (by[x.src] || 0) + 1; });
    for (const x of rows) { if (have.length >= PER_MARKET) break; if (seen.has(norm(x.title)) || (by[x.src] = (by[x.src] || 0) + 1) > PER_OUTLET) continue; seen.add(norm(x.title)); have.push(x); got++; }
    have.sort((a, b) => (a.at < b.at ? 1 : -1));
    if (!have.length) delete out[k];
  }
  return { calls, got };
}

export function build(items, now = Math.floor(Date.now() / 1000), srcs = {}) {
  return { v: 1, at: new Date(now * 1000).toISOString(), window: WINDOW_H + ' hours', note: 'Headlines from free news feeds, filed by the names in their titles. Not read, scored or traded on by the council; not advice.', sources: srcs, markets: file(items, now) };
}

async function get(url, kind = 'text', ms = 12000) {
  try { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms) }); if (!r.ok) return { err: 'HTTP ' + r.status }; return { body: kind === 'json' ? await r.json() : await r.text() }; }
  catch (e) { return { err: String((e && e.message) || e).slice(0, 60) }; }
}

async function main(dir) {
  const f = path.join(dir, 'macro', 'market-news.json');
  let old = null; try { old = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) {}
  if (old && old.at && Date.now() - Date.parse(old.at) < MAX_AGE_MIN * 6e4) { console.log('market-news: fresh, kept'); return; }
  const items = [], srcs = {};
  await Promise.all([...PRESS.map(([n, u, o]) => [n, u, o]), ...EXTRA].map(async ([name, url, outlet]) => {
    const r = await get(url); const it = r.body ? parseRss(r.body, outlet) : [];
    srcs[name] = it.length ? `ok (${it.length})` : `failed (${r.err || 'empty'})`; items.push(...it.slice(0, 30));
  }));
  const key = process.env.FINNHUB_KEY || '';
  if (key) for (const c of FINNHUB_CATS) {
    const r = await get(`https://finnhub.io/api/v1/news?category=${c}&token=${encodeURIComponent(key)}`, 'json');
    const it = r.body ? parseFinnhub(r.body) : []; srcs['Finnhub ' + c] = it.length ? `ok (${it.length})` : 'failed (' + String(r.err || 'empty').split(key).join('…') + ')'; items.push(...it.slice(0, 40));
  } else srcs.Finnhub = 'skipped: no FINNHUB_KEY secret';
  if (items.length < MIN_POOL) throw new Error(`only ${items.length} stories read; the last good file is kept`);
  const now = Math.floor(Date.now() / 1000), out = build(items, now, srcs);
  const searched = { ...(old && old.searched) };
  const gn = await fillGnews(out.markets, fetch, now, { searched }); srcs['Google News'] = gn.calls ? `${gn.calls} searches, ${gn.got} added` : 'not needed';
  const g = await fill(out.markets, fetch, now, { searched }); srcs.GDELT = g.calls ? `${g.calls} searches, ${g.got} added` : 'not needed';
  carry(out.markets, old && old.markets, now); out.searched = searched;
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(out) + '\n'); fs.renameSync(tmp, f);
  console.log(`market-news: ${items.length} stories, ${Object.keys(out.markets).length} markets with headlines`);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv[2] || 'data').catch((e) => { console.error('market-news failed:', e && e.message); process.exitCode = 0; });
