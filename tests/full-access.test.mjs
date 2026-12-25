// node --test tests/full-access.test.mjs: "give macro the same access as me (owner)" (25 Dec 2026). What the owner may do, macro may; nobody else gained anything.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const R = createRequire(import.meta.url), A = R('../api/_accounts.js'), S = R('../api/_session.js'), U = R('../api/users.js'), P = R('../api/_password.js');
const env = { CTRADER_LINK_KEY: '32-test-character-ctrader-link-key', BLOB_READ_WRITE_TOKEN: 'blob', CTRADER_CLIENT_ID: 'cid', CTRADER_CLIENT_SECRET: 'secret' };
const answer = () => { const r = { headers: {}, setHeader(k, v) { r.headers[k] = v; }, status(n) { r.code = n; return r; }, json(b) { r.body = b; return r; }, send(b) { r.body = b; return r; }, end() { return r; }, redirect(n, to) { r.code = n; r.to = to; return r; } }; return r; };
const rec = (x = {}) => ({ name: 'X', role: 'viewer', hash: 'h', ...x });

test('by the account key only: no stored role, flag or lookalike name gives it, and a removed account loses it', () => {
  assert.deepEqual(A.FULL_ACCESS, ['macro']); assert.equal(A.ownerLevel({ u: 'owner' }), true); assert.equal(A.ownerLevel({ u: 'macro' }), true);
  for (const a of [null, undefined, {}, { u: 'macro', disabled: true }, { u: 'Macro' }, { u: 'macro2' }, { u: 'fred', role: 'owner' }, { u: 'ana', full: true }]) assert.equal(A.ownerLevel(a), false, JSON.stringify(a));
  assert.equal(S.account('macro', rec()).role, 'owner'); assert.equal(S.account('macro', rec()).u, 'macro');
  assert.equal(S.account('fred', rec({ role: 'owner' })).role, 'viewer', 'a forged stored role is not believed'); assert.equal(S.account('ana', rec()).role, 'viewer');
  assert.equal(U.clean({ ana: { name: 'Ana', role: 'owner', hash: 'a'.repeat(64) } }), null, 'and cannot be saved');
  assert.equal(A.stripHashes({ macro: rec(), ana: rec() }).macro.role, 'viewer', 'the Users page saves back the record as stored'); assert.equal(A.stripHashes({ ana: rec() }).ana.full, undefined);
});

test('a real session of macro is let in where the owner is; another member is not', async () => {
  const users = { macro: { name: 'Macro', role: 'viewer', hash: P.make('a long password 1') }, ana: { name: 'Ana', role: 'viewer', hash: P.make('a long password 2') } };
  const deps = { blobUsers: async () => ({ users }), builtIns: {} }, cookie = (u) => ({ cookie: S.COOKIE + '=' + encodeURIComponent(S.issue(env, u, users[u].hash, S.account(u, users[u]))) });
  const who = (u) => S.fromRequest({ headers: cookie(u) }, env, deps);
  const m = await who('macro'), n = await who('ana'); assert.equal(m.role, 'owner'); assert.equal(n.role, 'viewer');
  const get = async (file, u, query = {}) => { const r = answer(); await R('../api/' + file).handle({ method: 'GET', headers: {}, query, url: '/x' }, r, { env, who: async () => u, store: { get: async () => [] }, fetch: async () => { throw new Error('offline'); } }).catch(() => {}); return r.code; };
  for (const f of ['live-settings.js', 'demo-settings.js', 'desk-chat.js', 'desk-facts.js']) { assert.equal(await get(f, n), 403, f); assert.notEqual(await get(f, m), 403, f); }
  const list = async (u) => { const r = answer(); await U.handle({ method: 'GET', headers: cookie(u) }, r, { env, deps, load: async () => ({ users }), builtIns: {}, seen: {} }); return Object.keys(r.body.users || {}).sort(); };
  assert.deepEqual(await list('macro'), ['ana', 'macro']); assert.deepEqual(await list('ana'), ['ana']);
});

test('the cTrader page: macro runs the switches on the owner\'s connection, but cannot put another sign-in in its place', async () => {
  const { handle } = R('../api/ctrader-link.js'), asked = [];
  const act = async (action, u, p = {}) => { const r = answer(); await handle({ method: 'POST', headers: { host: 'x.test', origin: 'https://x.test' }, body: { action, ...p } }, r, { env, demoDb: {}, deps: { who: async () => ({ u }), store: { get: async (k) => { asked.push(k); return null; } }, blobUsers: async () => ({ users: {} }), v3Record: async () => ({ ok: 1 }) } }); return r; };
  assert.equal((await act('obsidian-auto-record', 'macro')).code, 200); assert.equal((await act('obsidian-auto-record', 'fred')).code, 403);
  assert.equal((await act('obsidian-v3-check', 'macro')).body.state, 'not-linked'); assert.ok(asked.includes('owner') && !asked.includes('macro'), 'the owner\'s connection, never a mix of the two');
  for (const a of ['obsidian-v3-connect', 'obsidian-demo-connect']) { const r = await act(a, 'macro', { account: 'a'.repeat(43) }); assert.equal(r.code, 403, a); assert.match(r.body.error, /Only the owner can connect/); assert.equal(r.headers['Set-Cookie'], undefined); }
  assert.equal((await act('obsidian-v3-connect', 'owner')).code, 200);
});

test('each keeps its own: password, class link, licensed data, email address', async () => {
  const src = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  assert.match(src('api/password.js'), /owner = u === 'owner'/, 'macro changes its own password, never the owner\'s'); assert.match(src('api/lse.js'), /acct\.u !== 'owner'/);
  const r = answer(); await R('../api/email.js').handle({ method: 'GET', headers: {} }, r, { env: {}, binding: null, who: async () => ({ u: 'macro' }) }); assert.match(r.body.from, /^macro@/);
  assert.match(src('api/studio.js'), /linkOf\(host \? a\.u : 'owner'\)/);
  // the page: full access is the role; the name, scripts and drawings are the account's own
  const html = src('market-structure.html'), head = html.slice(html.indexOf('window.MS_ACCT = A;'), html.indexOf("window.MS_PERMS = E;"));
  const run = (A0) => { const w = { msPerms: () => ({}) }, d = { documentElement: { dataset: {} } }; new Function('A', 'window', 'document', head)(A0, w, d); return [w.MS_WHO, d.documentElement.dataset.role, d.documentElement.dataset.mode]; };
  assert.deepEqual(run({ u: 'owner', name: 'Owner', role: 'owner' }), ['owner', 'owner', 'admin']); assert.deepEqual(run({ u: 'macro', name: 'Macro', role: 'owner' }), ['Macro', 'owner', 'admin']);
  assert.deepEqual(run({ u: 'ana', name: 'Ana', role: 'viewer' }), ['Ana', 'viewer', 'admin']); assert.deepEqual(run(null), [null, 'public', 'public']);
});
