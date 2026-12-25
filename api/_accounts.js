// Accounts, server side only (9 Nov 2026 security fix: the page used to carry the built-in users and their password hashes,
// and a hash worked as a session). The browser never sees a hash now: it signs in through /api/login and holds an HttpOnly
// session cookie (api/_session.js). Files starting with "_" under api/ are modules, not endpoints.
//
// Who can sign in: the owner (OWNER_HASH), the built-in members below, and members added or changed on the Users page (private
// Vercel Blob list users/…json, which overrides the built-ins key by key; `disabled: true` removes one). The list fails closed:
// when it cannot be read, nobody but the owner gets in (a removed built-in member never comes back on a Blob error).
const crypto = require('node:crypto');
const P = require('./_password');

const OWNER_HASH = '49c5624f2625ed8b42b6e1bf2819a3a41ddb9743aeca36ea34ea7eb96c252ca8';   // sha256 of the owner's password
// Built-in members (moved here from the page's window.MS_USERS). role: viewer | reviewer; ict: true (write) | 'read'; ct: demo
// accounts' results (labels only); mcp: ChatGPT connector on the profile. The Users page can override any field or disable one.
// ictApply: the member may apply changes to the ICT edge through the connector without the owner's review (api/mcp.js
// canApply). Owner, 10 Nov 2026: on for Fred ("let fred have 100% control of ict"), off for everyone else. A stored
// perms.ictApply (the Users page checkbox, true or false) wins over this default, and council/ict-apply.json on main must
// list the name too. tests/mcp-apply.test.mjs pins who has it.
// mosha: 'read' | 'teach' opens the Mosha desk alone (no other desk); 'teach' also lets the member send lessons there (trade
// screenshots with notes, api/mosha-lessons.js). home: the view the member lands on after sign-in. Owner, 10 Nov 2026: the
// Mosha desk "will be main page of" Luxus, "he will train u, allow him to send you trades images so u can learn". Both are
// built-in defaults applied by key (api/_session.js account), so they survive a stored copy of the record (a new password);
// a stored perms.mosha (the Users page) wins.
const BUILT_IN = Object.freeze({
  fred: { name: 'Fred', hash: '370aed697dc503aecee7d8faad5de775f4f7019c86e672e8d93f3df590527058', role: 'reviewer', ict: true, ct: true, mcp: true, ictApply: true },
  orlando: { name: 'Orlando', hash: '037617a451df6fb39614002d57502a5f7bc240221b1715ed48280534cc478a06', role: 'reviewer', ict: 'read', ct: true },
  luxus: { name: 'Luxus', hash: 'dccc5d01dabcd1c0b9fa89c91e7f4bde603121ee0172b4ff394e6bb30d295e41', role: 'viewer', mosha: 'teach', home: 'mosha' },
  carlos: { name: 'Carlos', hash: '511d45febaa8559a9071091951613e559f0b8b12b3995e6c13c94c81fbee59f0', role: 'viewer', ct: true },
});
const KEY_RE = /^[a-z0-9-]{1,24}$/;
const sha = (s) => crypto.createHash('sha256').update(String(s), 'utf8').digest('hex');
// constant-time compare of two hex hashes (false for anything that is not a 64-char hex string)
const same = (a, b) => /^[0-9a-f]{64}$/.test(String(a)) && /^[0-9a-f]{64}$/.test(String(b)) && crypto.timingSafeEqual(Buffer.from(String(a)), Buffer.from(String(b)));
// 19 Nov 2026 (owner: "macro should be able to login only with password"): stored accounts that, like the built-in members,
// sign in with the password alone (no username or email); their passwords must stay unique (api/signup.js pwClash, api/users.js)
const PW_ONLY = ['macro'];
const builtInUsers = () => JSON.parse(JSON.stringify(BUILT_IN));

// the stored list: the newest Blob users/…json, else council-data users.json (first run, read straight from GitHub on the
// server). Throws when a list exists but cannot be read; null only when there is none at all.
async function blobUsers(env, io = {}) {
  const list = io.list || ((...a) => require('@vercel/blob').list(...a)), fetchFn = io.fetch || fetch, token = env.BLOB_READ_WRITE_TOKEN;
  const { blobs } = await list({ prefix: 'users/', token }); blobs.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
  if (blobs.length) {
    const r = await fetchFn(blobs[0].url, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(`users blob ${r.status}`);
    return r.json();
  }
  const readFile = io.readFile || require('./data.js').readFile;
  const r = await readFile('users.json', env);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`users.json ${r.status}`);
  return JSON.parse(r.buf.toString('utf8'));
}
// built-in users overridden by the stored list, disabled ones removed. deps: { blobUsers: async () => list, builtIns? }.
// Fails closed: if the list cannot be read it throws (status 503), never falling back to the built-ins alone.
async function userList(deps) {
  const users = Object.assign(Object.create(null), deps.builtIns ? JSON.parse(JSON.stringify(deps.builtIns)) : builtInUsers());
  let r; try { r = await deps.blobUsers(); } catch (e) { const err = new Error('the user list could not be read'); err.status = 503; throw err; }
  for (const [k, u] of Object.entries((r && r.users) || {})) { if (u && u.disabled) delete users[k]; else users[k] = u; }
  delete users.owner;   // reserved: "owner" is never a member key
  return users;
}
// The owner's password record, once the owner has set one on the Profile (22 Dec 2026, api/password.js): auth/owner.json in the
// private store, read at the origin. From then on it is the only one accepted. A failed read throws (nobody gets in as the owner on
// a store error, and never with an earlier password); null = none set yet.
const OWNER_FILE = 'auth/owner.json';
async function storedOwner(env, io = {}) {
  const list = io.list || ((...a) => require('@vercel/blob').list(...a)), fetchFn = io.fetch || fetch, token = env.BLOB_READ_WRITE_TOKEN;
  const { blobs } = await list({ prefix: OWNER_FILE, token }), b = blobs.find((x) => x.pathname === OWNER_FILE); if (!b) return null;
  const u = new URL(b.url); u.searchParams.set('cache', '0');
  const r = await fetchFn(u.toString(), { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`owner record ${r.status}`);
  const j = await r.json(); if (!j || !P.isHash(j.hash)) throw new Error('owner record of another shape');
  return j;
}
async function saveOwner(env, rec) { await require('@vercel/blob').put(OWNER_FILE, JSON.stringify(rec), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json', token: env.BLOB_READ_WRITE_TOKEN }); }
// Obsidian opened for a member by key (owner, 25 Dec 2026: "Unlock obsidian to macro"): a default, so the Users page's own switch, once
// saved, wins. Trades only, as for every member (api/_obscut.js).
const OBSIDIAN_ON = ['macro'];
// Obsidian X, its own switch (25 Dec 2026, owner: "Allow Ivan to access obsidian x"): on by default for this key alone; a saved switch wins.
const OBSIDIAN_X_ON = ['ircaires'];
const permsFor = (u, P) => { if (P && OBSIDIAN_ON.includes(u) && !(P.perms && typeof P.perms.obsidian === 'boolean')) P.perms = { ...(P.perms || {}), obsidian: true };
  if (P && OBSIDIAN_X_ON.includes(u) && !(P.perms && typeof P.perms.obsidianX === 'boolean')) P.perms = { ...(P.perms || {}), obsidianX: true }; return P; };
// what the page may know about an account: never the hash
function publicRecord(R) {
  if (!R) return null;
  const out = { name: String(R.name || ''), role: R.role };
  if (R.ict) out.ict = R.ict === 'read' ? 'read' : true; if (R.ct) out.ct = true; if (R.mcp) out.mcp = true; if (R.ictApply === true) out.ictApply = true;
  if (R.mosha === 'teach' || R.mosha === 'read') out.mosha = R.mosha; if (R.home === 'mosha' || R.home === 'macro') out.home = R.home;
  if (R.perms && typeof R.perms === 'object') out.perms = R.perms; if (R.disabled) out.disabled = true;
  return out;
}
const stripHashes = (users) => { const out = {}; for (const [k, u] of Object.entries(users || {})) { out[k] = permsFor(k, publicRecord(u)); if (out[k] && FULL_ACCESS.includes(k)) out[k].full = true; } return out; };

// Full access (25 Dec 2026, owner: "give macro the same access as me (owner) everthing available for me should be available for him"): what the
// owner may see and do, these accounts may too. Decided HERE by the account's key, never by a stored role (api/users.js refuses the role "owner").
// Each keeps its own sign-in, chats, journal, charts and cTrader link. Not shared: the owner's password, the owner's own cTrader sign-in
// (api/ctrader-link.js) and the data licensed to the owner alone (api/lse.js).
const FULL_ACCESS = ['macro'];
const ownerLevel = (acct) => !!acct && (acct.u === 'owner' || (FULL_ACCESS.includes(acct.u) && !acct.disabled));

module.exports = { FULL_ACCESS, ownerLevel, storedOwner, saveOwner, isHash: P.isHash, checkPw: P.check, OWNER_HASH, BUILT_IN, PW_ONLY, KEY_RE, sha, same, builtInUsers, blobUsers, userList, permsFor, publicRecord, stripHashes };
