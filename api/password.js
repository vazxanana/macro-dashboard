// Change your own password (22 Dec 2026), the owner's included.
//   GET  /api/password                   -> { renew: bool }  true = this account should choose a new password now:
//                                        any record in the earlier form, except an A.PW_ONLY account (owner, 22 Dec 2026: "apart from macro")
//   POST /api/password { now, next }     -> { ok: true } + a new session cookie for this device
// Who: the session cookie, and the present password again. A wrong present password counts in the shared guessing limit
// (api/_guard.js). The change ends every other session of the account and its Face ID / fingerprint devices, because both are tied
// to the password they were made with. The owner's is kept in the private store (auth/owner.json), a member's in the stored user list.
'use strict';
const A = require('./_accounts'), S = require('./_session'), G = require('./_guard'), P = require('./_password');
async function handle(req, res, d = {}) {
  const env = d.env || process.env; res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'GET or POST' });
  if (req.method === 'POST' && !S.sameOrigin(req)) return res.status(403).json({ error: 'not allowed' });
  if (!env.BLOB_READ_WRITE_TOKEN && !d.load) return res.status(503).json({ error: 'account storage unavailable' });
  const deps = d.deps || S.defaultDeps(env), builtIns = d.builtIns || A.builtInUsers();
  try {
    const acct = await S.fromRequest(req, env, deps); if (!acct) return res.status(401).json({ error: 'sign in first' });
    const u = acct.u, owner = u === 'owner', load = d.load || (async () => (await A.blobUsers(env)) || { users: {} });
    const cur = owner ? null : (await load()) || { users: {} }, stored = owner ? null : (cur.users || {})[u] || builtIns[u];
    const hash = owner ? await S.ownerHash(deps) : stored && stored.hash;
    if (!P.isHash(hash)) return res.status(401).json({ error: 'sign in first' });
    if (req.method === 'GET') return res.status(200).json({ renew: P.isOld(hash) && !A.PW_ONLY.includes(u) });
    let b; try { b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}; } catch (e) { return res.status(400).json({ error: 'bad JSON' }); }
    if (!b || typeof b !== 'object' || Array.isArray(b)) return res.status(400).json({ error: 'bad JSON' });
    const secs = G.wait(req, d.now); if (secs) return G.tooMany(res, secs);
    if (!P.check(b.now, hash)) { G.failed(req, d.now); return res.status(403).json({ error: 'Your present password is not right.', field: 'now' }); }
    const why = P.refuse(b.next, [u, acct.name]) || (b.next === b.now ? 'Choose a password different from the present one.' : null);
    if (why) return res.status(400).json({ error: why, field: 'next' });
    const h = P.make(b.next), at = new Date(d.now || Date.now()).toISOString();
    if (owner) await (d.saveOwner || ((rec) => A.saveOwner(env, rec)))({ v: 1, hash: h, at });
    else {
      const U = require('./users.js'), list = U.clean({ ...(cur.users || {}), [u]: { ...stored, hash: h } });
      if (!list) return res.status(500).json({ error: 'The new password could not be saved.' });
      await (d.save || ((x) => U.saveList(env, x)))({ ...cur, users: list, updated: at, note: 'a member changed their password' });
    }
    S.forget();
    res.setHeader('Set-Cookie', S.setCookie(S.issue(env, u, h, acct, d.now)));
    console.log('[password] changed');
    return res.status(200).json({ ok: true });
  } catch (e) { return res.status(e.status === 503 ? 503 : 500).json({ error: 'account storage unavailable' }); }
}
module.exports = (req, res) => handle(req, res);
module.exports.handle = handle;
