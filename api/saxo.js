// /api/saxo: the owner's Saxo SIMULATOR account from X Charts (api/_saxo.js does the work).
//   GET  ?connect=1            -> sends the browser to Saxo to sign in
//   GET  ?code=…&state=…       <- Saxo's redirect: stores the tokens sealed, back to the charts
//   GET  ?job=renew            the every-minute cron (bearer CRON_SECRET): keeps the sign-in alive and watches open trades
//   POST { action: 'book' | 'place' | 'move' | 'close' | 'disconnect' }
// Secrets: SAXO_APP_KEY, SAXO_APP_SECRET, SAXO_TOKEN_KEY (any long random string).
'use strict';
const crypto = require('node:crypto');
const S = require('./_saxo');
const SES = require('./_session');
const G = require('./_guard');

const mac = (env, body) => crypto.createHmac('sha256', 'saxo-state|' + env.SAXO_TOKEN_KEY).update(body).digest('base64url');
const stateOf = (env, now) => { const body = `${now + 10 * 60e3}.${crypto.randomBytes(12).toString('base64url')}`; return `${body}.${mac(env, body)}`; };
function stateOk(env, s, now) {
  const [exp, nonce, m, extra] = String(s || '').split('.'); if (!m || extra !== undefined || !(+exp > now)) return false;
  const want = mac(env, `${exp}.${nonce}`); return want.length === m.length && crypto.timingSafeEqual(Buffer.from(want), Buffer.from(m));
}

async function handle(req, res, opts = {}) {
  const env = opts.env || process.env, now = opts.now || Date.now, q = req.query || {};
  res.setHeader('Cache-Control', 'no-store');
  const x = { db: opts.db, env, fetch: opts.fetch || fetch, now, wait: (ms) => new Promise((ok) => setTimeout(ok, ms)) };
  if (req.method === 'GET' && q.job === 'renew') {
    if (!G.bearerOk(req.headers.authorization, env.CRON_SECRET)) return res.status(403).json({ error: 'not allowed' });
    if (!x.db || !S.configured(env) || !(await S.linked(x))) return res.status(200).json({ off: true });
    try { await S.token(x); await S.book(x); return res.status(200).json({ ok: true }); } catch (e) { return res.status(502).json({ error: e.say || 'failed' }); }
  }
  const who = await (opts.who ? opts.who() : SES.fromRequest(req, env, SES.defaultDeps(env))).catch(() => null);
  if (!who || who.u !== 'owner') return res.status(who ? 403 : 401).json({ error: 'owner only' });
  const redirect = `https://${req.headers.host}/api/saxo`, back = (code) => { res.setHeader('Location', '/pro?saxo=' + code); return res.status(302).end(); };
  if (req.method === 'GET') {
    if (!x.db || !S.configured(env)) return back('setup');
    if (q.connect) { res.setHeader('Location', S.authorizeUrl(env, redirect, stateOf(env, now()))); return res.status(302).end(); }
    if (!q.code || !stateOk(env, q.state, now())) return back('failed');
    try { await S.connect(x, { code: String(q.code), redirect }); return back('connected'); } catch (e) { return back('failed'); }
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!req.headers.origin || !SES.sameOrigin(req)) return res.status(403).json({ error: 'not allowed' });
  if (!x.db) return res.status(503).json({ error: 'Saxo is unavailable' });
  if (!S.configured(env)) return res.status(200).json({ state: 'setup' });
  const b = req.body || {};
  try {
    if (b.action === 'disconnect') { await S.unlink(x); return res.status(200).json({ state: 'connect' }); }
    if (!(await S.linked(x))) return res.status(200).json({ state: 'connect' });
    let result;
    if (b.action === 'place') result = await S.place(x, { market: b.market, side: b.side, stop: b.stop, target: b.target ?? null, px: b.px, riskBps: b.riskBps, dayBps: b.dayBps }, b.ticket);
    else if (b.action === 'move') await S.move(x, b.ticket, { stop: b.stop ?? null, target: b.target ?? null, px: b.px });
    else if (b.action === 'close') await S.close(x, b.ticket);
    else if (b.action !== 'book') return res.status(400).json({ error: 'Unknown action' });
    return res.status(200).json({ state: 'ok', limits: S.LIM, ...(result ? { result } : {}), ...(await S.book(x)) });
  } catch (e) {
    if (e.reconnect) return res.status(200).json({ state: 'connect' });
    return res.status(502).json({ error: e.say || 'Saxo could not be read' });
  }
}
module.exports = (req, res) => handle(req, res);
module.exports.handle = handle;
