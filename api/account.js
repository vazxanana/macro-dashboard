// A member deletes their own account and everything the site keeps under it (31 Dec 2026).
//   POST /api/account { remove: true, password, confirm }     confirm = the member's own username
//        -> { ok: true } and the session cookie is cleared
// Who: the session cookie and the present password again (a wrong one counts in the shared guessing limit, api/_guard.js).
// Refused: the owner and full-access accounts (the desk would lose its owner), and a member whose real cTrader account the bots may
// trade: that approval is ended first, so an account is never removed under an open position.
// Order: the data first, the account last. Anything that fails stops the round with the account still there, so the member can sign
// in and try again; every step may run twice. What is erased is listed in filesOf() and TABLES below: a new per-member store
// belongs in one of the two (tests/account-delete.test.mjs reads the api/ folder for ones that are missing).
'use strict';
const A = require('./_accounts'), S = require('./_session'), G = require('./_guard'), P = require('./_password');
const { DIR: SETTINGS } = require('./_member-settings');

// files that belong to one member
const filesOf = (u) => [`profiles/${u}.json`, `profiles/banners/${u}.json`, `journal/${u}.json`, `journal-trades/${u}.json`, `chart-state/${u}.json`, `tester/${u}.json`, `studio/link-${u}.json`];
const foldersOf = (u) => [`companion/${u}/`, `ctlink/${u}/`, `ctlink/trade-want-${u}/`, `ctlink/trade-test-${u}/`];
// files many members share: only the member's own part goes
const drop = (key) => (u) => (list) => (Array.isArray(list) ? list.filter((x) => !(x && x[key] === u)) : list);
const SHARED = {
  'presence/seen.json': (u) => (o) => { const c = { ...o }; delete c[u]; return c; },
  'passkeys/all.json': (u) => (o) => ({ ...o, creds: Object.fromEntries(Object.entries((o && o.creds) || {}).filter(([, c]) => !(c && c.u === u))) }),
  'contact/list.json': drop('u'), 'notices/list.json': drop('recipient'), 'signups/resets.json': drop('u'), 'password-rotation.json': drop('u'),
  'signups/pending.json': (u, email) => (list) => (Array.isArray(list) ? list.filter((x) => !(x && (x.username === u || (email && x.email === email)))) : list),
};
// rows of the site's database, by the column that holds the member's key
const TABLES = { ai_member_use: 'u', guard_set: 'u', push_subs: 'u', push_alerts: 'u', push_rules: 'u', push_scripts: 'u', push_log: 'u', suite_events: 'who', suite_recovery: 'member', suite_response: 'member', astraea_provider_keys_v1: 'actor' };

const F = (u, o) => fetch(u, { cache: 'no-store', signal: AbortSignal.timeout(8000), ...o });
const fresh = (url) => { const u = new URL(url); u.searchParams.set('cache', '0'); return u.toString(); };   // never the copy at the edge
function fileStore(env) {
  const B = () => require('@vercel/blob'), token = env.BLOB_READ_WRITE_TOKEN;
  const all = async (prefix) => { const out = []; let cursor; do { const r = await B().list({ prefix, cursor, token }); out.push(...r.blobs); cursor = r.hasMore ? r.cursor : undefined; } while (cursor); return out; };
  return {
    list: async (prefix) => (await all(prefix)).map((b) => b.pathname),
    async get(p) { const b = (await all(p)).find((x) => x.pathname === p); if (!b) return null;
      const r = await F(fresh(b.url), { headers: { Authorization: `Bearer ${token}` } }); if (!r.ok) throw new Error(`read ${r.status}`); return r.json(); },
    put: (p, v) => B().put(p, JSON.stringify(v), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json', token }),
    del: async (paths) => { const have = []; for (const p of paths) have.push(...(await all(p)).filter((b) => b.pathname === p).map((b) => b.url)); if (have.length) await B().del(have, { token }); },
  };
}

async function eraseRows(db, u) {
  const noTable = (e) => /no such table/i.test(String((e && e.message) || e));
  for (const [t, c] of Object.entries(TABLES)) try { await db.prepare(`DELETE FROM ${t} WHERE ${c}=?`).bind(u).run(); } catch (e) { if (!noTable(e)) throw e; }
  try { await db.prepare('DELETE FROM owner_settings WHERE path=?').bind(`${SETTINGS}/${u}.json`).run(); } catch (e) { if (!noTable(e)) throw e; }
  // the study circles: the member leaves, and what they wrote goes with them
  let rows = []; try { rows = (await db.prepare('SELECT id,members,revision,content FROM suite_circle WHERE instr(members, ?) > 0').bind(`|${u}|`).all()).results || []; } catch (e) { if (!noTable(e)) throw e; }
  for (const r of rows) {
    const c = JSON.parse(r.content), names = r.members.split('|').filter((m) => m && m !== u);
    c.posts = (c.posts || []).filter((p) => p.by !== u).map((p) => ({ ...p, votes: (p.votes || []).filter((v) => v !== u) }));
    if (c.round && Array.isArray(c.round.picks)) c.round.picks = c.round.picks.filter((p) => p.by !== u);
    if (c.board && c.board.by === u) c.board = null;
    const out = await db.prepare('UPDATE suite_circle SET members=?,content=?,revision=revision+1 WHERE id=? AND revision=?').bind(`|${names.join('|')}|`, JSON.stringify(c), r.id, r.revision).run();
    if (!out.meta.changes) throw new Error('a circle changed meanwhile');
  }
}
// the safety copies: the member's files in the Cloudflare copy (cloudflare/src/backup.mjs) and, once the site keeps its files on
// D1, the originals left at the earlier host
async function eraseCopies(paths, u, d) {
  if (d.kv) {
    const meta = await d.kv.get('meta', 'json'), mine = new Set(paths);
    for (const p of Object.keys((meta && meta.files) || {})) if (foldersOf(u).some((f) => p.startsWith(f)) || filesOf(u).includes(p)) mine.add(p);
    for (const p of mine) await d.kv.delete('blob:' + p);
    if (meta && meta.files) { for (const p of mine) delete meta.files[p]; await d.kv.put('meta', JSON.stringify(meta)); }
  }
  if (d.earlier) await d.earlier(paths);
}

async function erase(u, email, d, files) {
  const paths = filesOf(u); for (const f of foldersOf(u)) paths.push(...await files.list(f));
  // the links to charts the member shared
  const chart = await files.get(`chart-state/${u}.json`);
  for (const s of (chart && Array.isArray(chart.shares) ? chart.shares : [])) if (s && /^[A-Za-z0-9_-]{16,64}$/.test(String(s.t))) paths.push(`chart-share/${s.t}.json`, `chart-share/${s.t}.pic.json`);
  if (d.db) await eraseRows(d.db, u);
  for (const [p, cut] of Object.entries(SHARED)) { const now = await files.get(p); if (now == null) continue; const next = cut(u, email)(now); if (JSON.stringify(next) !== JSON.stringify(now)) await files.put(p, next); }
  await eraseCopies(paths, u, d);
  await files.del(paths.filter((p) => p !== `chart-state/${u}.json`));
  await files.del([`chart-state/${u}.json`]);   // last: it is the only list of the shared links
}

async function handle(req, res, d = {}) {
  const env = d.env || process.env; res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST' });
  if (!S.sameOrigin(req)) return res.status(403).json({ error: 'not allowed' });
  if (!env.BLOB_READ_WRITE_TOKEN && !d.files) return res.status(503).json({ error: 'account storage unavailable' });
  const deps = d.deps || S.defaultDeps(env), builtIns = d.builtIns || A.builtInUsers(), files = d.files || fileStore(env);
  try {
    const acct = await S.fromRequest(req, env, deps); if (!acct) return res.status(401).json({ error: 'sign in first' });
    const u = acct.u; if (u === 'owner' || A.ownerLevel(acct)) return res.status(403).json({ error: 'This account runs the desk, so it cannot be deleted here.' });
    let b; try { b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}; } catch (e) { return res.status(400).json({ error: 'bad JSON' }); }
    if (!b || typeof b !== 'object' || Array.isArray(b) || b.remove !== true) return res.status(400).json({ error: 'nothing to do' });
    const load = d.load || (async () => (await A.blobUsers(env)) || { users: {} }), save = d.save || ((x) => require('./users.js').saveList(env, x));
    const me = ((await load()).users || {})[u] || builtIns[u], secs = G.wait(req, d.now); if (secs) return G.tooMany(res, secs);
    if (!me || !P.check(b.password, me.hash)) { G.failed(req, d.now); return res.status(403).json({ error: 'Your password is not right.', field: 'password' }); }
    if (String(b.confirm || '').trim().toLowerCase() !== u) return res.status(400).json({ error: `Type your username, ${u}, to confirm.`, field: 'confirm' });
    if ((await files.list(`ctlink/trade-${u}/`)).length) return res.status(409).json({ error: 'The desk may still trade your real cTrader account. Ask the owner to end that first, then delete your account.' });

    await erase(u, me.email ? String(me.email).toLowerCase() : null, d, files);
    // the account itself, on the list as it stands now; a built-in member stays as a closed record, or the built-in would come back
    const cur = (await load()) || { users: {} }, users = { ...(cur.users || {}) }; delete users[u];
    if (Object.hasOwn(builtIns, u)) users[u] = { name: 'Deleted', role: 'viewer', hash: P.make(require('node:crypto').randomBytes(24).toString('base64url')), disabled: true };
    const list = require('./users.js').clean(users); if (!list) throw new Error('the list could not be saved');
    await save({ ...cur, users: list, updated: new Date(d.now || Date.now()).toISOString(), note: 'a member deleted their account' });
    S.forget(); res.setHeader('Set-Cookie', S.clearCookie()); console.log('[account] deleted by its member');
    return res.status(200).json({ ok: true });
  } catch (e) { console.error('[account] a deletion did not finish'); return res.status(503).json({ error: 'Not everything could be deleted just now. Your account is still here: try again in a minute.' }); }
}
module.exports = (req, res) => handle(req, res);
module.exports.handle = handle;
Object.assign(module.exports, { filesOf, foldersOf, SHARED, TABLES });
