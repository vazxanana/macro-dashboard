// node --test tests/password.test.mjs — how passwords are kept (api/_password.js) and changed (api/password.js), 22 Dec 2026. Fakes only.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const P = require('../api/_password.js'), S = require('../api/_session.js'), A = require('../api/_accounts.js'), password = require('../api/password.js'), login = require('../api/login.js'), passkeySrc = fs.readFileSync('api/passkey.js', 'utf8');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex'), ENV = { SESSION_SECRET: 'x'.repeat(32), BLOB_READ_WRITE_TOKEN: 'b' };
let IP = 0;
const res = () => { const r = { code: 0, body: null, headers: {} }; r.setHeader = (k, v) => { r.headers[k.toLowerCase()] = v; }; r.status = (c) => { r.code = c; return r; }; r.json = (b) => { r.body = b; return r; }; return r; };
const run = async (h, req, d) => { const r = res(); await h.handle({ ...req, headers: { host: 'x.test', 'x-real-ip': req.ip || `10.77.0.${++IP}`, ...(req.headers || {}) } }, r, d); return r; };
const cookie = (r) => String(r.headers['set-cookie'] || '').split(';')[0];

function world() {
  const W = { owner: null, users: { users: { maria: { name: 'Maria', role: 'viewer', hash: sha('maria-first-pw'), email: 'm@example.com', perms: { charts: true } } } } };
  const builtIns = { fred: { name: 'Fred', role: 'reviewer', ict: true, hash: sha('fred-first-pw') } };
  W.deps = { builtIns, blobUsers: async () => W.users, ownerHash: async () => W.owner };
  W.d = { env: ENV, deps: W.deps, builtIns, load: async () => W.users, save: async (x) => { W.users = x; }, saveOwner: async (x) => { W.owner = x; } };
  W.in = async (id, pw) => run(login, { method: 'POST', body: { id, password: pw } }, { env: ENV, deps: W.deps, seen: { store: { get: async () => null, put: async () => {} } } });
  W.change = (c, body, more = {}) => run(password, { method: 'POST', headers: { cookie: c, ...(more.headers || {}) }, body, ip: more.ip }, W.d);
  return W;
}

test('a stored password: its own salt, checked right, the old kind still checked, anything else refused', () => {
  const a = P.make('correct horse 1'), b = P.make('correct horse 1'); assert.notEqual(a, b, 'two records of one password differ');
  assert.match(a, /^s1\$[A-Za-z0-9_-]{22}\$[A-Za-z0-9_-]{43}$/); assert.ok(P.check('correct horse 1', a)); assert.ok(!P.check('correct horse 2', a));
  assert.ok(P.check('old-one', sha('old-one'))); assert.ok(!P.check(sha('old-one'), sha('old-one')), 'the record itself is not a password');
  for (const h of [null, undefined, '', 'x', 's1$short$short', {}]) { assert.ok(!P.check('x', h)); assert.ok(!P.isHash(h)); }
  for (const pw of ['', null, 5, 'x'.repeat(201)]) assert.ok(!P.check(pw, a));
});
test('new passwords: 10 characters or more, not an easy one, not the own name', () => {
  for (const p of ['short', '1234567890', 'aaaaaaaaaaaa', 'password123', 'Qwertyuiop1', 'aureumdesk2026', null]) assert.ok(P.refuse(p), String(p));
  assert.ok(P.refuse('christopher12', ['christopher'])); assert.equal(P.refuse('four plain words here', ['maria']), null); assert.equal(P.refuse('maria-password-1', ['maria']), null);
});
test('a member changes their password: only with the present one; other sessions end; the rest of the record stays', async () => {
  const W = world(), first = cookie(await W.in('maria', 'maria-first-pw')), other = cookie(await W.in('maria', 'maria-first-pw')); assert.ok(first);
  assert.equal((await run(password, { method: 'GET' }, W.d)).code, 401); assert.equal((await W.change('', { now: 'a', next: 'b' })).code, 401);
  assert.equal((await W.change(first, { now: 'wrong', next: 'a new long one' })).code, 403);
  assert.equal((await W.change(first, { now: 'maria-first-pw', next: 'short' })).code, 400); assert.equal((await W.change(first, { now: 'maria-first-pw', next: 'maria-first-pw' })).code, 400);
  assert.equal((await W.change(first, { now: 'maria-first-pw', next: 'a new long one' }, { headers: { origin: 'https://evil.test' } })).code, 403);
  const ok = await W.change(first, { now: 'maria-first-pw', next: 'a new long one' }); assert.equal(ok.code, 200, JSON.stringify(ok.body)); assert.deepEqual(ok.body, { ok: true });
  const R = W.users.users.maria; assert.match(R.hash, /^s1\$/); assert.equal(R.email, 'm@example.com'); assert.deepEqual(R.perms, { charts: true }); assert.equal(R.role, 'viewer');
  const now = async (c) => S.fromRequest({ headers: { cookie: c } }, ENV, W.deps); assert.equal(await now(other), null); assert.equal((await now(cookie(ok))).u, 'maria');
  assert.equal((await W.in('maria', 'maria-first-pw')).code, 401); assert.equal((await W.in('maria', 'a new long one')).code, 200); assert.equal((await W.in('m@example.com', 'a new long one')).code, 200);
});
test('a built-in member: asked to renew until they do, and what the built-in entry gives is kept', async () => {
  const W = world(), c = cookie(await W.in('fred', 'fred-first-pw')); assert.deepEqual((await run(password, { method: 'GET', headers: { cookie: c } }, W.d)).body, { renew: true });
  const ok = await W.change(c, { now: 'fred-first-pw', next: 'river stone lamp' }); assert.equal(ok.code, 200); assert.equal(W.users.users.fred.ict, true); assert.ok(W.users.users.maria, 'nobody else changes');
  assert.deepEqual((await run(password, { method: 'GET', headers: { cookie: cookie(ok) } }, W.d)).body, { renew: false }); assert.equal((await W.in('fred', 'fred-first-pw')).code, 401);
});
test('the notice to choose a new password: every account on an earlier record, except macro', async () => {
  const old = (s) => crypto.createHash('sha256').update(s).digest('hex'), W = world();
  W.users.users.ana = { name: 'Ana', role: 'viewer', hash: old('ana-first-pw') }; W.users.users.macro = { name: 'Macro', role: 'viewer', hash: old('macro-first-pw') };
  const ask = async (u, pw) => (await run(password, { method: 'GET', headers: { cookie: cookie(await W.in(u, pw)) } }, W.d)).body.renew;
  assert.equal(await ask('ana', 'ana-first-pw'), true); assert.equal(await ask('macro', 'macro-first-pw'), false);
});
test('the owner: the one set on the Profile is the only one accepted, for sessions too; an unreadable store lets nobody in', async () => {
  const W = world(); W.owner = { v: 1, hash: P.make('first owner words') };
  const c = cookie(await W.in('owner', 'first owner words')); assert.ok(c);
  assert.equal(await S.fromRequest({ headers: { cookie: `ms_session=${S.issue(ENV, 'owner', A.OWNER_HASH, S.account('owner'))}` } }, ENV, W.deps), null, 'a session made with the earlier password');
  const ok = await W.change(c, { now: 'first owner words', next: 'second owner words' }); assert.equal(ok.code, 200); assert.match(W.owner.hash, /^s1\$/);
  assert.equal(await S.fromRequest({ headers: { cookie: c } }, ENV, W.deps), null); assert.equal((await S.fromRequest({ headers: { cookie: cookie(ok) } }, ENV, W.deps)).u, 'owner');
  const down = { ...W.deps, ownerHash: async () => { throw new Error('down'); } }; assert.equal((await run(login, { method: 'POST', body: { id: 'owner', password: 'second owner words' } }, { env: ENV, deps: down })).code, 503);
  await assert.rejects(S.fromRequest({ headers: { cookie: cookie(ok) } }, ENV, down));
  await assert.rejects(A.storedOwner(ENV, { list: async () => ({ blobs: [{ pathname: 'auth/owner.json', url: 'https://s/x' }] }), fetch: async () => ({ ok: true, json: async () => ({ hash: 'x' }) }) }));
  assert.equal(await A.storedOwner(ENV, { list: async () => ({ blobs: [] }) }), null); assert.ok(S.defaultDeps(ENV).ownerHash, 'the site always asks the store');
  assert.match(passkeySrc, /if \(u === 'owner'\) return \{ h: await S\.ownerHash\(deps\)/);
});
test('ten wrong present passwords from one address, then a wait', async () => {
  const W = world(), c = cookie(await W.in('maria', 'maria-first-pw')), ip = '10.99.9.9';
  for (let i = 0; i < 10; i++) assert.equal((await W.change(c, { now: 'wrong' + i, next: 'a new long one' }, { ip })).code, 403);
  assert.equal((await W.change(c, { now: 'maria-first-pw', next: 'a new long one' }, { ip })).code, 429);
});
test('the Worker counts sign-in posts across its copies, before the handler', () => {
  const w = fs.readFileSync('cloudflare/src/worker.mjs', 'utf8'), c = fs.readFileSync('cloudflare/wrangler.jsonc', 'utf8');
  assert.match(w, /GUARDED = new Set\(\['account', 'login', 'password', 'passkey', 'signup'\]\)/); assert.match(w, /if \(h && await tooFast\(name, request, env\)\) return/); assert.match(c, /"name": "SIGNIN_LIMIT"/);
});
