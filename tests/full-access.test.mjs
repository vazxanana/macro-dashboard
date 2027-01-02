// node --test tests/full-access.test.mjs: "give macro the same access as me (owner)" (25 Dec 2026). What the owner may do, macro may; nobody else gained anything.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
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
  for (const f of ['live-settings.js', 'demo-settings.js']) { assert.equal(await get(f, m), 403, 'the owner\'s own accounts: ' + f); assert.notEqual(await get(f, { u: 'owner' }), 403, f); }
  for (const f of ['desk-chat.js', 'desk-facts.js']) { assert.equal(await get(f, n), 403, f); assert.notEqual(await get(f, m), 403, f); }
  const list = async (u) => { const r = answer(); await U.handle({ method: 'GET', headers: cookie(u) }, r, { env, deps, load: async () => ({ users }), builtIns: {}, seen: {} }); return Object.keys(r.body.users || {}).sort(); };
  assert.deepEqual(await list('macro'), ['ana', 'macro']); assert.deepEqual(await list('ana'), ['ana']);
});

test('cTrader: macro signs in for its own accounts; the owner\'s connection, bots and accounts are out of its reach', async () => {
  const L = R('../api/ctrader-link.js'), users = { macro: { name: 'Macro', role: 'viewer', hash: P.make('a long password 1') } }, saved = new Map([['obsidian-owner-execution-link-v1', { box: L._t.seal(env, { accessToken: 'own-tok', refreshToken: 'r', exp: Date.now() + 1e8, scope: 'trade' }) }]]), asked = [];
  const deps = (u, more = {}) => ({ who: async () => ({ u }), store: { get: async (k) => { asked.push(k); return saved.get(k) || null; }, set: async (k, v) => { saved.set(k, v); } }, blobUsers: async () => ({ users }), builtIns: {}, ownerHash: 'x'.repeat(64), v3Record: async () => ({ ok: 1 }),
    readAccounts: async (WS, tok) => (tok === 'own-tok' ? [{ id: '11', login: '5011', live: false, demoEligible: true }] : [{ id: '77', login: '7077', live: false, demoEligible: true }]), ...more });
  const act = async (action, u, p = {}) => { const r = answer(); await L.handle({ method: 'POST', headers: { host: 'x.test', origin: 'https://x.test' }, body: { action, ...p } }, r, { env, demoDb: {}, deps: deps(u) }); return r; };
  for (const a of ['obsidian-auto-record', 'obsidian-auto-status', 'obsidian-auto-set', 'obsidian-auto-stop-all', 'obsidian-original-set', 'breakouts-set', 'obsidian-risk-set', 'obsidian-v3-demo-preflight', 'obsidian-demo-connect', 'obsidian-demo-status', 'obsidian-demo-prepare', 'obsidian-demo-submit'])
    { const r = await act(a, 'macro', { account: 'a'.repeat(43) }); assert.equal(r.code, 403, a); assert.match(r.body.error, /owner's own accounts/, a); }
  assert.equal((await act('obsidian-auto-record', 'owner')).code, 200);
  assert.equal((await act('obsidian-v3-check', 'macro')).body.state, 'not-linked', 'the owner being connected gives macro nothing'); assert.ok(!asked.includes('obsidian-owner-execution-link-v1') && !asked.includes('owner'));
  // the sign-in: macro's own, kept under macro's name, and the owner's stays as it was
  const go = await act('obsidian-v3-connect', 'macro'); assert.equal(go.code, 200); const url = new URL(go.body.url), cookie = go.headers['Set-Cookie'].split(';')[0], ownerBox = saved.get('obsidian-owner-execution-link-v1');
  const back = async (u) => { const r = answer(); await L.handle({ method: 'GET', headers: { host: 'x.test', cookie }, query: { code: 'c', state: url.searchParams.get('state') } }, r, { env, deps: deps(u, { tradeCheck: async () => ({ scope: 'trade' }), fetch: async () => ({ ok: true, status: 200, json: async () => ({ accessToken: 'mac-tok', refreshToken: 'mr', expiresIn: 1e6 }) }) }) }); return r.to; };
  assert.match(await back('owner'), /v3ct=expired/, 'nobody else can finish it'); assert.match(await back('macro'), /v3ct=trade-linked/); assert.equal(saved.get('obsidian-owner-execution-link-v1'), ownerBox);
  const m = (await act('obsidian-v3-check', 'macro')).body, o = (await act('obsidian-v3-check', 'owner')).body; assert.deepEqual([m.accounts.map((a) => a.tail), o.accounts.map((a) => a.tail)], [['7077'], ['5011']]);
  assert.equal((await act('obsidian-v3-account', 'macro', { account: o.accounts[0].key })).code, 404, 'the owner\'s account key opens nothing');
  assert.equal((await act('obsidian-v3-connect', 'fred')).code, 403);
  // the copier: each on its own approval and its own tables
  const st = { get: async (k) => saved.get(k) || null }; assert.equal(await L.readOwnerTradeToken(env, st, 'macro'), 'mac-tok'); assert.equal(await L.readOwnerTradeToken(env, st), 'own-tok');
  const sql = []; const db = { prepare: (q) => (sql.push(q), q) }; assert.equal(L.ownTables(db, 'owner'), db); L.ownTables(db, 'macro').prepare('SELECT * FROM chart_orders, chart_accounts, copy_master, copy_left, obsidian_v3'); assert.equal(sql[0], 'SELECT * FROM chart_orders_macro, chart_accounts_macro, copy_master_macro, copy_left_macro, obsidian_v3');
});

test('demo ticket locks and half-close claims are isolated for the owner and each member', () => {
  const { ownTables } = R('../api/ctrader-link.js');
  const db = new DatabaseSync(':memory:');
  try {
    const users = ['owner', 'macro', 'ana'];
    const scopes = users.map(u => ownTables(db, u));
    assert.equal(scopes[0], db);
    // Exercise the table-name mapping independently of the broker or login permissions.
    for (const table of ['chart_review_locks', 'chart_half_claims']) {
      const claim = scope => scope.prepare('INSERT OR IGNORE INTO ' + table + ' (ticket, volume) VALUES (?, ?)').run('same-ticket', 250).changes;
      for (const scope of scopes) {
        scope.prepare('CREATE TABLE IF NOT EXISTS ' + table + ' (ticket TEXT, volume INTEGER, PRIMARY KEY(ticket, volume))').run();
        assert.equal(claim(scope), 1);
        assert.equal(claim(scope), 0);
      }
      assert.deepEqual(db.prepare('SELECT name FROM sqlite_master WHERE type = ? AND name GLOB ? ORDER BY name').all('table', table + '*').map(row => row.name),
        [table, table + '_ana', table + '_macro']);
      assert.equal(scopes[1].prepare('DELETE FROM ' + table + ' WHERE ticket = ?').run('same-ticket').changes, 1);
      assert.deepEqual(scopes.map(claim), [0, 1, 0]);
    }
  } finally {
    db.close();
  }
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
