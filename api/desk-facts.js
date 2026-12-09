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
const pick = (x, n) => String(x == null ? '' : x).slice(0, n);
async function handle(req, res, d = {}) {
  const env = d.env || process.env, f = d.fetch || fetch; res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });
  try {
    const acct = await (d.who || ((r) => S.fromRequest(r, env, S.defaultDeps(env), { cacheMs: 60e3 })))(req);
    if (!acct) return res.status(401).json({ error: 'sign in first' });
    if (acct.u !== 'owner') return res.status(403).json({ error: 'the market facts are for the owner for now' });
    const market = pick(req.query && req.query.market, 24).toLowerCase().replace(/[^a-z0-9_-]/g, '');
    const codes = M.OF_MARKET[market] || [];
    const ctx = await chat.context(env, f, d, (d.now || Date.now)());
    const H = K.headlinesBy(ctx.press, HEAD);
    const out = codes.map((c) => ({ ...K.profile(c, ctx.day), headlines: (H[c] || []).map((h) => ({ title: pick(h.title, 200), at: pick(h.at, 25), source: pick(h.source, 40) })) }));
    const gold = codes.includes('XAU') ? ctx.claims.slice(0, CLAIMS).map((x) => ({ claim: pick(x.claim, 300), p: typeof x.p === 'number' ? x.p : null, state: pick(x.state, 60) })) : [];
    return res.status(200).json({ market, day: ctx.day, known: codes.length > 0, currencies: out, gold });
  } catch (e) { return res.status(500).json({ error: 'the facts are unavailable' }); }
}
module.exports = (req, res) => handle(req, res);
module.exports.handle = handle;
