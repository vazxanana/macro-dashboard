// node --test tests/security-fuzz.test.mjs — hostile request bodies against the member endpoints (9 Dec 2026 security pass).
// A signed-in fake member sends prototype-pollution keys, wrong types, oversized and markup values. Expected: never a 5xx, never a
// thrown error, nothing added to Object.prototype. Offline, in-memory stores. It does not prove the real store or Cloudflare layer.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
import { fileURLToPath } from 'node:url';
const R = fileURLToPath(new URL('../api/', import.meta.url));
const S = require(R + '_session.js'), login = require(R + 'login.js');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex'), ENV = { SESSION_SECRET: 'probe-secret-0123456789abcdef' };
const deps = { builtIns: { luxus: { name: 'Luxus', hash: sha('lx-pw'), role: 'viewer' } }, blobUsers: async () => ({ users: {} }) };
const res = () => { const r = { code: 0, body: null, headers: {} }; r.setHeader = (k, v) => { r.headers[k.toLowerCase()] = v; }; r.getHeader = (k) => r.headers[k.toLowerCase()]; r.status = (c) => { r.code = c; return r; }; r.json = (b) => { r.body = b; return r; }; r.send = (b) => { r.body = b; return r; }; r.end = () => r; return r; };
const who = (q) => S.fromRequest(q, ENV, deps);
const one = (init = []) => { let v = init; return { get: async () => v, put: async (x) => { v = x; } }; };           // a single shared list
const perUser = () => { const m = {}; return { get: async (u) => m[u] || [], put: async (u, x) => { m[u] = x; } }; };   // one list a member
const BODIES = [
  { __proto__: null, a: 1 }, JSON.parse('{"__proto__":{"polluted":"yes"},"title":"x"}'), JSON.parse('{"constructor":{"prototype":{"polluted2":"yes"}}}'),
  [], 5, 'str', null, undefined, '{bad json', '{"__proto__":{"polluted3":1}}',
  { text: 'x'.repeat(2e6), note: 'y'.repeat(2e6), title: 'z'.repeat(2e6) },
  { side: { toString() { return 'buy'; } }, rating: [1, 2], r: 'NaN', entry: 'abc', stop: {}, target: [], market: { a: 1 }, id: { $ne: 1 } },
  { id: '../../etc/passwd', market: 'xau/../../x', name: '<img src=x onerror=alert(1)>', setup: '‮\u0000' },
  { id: -1, r: 1e308, entry: Infinity, stop: -Infinity, at: 'not a date', time: 9e99 },
  { sl: 'data:audio/mp3;base64,' + 'A'.repeat(1e6), tp: 5, name: ['x'] }, { text: '<script>alert(1)</script>', title: 'a'.repeat(100000) },
];
const ENDPOINTS = [['mosha', () => ({ store: one() })], ['journal', () => ({ store: perUser() })], ['notify', () => ({ store: one() })], ['sounds', () => ({ store: one({}), isOwner: () => false })], ['profile', () => ({ store: perUser() })], ['trade-journal', () => ({ store: perUser() })], ['chart-state', () => ({ store: { ...perUser(), get: async () => null, del: async () => {} } })]];

test('member endpoints survive hostile bodies', async () => {
  const lr = res(); await login.handle({ method: 'POST', headers: { host: 'x.test' }, body: { id: 'luxus', password: 'lx-pw' } }, lr, { env: ENV, deps });
  assert.ok(lr.headers['set-cookie'], 'the fake member signed in (a test with no session would prove nothing)');
  const cookie = String(lr.headers['set-cookie']).split(';')[0];
  const bad = [];
  for (const [name, mk] of ENDPOINTS) {
    const h = require(R + name + '.js');
    for (const method of ['POST', 'GET', 'PUT', 'DELETE']) for (const body of BODIES) {
      const r = res(), d = { env: ENV, deps, who, ...mk() };
      try { await h.handle({ method, headers: { host: 'x.test', origin: 'https://x.test', cookie }, body, query: { id: '__proto__', u: 'owner', who: 'owner' }, url: '/api/' + name }, r, d); }
      catch (e) { bad.push(`${name} ${method}: threw ${String(e.message).slice(0, 60)}`); continue; }
      if (r.code >= 500) bad.push(`${name} ${method} ${String(JSON.stringify(body)).slice(0, 40)}: ${r.code} ${JSON.stringify(r.body).slice(0, 60)}`);
    }
  }
  assert.equal(({}).polluted, undefined); assert.equal(({}).polluted2, undefined); assert.equal(({}).polluted3, undefined);
  assert.deepEqual(bad.slice(0, 12), [], `${bad.length} bad answers`);
});

test('sign-up (public): hostile bodies never crash it or pollute; the address check refuses line breaks', async () => {
  const U = require(R + 'users.js');
  for (const e of ['a@b.co\r\nBcc: evil@x.co', 'a@b.co\nBcc:x@y.co', 'a b@c.co', 'x@y.co\n', 'a@b.co ']) assert.ok(!U.EMAIL_RE.test(e), 'accepted ' + JSON.stringify(e));
  assert.ok(U.EMAIL_RE.test('a@b.co'));
  const su = require(R + 'signup.js'), m = {}, sent = [];
  const store = { get: async (k) => m[k] || [], put: async (k, v) => { m[k] = v; } };
  const send = async (to, subject, text, html) => { sent.push({ to, subject }); };
  const bodies = [null, [], 5, '{bad', JSON.parse('{"__proto__":{"polluted4":1},"email":"a@b.co"}'), { email: 'a@b.co', name: 'x'.repeat(1e6), password: 'p'.repeat(1e6) },
    { email: ['a@b.co'], name: {}, password: 5 }, { email: 'a@b.co\r\nBcc: evil@x.co', name: '<script>', password: 'password123' }, { email: 'victim@x.co', name: 'Hi\r\nBcc: evil@x.co', password: 'password123' },
    { email: 'a@b.co', username: '../../x', password: 'abcdefgh1' }, { action: 'forgot', email: { $ne: 1 } }, { action: 'forgot', email: 'x@y.co\nBcc: evil@x.co' }, { action: 'reset', token: 'x'.repeat(1e5), password: 'abcdefgh1' }];
  const bad = [];
  for (const method of ['POST', 'GET']) for (const body of bodies) {
    const r = res();
    try { await su.handle({ method, headers: { host: 'x.test', origin: 'https://x.test' }, body, query: { token: '../x', key: '__proto__', watch: '../x' } }, r, { env: ENV, store, send, loadUsers: async () => ({ users: {} }), saveUsers: async () => {}, builtIns: {}, now: () => 1e12 }); }
    catch (e) { bad.push(`${method} threw ${String(e.message).slice(0, 60)}`); continue; }
    if (r.code >= 500) bad.push(`${method} ${String(JSON.stringify(body)).slice(0, 40)}: ${r.code} ${JSON.stringify(r.body).slice(0, 50)}`);
  }
  assert.equal(({}).polluted4, undefined);
  // note: the happy path (a mail actually sent) is not reached with these stubs, so this loop only guards if it ever is
  for (const e of sent) assert.ok(!/[\r\n]/.test(String(e.to)) && !/[\r\n]/.test(String(e.subject)), 'line break in a mail header: ' + JSON.stringify(e).slice(0, 80));
  assert.deepEqual(bad.slice(0, 10), [], `${bad.length} bad answers`);
});
