// node --test tests/security-fuzz.test.mjs — hostile request bodies against the member endpoints (9 Dec 2026 security pass).
// A signed-in fake member sends prototype-pollution keys, wrong types, oversized and markup values. Expected: never a 5xx, never a
// thrown error, nothing added to Object.prototype. Offline, in-memory stores. It does not prove the real store or Cloudflare layer.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const R = new URL('../api/', import.meta.url).pathname;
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
const ENDPOINTS = [['mosha', () => ({ store: one() })], ['journal', () => ({ store: perUser() })], ['notify', () => ({ store: one() })], ['sounds', () => ({ store: one({}), isOwner: () => false })], ['profile', () => ({ store: perUser() })]];

test('member endpoints survive hostile bodies', async () => {
  const lr = res(); await login.handle({ method: 'POST', headers: { host: 'x.test' }, body: { password: 'lx-pw' } }, lr, { env: ENV, deps });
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
