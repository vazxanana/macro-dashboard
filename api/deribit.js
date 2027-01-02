// /api/deribit: the owner's Deribit TEST account from X Charts (api/_deribit.js does the work).
//   GET  ?job=watch   the every-minute cron (bearer CRON_SECRET): checks open trades still have their stops
//   POST { action: 'book' | 'place' | 'move' | 'close' }
// Secrets: DERIBIT_CLIENT_ID, DERIBIT_CLIENT_SECRET (a test.deribit.com API key). There is no sign-in page.
'use strict';
const O = require('./_deribit');
const SES = require('./_session');
const G = require('./_guard');

async function handle(req, res, opts = {}) {
  const env = opts.env || process.env, now = opts.now || Date.now, q = req.query || {};
  res.setHeader('Cache-Control', 'no-store');
  const x = { db: opts.db, env, fetch: opts.fetch || fetch, now, wait: (ms) => new Promise((ok) => setTimeout(ok, ms)) };
  if (req.method === 'GET' && q.job === 'watch') {
    if (!G.bearerOk(req.headers.authorization, env.CRON_SECRET)) return res.status(403).json({ error: 'not allowed' });
    if (!x.db || !O.configured(env)) return res.status(200).json({ off: true });
    try { await O.book(x); return res.status(200).json({ ok: true }); } catch (e) { return res.status(502).json({ error: e.say || 'failed' }); }
  }
  const who = await (opts.who ? opts.who() : SES.fromRequest(req, env, SES.defaultDeps(env))).catch(() => null);
  if (!who || who.u !== 'owner') return res.status(who ? 403 : 401).json({ error: 'owner only' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!req.headers.origin || !SES.sameOrigin(req)) return res.status(403).json({ error: 'not allowed' });
  if (!x.db) return res.status(503).json({ error: 'Deribit is unavailable' });
  if (!O.configured(env)) return res.status(200).json({ state: 'setup' });
  const b = req.body || {};
  try {
    await O.session(x);
    let result;
    if (b.action === 'place') result = await O.place(x, { market: b.market, side: b.side, stop: b.stop, target: b.target ?? null, px: b.px, riskBps: b.riskBps, dayBps: b.dayBps }, b.ticket);
    else if (b.action === 'move') await O.move(x, b.ticket, { stop: b.stop ?? null, target: b.target ?? null, px: b.px });
    else if (b.action === 'close') await O.close(x, b.ticket);
    else if (b.action !== 'book') return res.status(400).json({ error: 'Unknown action' });
    return res.status(200).json({ state: 'ok', limits: O.LIM, ...(result ? { result } : {}), ...(await O.book(x)) });
  } catch (e) {
    if (e.reconnect) return res.status(200).json({ state: 'connect' });
    return res.status(502).json({ error: e.say || 'Deribit could not be read' });
  }
}
module.exports = (req, res) => handle(req, res);
module.exports.handle = handle;
