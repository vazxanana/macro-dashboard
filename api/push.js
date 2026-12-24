// A member's own notifications (24 Dec 2026; what is sent and when: api/_push.js). Session cookie, own site only, always private.
//   GET  /api/push                                   { key, devices, can: { trades } }
//   POST /api/push { subscribe: { endpoint, keys: { p256dh, auth } }, types }   this device on, or its choices changed; `hello` sends a first message
//   POST /api/push { unsubscribe: endpoint }          this device off (also without a session: whoever holds the address may only stop it)
//   POST /api/push { alerts: [{ id, k, d, p, c, name }], dev }   the price alerts set in one browser; they reach every device of the account
const S = require('./_session.js'), P = require('./_push.js'), O = require('./_obscut.js'), { SYM } = require('./_oanda.js'), G = require('./_guard.js');
const CRY = new Set(['btc', 'eth', 'sol', 'xrp']);   // the coins api/bars.js reads
const KEY = /^[A-Za-z0-9_-]{86,90}={0,2}$/, AUTH = /^[A-Za-z0-9_-]{20,26}={0,2}$/, ID = /^[\w.:-]{1,60}$/;
async function handle(req, res, d = {}) {
  const env = d.env || process.env, db = d.db, now = d.now || Date.now(); res.setHeader('Cache-Control', 'private, no-store');
  if (!db) return res.status(503).json({ error: 'notifications are not set up' });
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'GET or POST' });
  if (req.method === 'POST' && !(d.sameOrigin || S.sameOrigin)(req)) return res.status(403).json({ error: 'not allowed' });
  const slow = G.hit('push', G.ipOf(req), d.perMin || 60, 60e3); if (slow) return res.status(429).json({ error: 'too many changes; try again in a minute' });
  try {
    let b = {}; if (req.method === 'POST') { try { b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}; } catch (e) { return res.status(400).json({ error: 'bad JSON' }); } if (!b || typeof b !== 'object' || Array.isArray(b)) return res.status(400).json({ error: 'bad request' }); }
    await P.prepare(db);
    if (b.unsubscribe != null) { await P.run(db, 'DELETE FROM push_subs WHERE endpoint = ?', String(b.unsubscribe).slice(0, 1000)); return res.status(200).json({ ok: true }); }
    const deps = d.deps || S.defaultDeps(env), acct = await S.fromRequest(req, env, deps); if (!acct) return res.status(401).json({ error: 'sign in first' });
    const mine = await P.all(db, 'SELECT endpoint FROM push_subs WHERE account = ? ORDER BY created', acct.u), can = { trades: O.allowed(acct) };
    if (req.method === 'GET') return res.status(200).json({ key: (await P.vapidOf(db, env)).pub, devices: mine.length, can });
    if (b.subscribe) {
      const s = b.subscribe, k = s && s.keys; if (!P.goodEndpoint(s && s.endpoint) || !k || !KEY.test(String(k.p256dh)) || !AUTH.test(String(k.auth))) return res.status(400).json({ error: 'this browser cannot be reached' });
      const vapid = await P.vapidOf(db, env), tok = S.verify(env, S.cookieOf(req), now), pv = tok && tok.f; if (!pv) return res.status(401).json({ error: 'sign in first' });
      const types = P.typesOf(b.types, acct), had = mine.some((m) => m.endpoint === s.endpoint);
      await P.run(db, 'INSERT INTO push_subs (endpoint, account, p256dh, auth, pv, types, created) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(endpoint) DO UPDATE SET created = CASE WHEN account = excluded.account THEN created ELSE excluded.created END, account = excluded.account, p256dh = excluded.p256dh, auth = excluded.auth, pv = excluded.pv, types = excluded.types, fails = 0', s.endpoint, acct.u, k.p256dh, k.auth, pv, JSON.stringify(types), now);
      if (!had) for (const old of mine.slice(0, Math.max(0, mine.length - P.DEVICES + 1))) await P.run(db, 'DELETE FROM push_subs WHERE endpoint = ?', old.endpoint);
      let hello = null; if (b.hello) { try { hello = await P.post({ endpoint: s.endpoint, p256dh: k.p256dh, auth: k.auth }, { title: 'Notifications are on', body: 'Aureum Desk can reach this device, also with the site closed.', url: '/#profile', tag: 'hello', ttl: 300 }, vapid, d); } catch (e) { hello = 0; } }
      return res.status(200).json({ ok: true, types, ...(b.hello ? { hello: hello >= 200 && hello < 300 } : {}) });
    }
    if (b.alerts != null) {
      if (!Array.isArray(b.alerts) || b.alerts.length > 3 * P.ALERTS || !ID.test(String(b.dev || ''))) return res.status(400).json({ error: 'bad alerts' });
      const dev = String(b.dev), good = b.alerts.filter((a) => a && ID.test(String(a.id || '')) && (SYM[a.k] || CRY.has(a.k)) && (a.d === 'a' || a.d === 'b') && Number.isFinite(+a.p) && +a.p > 0).slice(0, 3 * P.ALERTS);
      const others = (await P.all(db, 'SELECT id FROM push_alerts WHERE account = ? AND dev <> ?', acct.u, dev)).length, keep = good.slice(0, Math.max(0, 3 * P.ALERTS - others)), sec = Math.floor(now / 1000);
      const old = await P.all(db, 'SELECT id FROM push_alerts WHERE account = ? AND dev = ?', acct.u, dev), ids = new Set(keep.map((a) => String(a.id)));
      for (const o of old) if (!ids.has(o.id)) await P.run(db, 'DELETE FROM push_alerts WHERE account = ? AND id = ?', acct.u, o.id);
      const known = new Set(old.map((o) => o.id));
      for (const a of keep) if (!known.has(String(a.id)) && !(await P.all(db, 'SELECT id FROM push_sent WHERE id = ?', `a|${acct.u}|${a.id}`)).length)
        await P.run(db, 'INSERT OR IGNORE INTO push_alerts (account, id, dev, market, dir, price, name, checked) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', acct.u, String(a.id), dev, a.k, a.d, +a.p, String(a.name || '').replace(/[^\p{L}\p{N} &/.()-]/gu, '').slice(0, 40), Math.max(sec - 480 * 60, Math.min(sec, Math.floor(+a.c) || sec)));
      return res.status(200).json({ ok: true, kept: keep.length });
    }
    return res.status(400).json({ error: 'nothing to do' });
  } catch (e) { return res.status(e.status === 503 ? 503 : 500).json({ error: 'notifications are unavailable just now' }); }
}
module.exports = (req, res) => handle(req, res); module.exports.handle = handle;
