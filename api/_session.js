// Sign-in sessions (9 Nov 2026 security fix). /api/login checks the password on the server and sets an HttpOnly cookie that
// holds an HMAC-signed token; /api/me, /api/profile, /api/users and /cdata (protected files) read it. The browser keeps only
// non-secret account info (name, role, perms) for drawing the page; it can never mint or read the token.
//
// Token: base64url(JSON { v: 1, u, n, r, f, pv, iat, exp }) + "." + base64url(HMAC-SHA256)
//   u user key ("owner" for the owner) · n name · r role (owner | reviewer | viewer) · f keyed fingerprint of the password hash
//   (a password change or a key re-used for someone else ends old sessions) · pv permissions version (informational; the
//   current role and perms are re-read from the user list on every check) · iat / exp issued and expiry (ms, 30 days).
// Key: env SESSION_SECRET when set (16+ chars), else HMAC-SHA256(CTRADER_LINK_KEY or CRON_SECRET, fixed label), so no new env
// var is needed. With none of them set, sign-in answers 503 (never an unsigned session).
const crypto = require('node:crypto');
const A = require('./_accounts');

const COOKIE = 'ms_session', TTL = 30 * 86400e3, LABEL = 'meridian-x/session/v1';
const b64u = (b) => Buffer.from(b).toString('base64url');
function secret(env = process.env) {
  if (env.SESSION_SECRET && String(env.SESSION_SECRET).length >= 16) return crypto.createHash('sha256').update(String(env.SESSION_SECRET)).digest();
  const base = env.CTRADER_LINK_KEY || env.CRON_SECRET;
  return base ? crypto.createHmac('sha256', String(base)).update(LABEL).digest() : null;
}
const mac = (key, body) => b64u(crypto.createHmac('sha256', key).update(body).digest());
const fpOf = (key, h) => b64u(crypto.createHmac('sha256', key).update(`pw|${h}`).digest()).slice(0, 22);
const pvOf = (acct) => crypto.createHash('sha256').update(JSON.stringify([acct.role, acct.ict || false, acct.ct || false, acct.mcp || false, acct.perms || null])).digest('base64url').slice(0, 10);

function sign(env, payload) { const key = secret(env); if (!key) throw Object.assign(new Error('sessions are not set up'), { status: 503 }); const body = b64u(JSON.stringify(payload)); return `${body}.${mac(key, body)}`; }
// the payload of a well-formed, untampered, unexpired token; null otherwise
function verify(env, tok, now = Date.now()) {
  const key = secret(env); if (!key || typeof tok !== 'string' || tok.length > 2000) return null;
  const [body, m, extra] = tok.split('.'); if (!body || !m || extra !== undefined) return null;
  const want = mac(key, body); if (want.length !== m.length || !crypto.timingSafeEqual(Buffer.from(want), Buffer.from(m))) return null;
  let o; try { o = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); } catch (e) { return null; }
  if (!o || o.v !== 1 || typeof o.u !== 'string' || typeof o.f !== 'string' || !(o.exp > now) || !(o.iat <= now + 60e3)) return null;
  return o;
}
// the account as the page may see it (no hash)
function account(u, R) {
  if (u === 'owner') return { u: 'owner', name: 'Owner', role: 'owner' };
  const P = A.permsFor(u, A.publicRecord(R)), B = A.BUILT_IN[u];
  if (B) { if (B.mosha && !P.mosha) P.mosha = B.mosha; if (B.home && !P.home) P.home = B.home; }   // built-in defaults by key: a stored copy of the record (a new password) does not lose them
  if (u === 'macro' && !P.home) P.home = 'macro';   // owner, 18 Nov 2026: the "macro" account's first page is the Macro desk
  return { u, ...P, name: P.name || u, role: A.ownerLevel({ u, ...P }) ? 'owner' : P.role === 'owner' ? 'viewer' : P.role };
}
function issue(env, u, h, acct, now = Date.now()) {
  const key = secret(env); if (!key) throw Object.assign(new Error('sessions are not set up'), { status: 503 });
  return sign(env, { v: 1, u, n: acct.name, r: acct.role, f: fpOf(key, h), pv: pvOf(acct), iat: now, exp: now + TTL });
}

// Password check for /api/login. Returns { u, h, account } or null; every failure looks the same to the caller (no user
// enumeration). Throws 503 when the list cannot be read.
// Sign-in (18 Nov 2026, owner: "login with email or username and password"): `id` = the account's username (its key, unique,
// case-insensitive; the owner is "owner" or "admin") or the email stored on its record. With an id only that account is checked;
// without one only the owner and the built-in members are checked (their passwords stay unique among themselves). Every miss returns null the same way.
// the owner's password record as it stands: the one set on the Profile, else the first one. A store that cannot be read = 503.
async function ownerHash(deps) {
  if (!deps || !deps.ownerHash) return A.OWNER_HASH;
  try { const r = await deps.ownerHash(); return (r && r.hash) || A.OWNER_HASH; } catch (e) { throw Object.assign(new Error('the owner record could not be read'), { status: 503 }); }
}
const OWNER_IDS = ['owner', 'admin'];
async function login(deps, pw, id) {
  if (typeof pw !== 'string' || !pw || pw.length > 200) return null;
  const who = typeof id === 'string' ? id.trim().toLowerCase().slice(0, 254) : '';
  if (who) {
    if (OWNER_IDS.includes(who)) { const h = await ownerHash(deps); return A.checkPw(pw, h) ? { u: 'owner', h, account: account('owner') } : null; }
    const users = await A.userList(deps); let hit = null;
    for (const k of Object.keys(users)) { const R = users[k]; if (!R || !A.KEY_RE.test(k)) continue;
      const mine = who.includes('@') ? !!R.email && String(R.email).toLowerCase() === who : k === who;
      if (mine && !hit) hit = k; }
    const h = hit ? users[hit].hash : null;   // one check whether or not the account exists (api/_password.js)
    if (!A.checkPw(pw, h)) return null;
    return hit ? { u: hit, h, account: account(hit, users[hit]) } : null;
  }
  // no username or email: refused (owner, 9 Dec 2026: sign in with a username or email only; password-only sign-in is gone)
  return null;
}
// The token's account as the user list stands now: null when removed, disabled, or the password changed since; current role
// and perms otherwise. Throws 503 when the list cannot be read (fail closed).
async function current(env, deps, tok) {
  const key = secret(env); if (!tok || !key) return null;
  const same = (h) => { const want = fpOf(key, h); return want.length === tok.f.length && crypto.timingSafeEqual(Buffer.from(want), Buffer.from(tok.f)); };
  if (tok.u === 'owner') return same(await ownerHash(deps)) ? account('owner') : null;
  if (!A.KEY_RE.test(tok.u)) return null;
  const users = deps.users || await A.userList(deps), R = users[tok.u];
  return R && A.isHash(R.hash) && same(R.hash) ? account(tok.u, R) : null;
}

function cookieOf(req) { const m = String((req.headers && req.headers.cookie) || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`)); try { return m ? decodeURIComponent(m[1]) : null; } catch (e) { return null; } }
const setCookie = (tok) => `${COOKIE}=${encodeURIComponent(tok)}; Path=/; Max-Age=${TTL / 1000}; HttpOnly; Secure; SameSite=Lax`;
const clearCookie = () => `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
// state-changing calls: a browser sending an Origin from another site is refused (SameSite=Lax already keeps the cookie off
// cross-site POSTs; this is the second lock). No Origin (server-to-server, old browsers) passes.
function sameOrigin(req) {
  const o = req.headers && req.headers.origin; if (!o) return true;
  try { return new URL(o).host === String(req.headers.host || ''); } catch (e) { return false; }
}

// a short per-instance cache of the user list for hot paths (/cdata): one Blob read a minute at most; fails closed when it has
// never been read. Login, /api/me, /api/profile and /api/users always read it fresh.
const CACHE = { at: 0, users: null };
async function cachedUsers(deps, ms = 60e3, now = Date.now()) {
  if (CACHE.users && now - CACHE.at < ms) return CACHE.users;
  try { CACHE.users = await A.userList(deps); CACHE.at = now; return CACHE.users; }
  catch (e) { if (CACHE.users && now - CACHE.at < 10 * 60e3) return CACHE.users; throw e; }
}
// the same for the owner's record
const OWN = { at: 0, rec: undefined };
async function cachedOwner(deps, ms, now = Date.now()) {
  if (OWN.rec !== undefined && now - OWN.at < ms) return OWN.rec;
  try { OWN.rec = await deps.ownerHash(); OWN.at = now; return OWN.rec; }
  catch (e) { if (OWN.rec !== undefined && now - OWN.at < 10 * 60e3) return OWN.rec; throw e; }
}
const forget = () => { CACHE.at = 0; CACHE.users = null; OWN.at = 0; OWN.rec = undefined; };   // after a password change
// The signed-in account for a request, or null. opts.cacheMs: use the short user-list cache.
async function fromRequest(req, env, deps, opts = {}) {
  const tok = verify(env, cookieOf(req), opts.now ?? Date.now()); if (!tok) return null;
  if (tok.u !== 'owner' && opts.cacheMs) return current(env, { ...deps, users: await cachedUsers(deps, opts.cacheMs) }, tok);
  if (tok.u === 'owner' && opts.cacheMs && deps && deps.ownerHash) return current(env, { ...deps, ownerHash: () => cachedOwner(deps, opts.cacheMs) }, tok);
  return current(env, deps, tok);
}
// the owner's session: for owner-only calls that also take the owner password
async function isOwnerSession(req, env = process.env) { const tok = verify(env, cookieOf(req)); return !!(tok && A.ownerLevel(tok) && A.ownerLevel(await current(env, defaultDeps(env), tok))); }
// the keyed fingerprint of a password hash, as a session carries it (api/passkey.js keeps it on each passkey, 17 Nov 2026)
const fingerprint = (env, h) => { const key = secret(env); return key ? fpOf(key, h) : null; };
const defaultDeps = (env) => ({ blobUsers: () => A.blobUsers(env), ...(env.BLOB_READ_WRITE_TOKEN ? { ownerHash: () => A.storedOwner(env) } : {}) });

module.exports = { ownerHash, forget, COOKIE, TTL, secret, sign, verify, issue, login, current, account, cookieOf, setCookie, clearCookie, sameOrigin, fromRequest, isOwnerSession, cachedUsers, defaultDeps, pvOf, fingerprint, _cache: CACHE };
