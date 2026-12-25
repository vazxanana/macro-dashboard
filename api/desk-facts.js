// The facts behind a market (9 Dec 2026, owner: "when a user choose a currency ... it shows the charts like is now and should show data
// that affect the currency ... data that can help the user decide"). GET /api/desk-facts?market=eurusd -> the profile of each currency of
// the market (what moves it, the bank, the institutions, the releases to watch, how it has cycled, the bitcoin halving reading), the newest
// headlines about each, and the desk's own gold readings for gold. No language model, no cost: it only quotes api/_desk-knowledge.js and
// the news wire / veteran files of council-data. OWNER ONLY for now (the owner's choice on the chatbot). Background and news, never a
// forecast, an edge or advice; it places and changes no order.
'use strict';
const S = require('./_session.js');
const K = require('./_desk-knowledge.js');
const M = require('./_desk-chat.js');
const chat = require('./desk-chat.js');

const HEAD = 5, CLAIMS = 6;
// the calendar's name for each bank's rate decision (macro/events.json keys)
const RATE_KEY = { USD: 'USD|Federal Funds Rate', GBP: 'GBP|Official Bank Rate', AUD: 'AUD|Cash Rate', NZD: 'NZD|Official Cash Rate', CAD: 'CAD|Overnight Rate', CHF: 'CHF|SNB Policy Rate', EUR: 'EUR|Main Refinancing Rate', JPY: 'JPY|BOJ Policy Rate' };
const COT_KEY = { EUR: 'eur', GBP: 'gbp', JPY: 'jpy', AUD: 'aud', NZD: 'nzd', CAD: 'cad', CHF: 'chf', XAU: 'gold' };
const YIELDS = { DGS2: 'US 2-year yield', DGS10: 'US 10-year yield', DFII10: 'US 10-year real yield' };
const last = (a) => (Array.isArray(a) && a.length ? a[a.length - 1] : null);
// the next decision on the calendar after `now` (date, what was expected, the figure before) and the rate as last printed
function rateOf(events, code, now) {
  const key = RATE_KEY[code]; if (!key || !Array.isArray(events)) return null;
  const rows = events.filter((e) => e && e.key === key && Date.parse(e.at)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const next = rows.find((e) => Date.parse(e.at) > now), done = rows.filter((e) => Date.parse(e.at) <= now).pop();   // the newest one that has passed: the calendar often lacks its result, and an older result is not "the last"
  return { name: key.split('|')[1], next: next ? { at: pick(next.at, 25), expected: pick(next.forecast, 20), before: pick(next.previous, 20) } : null, lastPrint: done ? { at: pick(done.at, 25), actual: pick(done.actual, 20), expected: pick(done.forecast, 20), before: pick(done.previous, 20) } : null };
}
// the official rate in force, as the BIS publishes it (a few days late, so it carries its own date)
function policyOf(cbr, code) {
  const r = cbr && cbr.rates && cbr.rates[code]; if (!r || typeof r.rate !== 'number') return null;
  const range = Array.isArray(r.range) && r.range.length === 2 && r.range.every((x) => typeof x === 'number') ? r.range : null;
  return { rate: r.rate, range, asOf: pick(r.asOf, 12), changed: pick(r.changed, 12), prev: typeof r.prev === 'number' ? r.prev : null };
}
function cotOf(cot, code) {
  const k = COT_KEY[code], m = k && cot && Array.isArray(cot.markets) ? cot.markets.find((x) => x && x.k === k) : null; if (!m) return null;
  return { who: pick(m.who, 40), asOf: pick(m.asOf, 12), net: m.net, long: m.long, short: m.short, pct: m.pct, pctWeeks: m.pctWeeks, chg1: m.chg1, quote: m.quote ? pick(m.quote, 120) : null };
}
function yieldsOf(cache) {
  const f = cache && cache.fred; if (!f) return [];
  return Object.keys(YIELDS).map((k) => { const v = last(f[k]); return v ? { name: YIELDS[k], on: pick(v[0], 12), value: v[1] } : null; }).filter(Boolean);
}
const pick = (x, n) => String(x == null ? '' : x).slice(0, n);
async function handle(req, res, d = {}) {
  const env = d.env || process.env, f = d.fetch || fetch; res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });
  try {
    const acct = await (d.who || ((r) => S.fromRequest(r, env, S.defaultDeps(env), { cacheMs: 60e3 })))(req);
    if (!acct) return res.status(401).json({ error: 'sign in first' });
    if (!require('./_accounts.js').ownerLevel(acct)) return res.status(403).json({ error: 'the market facts are for the owner for now' });
    const market = pick(req.query && req.query.market, 24).toLowerCase().replace(/[^a-z0-9_-]/g, '');
    const codes = M.OF_MARKET[market] || [];
    const ctx = await chat.context(env, f, d, (d.now || Date.now)(), true);
    const H = K.headlinesBy(ctx.press, HEAD), now = (d.now || Date.now)();
    const read = d.read || ((p) => chat.json(p, env, f)), [events, cot, cache, cbr] = await Promise.all([read('macro/events.json'), read('macro/cot.json'), read('macro/cache.json'), read('macro/cbrates.json')]);
    const out = codes.map((c) => ({ ...K.profile(c, ctx.day), rate: rateOf(events, c, now), policy: policyOf(cbr, c), positioning: cotOf(cot, c), yields: c === 'USD' || c === 'XAU' ? yieldsOf(cache) : [], headlines: (H[c] || []).map((h) => ({ title: pick(h.title, 200), at: pick(h.at, 25), source: pick(h.source, 40) })) }));
    const gold = codes.includes('XAU') ? ctx.claims.slice(0, CLAIMS).map((x) => ({ claim: pick(x.claim, 300), p: typeof x.p === 'number' ? x.p : null, state: pick(x.state, 60) })) : [];
    return res.status(200).json({ market, day: ctx.day, known: codes.length > 0, currencies: out, gold });
  } catch (e) { return res.status(500).json({ error: 'the facts are unavailable' }); }
}
module.exports = (req, res) => handle(req, res);
module.exports.handle = handle;
