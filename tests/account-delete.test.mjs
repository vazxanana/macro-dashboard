// node --test tests/account-delete.test.mjs — a member deletes their own account (api/account.js), 31 Dec 2026. Fakes and node:sqlite only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const X = require('../api/account.js'), P = require('../api/_password.js'), S = require('../api/_session.js'), login = require('../api/login.js');
const ENV = { SESSION_SECRET: 'x'.repeat(32), BLOB_READ_WRITE_TOKEN: 'b' }, PW = 'four plain words here'; let IP = 0;
const res = () => { const r = { code: 0, headers: {} }; r.setHeader = (k, v) => { r.headers[k.toLowerCase()] = v; }; r.status = (c) => { r.code = c; return r; }; r.json = (b) => { r.body = b; return r; }; return r; };
const run = async (h, req, d) => { const r = res(); await h.handle({ method: 'POST', ...req, headers: { host: 'x.test', 'x-real-ip': `10.88.0.${++IP}`, ...(req.headers || {}) } }, r, d); return r; };
function d1() {
  const q = new DatabaseSync(':memory:');
  q.exec(`CREATE TABLE push_subs(id TEXT,u TEXT); CREATE TABLE suite_events(id INTEGER,who TEXT); CREATE TABLE owner_settings(path TEXT,body TEXT,at INTEGER);
    CREATE TABLE suite_circle(id TEXT,title TEXT,members TEXT,revision INTEGER,content TEXT)`);
  const st = (sql, a = []) => ({ bind: (...b) => st(sql, b), run: async () => ({ meta: { changes: Number(q.prepare(sql).run(...a).changes) } }), all: async () => ({ results: q.prepare(sql).all(...a) }) });
  return { q, prepare: (sql) => st(sql) };
}
function world() {
  const W = { users: { users: { maria: { name: 'Maria', role: 'viewer', hash: P.make(PW), email: 'm@example.com' }, mariana: { name: 'Mariana', role: 'viewer', hash: P.make(PW) } } }, saves: 0 };
  W.F = new Map(Object.entries({ 'profiles/maria.json': { photo: 1 }, 'profiles/mariana.json': { photo: 2 }, 'profiles/banners/maria.json': {}, 'journal/maria.json': [], 'journal-trades/maria.json': [1], 'journal-trades/mariana.json': [2],
    'chart-state/maria.json': { shares: [{ t: 'a'.repeat(24) }] }, ['chart-share/' + 'a'.repeat(24) + '.json']: {}, ['chart-share/' + 'a'.repeat(24) + '.pic.json']: {}, ['chart-share/' + 'b'.repeat(24) + '.json']: {},
    'companion/maria/index.json': {}, 'companion/mariana/index.json': {}, 'ctlink/maria/1.json': {}, 'ctlink/trade-want-maria/1.json': {},
    'presence/seen.json': { maria: 't', mariana: 't' }, 'passkeys/all.json': { v: 1, creds: { a: { u: 'maria' }, b: { u: 'mariana' } }, seen: {} }, 'contact/list.json': [{ u: 'maria' }, { u: 'mariana' }],
    'notices/list.json': [{ id: 1 }, { id: 2, recipient: 'maria' }], 'signups/pending.json': [{ email: 'm@example.com' }, { email: 'o@example.com' }] }));
  W.files = { list: async (p) => [...W.F.keys()].filter((k) => k.startsWith(p)), get: async (p) => W.F.get(p) ?? null, put: async (p, v) => { W.F.set(p, v); }, del: async (l) => { l.forEach((p) => W.F.delete(p)); } };
  W.db = d1(); W.db.q.exec(`INSERT INTO push_subs VALUES('1','maria'),('2','mariana'); INSERT INTO suite_events VALUES(1,'maria'),(2,'mariana'); INSERT INTO owner_settings VALUES('owner/member-settings/maria.json','{}',1),('owner/live-settings.json','{}',1)`);
  W.db.q.prepare('INSERT INTO suite_circle VALUES(?,?,?,?,?)').run('c', 'T', '|owner|maria|mariana|', 3, JSON.stringify({ posts: [{ id: 1, by: 'maria', votes: [] }, { id: 2, by: 'mariana', votes: ['maria', 'owner'] }], round: { picks: [{ by: 'maria' }, { by: 'owner' }] }, board: { by: 'maria' } }));
  W.kv = new Map([['blob:profiles/maria.json', 1], ['blob:companion/maria/old.json', 1], ['blob:profiles/mariana.json', 1], ['meta', { files: { 'profiles/maria.json': {}, 'companion/maria/old.json': { gone: 'x' }, 'profiles/mariana.json': {} } }]]);
  const own = P.make(PW); W.builtIns = { fred: { name: 'Fred', role: 'viewer', hash: P.make(PW) } }; W.earlier = [];
  W.deps = { builtIns: W.builtIns, blobUsers: async () => W.users, ownerHash: async () => ({ hash: own }) };
  W.d = { env: ENV, deps: W.deps, builtIns: W.builtIns, files: W.files, db: W.db, load: async () => W.users, save: async (x) => { W.saves++; W.users = x; }, earlier: async (p) => { W.earlier.push(...p); },
    kv: { get: async (k) => structuredClone(W.kv.get(k)), put: async (k, v) => { W.kv.set(k, JSON.parse(v)); }, delete: async (k) => { W.kv.delete(k); } } };
  W.in = async (id) => String((await run(login, { body: { id, password: PW } }, { env: ENV, deps: W.deps, seen: { store: { get: async () => null, put: async () => {} } } })).headers['set-cookie'] || '').split(';')[0];
  W.go = (cookie, body, more) => run(X, { headers: { cookie, ...more }, body: { remove: true, password: PW, confirm: 'maria', ...body } }, W.d);
  return W;
}
test('refused without a session, the password, the username, or from another site; nothing is touched', async () => {
  const W = world(), c = await W.in('maria'), before = JSON.stringify([...W.F]);
  assert.equal((await W.go('', {})).code, 401); assert.equal((await W.go(c, { password: 'wrong' })).code, 403); assert.equal((await W.go(c, { confirm: 'mariana' })).code, 400);
  assert.equal((await W.go(c, { remove: false })).code, 400); assert.equal((await W.go(c, {}, { origin: 'https://evil.test' })).code, 403); assert.equal((await run(X, { method: 'GET' }, W.d)).code, 405);
  assert.equal(JSON.stringify([...W.F]), before); assert.equal(W.saves, 0);
});
test('everything of the member goes, nothing of a member whose name starts the same', async () => {
  const W = world(), c = await W.in('maria'), r = await W.go(c, { confirm: ' Maria ' }); assert.equal(r.code, 200, JSON.stringify(r.body)); assert.match(r.headers['set-cookie'], /Max-Age=0/);
  assert.deepEqual([...W.F.keys()].sort(), ['chart-share/' + 'b'.repeat(24) + '.json', 'companion/mariana/index.json', 'contact/list.json', 'journal-trades/mariana.json', 'notices/list.json', 'passkeys/all.json', 'presence/seen.json', 'profiles/mariana.json', 'signups/pending.json']);
  assert.deepEqual(W.F.get('presence/seen.json'), { mariana: 't' }); assert.deepEqual(Object.keys(W.F.get('passkeys/all.json').creds), ['b']); assert.deepEqual(W.F.get('contact/list.json'), [{ u: 'mariana' }]);
  assert.deepEqual(W.F.get('notices/list.json'), [{ id: 1 }]); assert.equal(W.F.get('signups/pending.json').length, 1);
  const n = (t) => W.db.q.prepare(`SELECT count(*) n FROM ${t}`).get().n; assert.deepEqual([n('push_subs'), n('suite_events'), n('owner_settings')], [1, 1, 1]);
  const row = W.db.q.prepare('SELECT * FROM suite_circle').get(), k = JSON.parse(row.content); assert.equal(row.members, '|owner|mariana|'); assert.deepEqual([k.posts.length, k.posts[0].votes, k.round.picks.length, k.board], [1, ['owner'], 1, null]);
  assert.deepEqual([...W.kv.keys()].sort(), ['blob:profiles/mariana.json', 'meta']); assert.deepEqual(Object.keys(W.kv.get('meta').files), ['profiles/mariana.json']); assert.ok(W.earlier.includes('companion/maria/index.json'));
  assert.deepEqual(Object.keys(W.users.users), ['mariana']); assert.equal((await W.go(c, {})).code, 401, 'the old session is dead'); assert.equal(await W.in('maria'), '');
});
test('a step that fails leaves the account, and the next try finishes', async () => {
  const W = world(), c = await W.in('maria'), del = W.files.del; W.files.del = async () => { throw new Error('down'); };
  assert.equal((await W.go(c, {})).code, 503); assert.ok(W.users.users.maria); W.files.del = del; assert.equal((await W.go(c, {})).code, 200); assert.ok(!W.F.has('chart-share/' + 'a'.repeat(24) + '.json'));
});
test('the owner is refused, a member the bots may trade for is refused, a built-in member stays gone', async () => {
  const W = world(); assert.equal((await W.go(await W.in('owner'), { confirm: 'owner' })).code, 403);
  W.F.set('ctlink/trade-maria/1.json', {}); const r = await W.go(await W.in('maria'), {}); assert.equal(r.code, 409); assert.ok(W.users.users.maria); assert.ok(W.F.has('profiles/maria.json'));
  assert.equal((await W.go(await W.in('fred'), { confirm: 'fred' })).code, 200); assert.equal(W.users.users.fred.disabled, true); assert.equal(await W.in('fred'), '');
});
test('a new per-member table or file is on the list', () => {
  const src = fs.readdirSync('api').filter((f) => f.endsWith('.js') && f !== 'account.js').map((f) => fs.readFileSync('api/' + f, 'utf8')).join('\n');
  for (const m of src.matchAll(/CREATE TABLE IF NOT EXISTS (\w+)\s*\(([^`']*)/g)) { const c = (m[2].match(/\b(u|who|member|actor) TEXT/) || [])[1]; if (c) assert.equal(X.TABLES[m[1]], c, `${m[1]} holds member rows`); }
  for (const m of src.matchAll(/`([a-z/-]+)\$\{u\}\.json`/g)) assert.ok(X.filesOf('u').includes(m[1] + 'u.json'), m[1]);
  assert.match(fs.readFileSync('cloudflare/src/worker.mjs', 'utf8'), /name === 'account'[^\n]+db: env\.STORE_DB, kv: env\.BACKUP, earlier/);
});
