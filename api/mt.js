// /api/mt: MetaTrader 4 and 5 from X Charts (api/_mt.js does the work). Two callers, both POST:
//   the program inside MetaTrader   Authorization: Bearer <its key>, a text body; answered in text lines
//   the owner's page                { action: 'book' | 'place' | 'move' | 'close' | 'newkey' }
'use strict';
const M = require('./_mt');
const SES = require('./_session');

async function handle(req, res, opts = {}) {
  const env = opts.env || process.env, now = opts.now || Date.now;
  res.setHeader('Cache-Control', 'no-store');
  const x = { db: opts.db, env, now }, bearer = /^Bearer (.+)$/.exec(String((req.headers || {}).authorization || ''));
  if (bearer) {
    // not counted with the password guesses: a program left on an old key would lock the owner out of signing in (the key is 192 bits)
    if (req.method !== 'POST' || !x.db || !(await M.checkKey(x, bearer[1]))) return res.status(401).json({ error: 'Key not accepted.' });
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    try { return res.status(200).send(await M.poll(x, req.body)); } catch (e) { return res.status(503).send('no,The site could not answer\n'); }
  }
  const who = await (opts.who ? opts.who() : SES.fromRequest(req, env, SES.defaultDeps(env))).catch(() => null);
  if (!who || who.u !== 'owner') return res.status(who ? 403 : 401).json({ error: 'owner only' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!req.headers.origin || !SES.sameOrigin(req)) return res.status(403).json({ error: 'not allowed' });
  if (!x.db) return res.status(503).json({ error: 'MetaTrader is unavailable' });
  if (!SES.secret(env)) return res.status(200).json({ state: 'setup' });
  const b = req.body || {};
  try {
    let result;
    if (b.action === 'place') result = await M.place(x, { market: b.market, side: b.side, stop: b.stop, target: b.target ?? null, px: b.px, riskBps: b.riskBps, dayBps: b.dayBps }, b.ticket);
    else if (b.action === 'move') await M.move(x, b.ticket, { stop: b.stop ?? null, target: b.target ?? null, px: b.px });
    else if (b.action === 'close') await M.close(x, b.ticket);
    else if (b.action === 'newkey') await M.newKey(x);
    else if (b.action !== 'book') return res.status(400).json({ error: 'Unknown action' });
    const now2 = await M.book(x);
    return res.status(200).json({ state: now2.connected ? 'ok' : 'connect', ...(now2.connected ? {} : { key: await M.keyOf(x) }), ...(result ? { result } : {}), ...now2 });
  } catch (e) { return res.status(502).json({ error: e.say || 'MetaTrader could not be read' }); }
}
module.exports = (req, res) => handle(req, res);
module.exports.handle = handle;
