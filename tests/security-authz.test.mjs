// node --test tests/security-authz.test.mjs — permanent access-control and session checks (9 Dec 2026 security pass).
// Offline: real handlers, network stubbed, fake member. Nothing here proves a Cloudflare rule, a store or a live site.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const R = fileURLToPath(new URL('../api/', import.meta.url));
const S = require(R + '_session.js'), login = require(R + 'login.js');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const ENV = { SESSION_SECRET: 'probe-secret-0123456789abcdef' };
const deps = { builtIns: { luxus: { name: 'Luxus', hash: sha('lx-pw'), role: 'viewer' } }, blobUsers: async () => ({ users: {} }) };
const res = () => { const r = { code: 0, body: null, headers: {} }; r.setHeader = (k, v) => { r.headers[k.toLowerCase()] = v; }; r.getHeader = (k) => r.headers[k.toLowerCase()]; r.status = (c) => { r.code = c; return r; }; r.json = (b) => { r.body = b; return r; }; r.send = (b) => { r.body = b; return r; }; r.end = (b) => { if (b !== undefined) r.body = b; return r; }; r.write = () => true; return r; };
const member = async () => { const r = res(); await login.handle({ method: 'POST', headers: { host: 'x.test' }, body: { id: 'luxus', password: 'lx-pw' } }, r, { env: ENV, deps }); return String(r.headers['set-cookie']).split(';')[0]; };
const names = fs.readdirSync(R).filter((f) => f.endsWith('.js') && !f.startsWith('_')).map((f) => f.slice(0, -3));
// handlers whose anonymous answer is public by design: they carry no account or trading data
const PUBLIC = new Set(['me', 'status', 'battle', 'live-room', 'studio', 'bridge', 'signup', 'bars', 'stream', 'login', 'logout', 'passkey', 'push', 'contact', 'mcp', 'data', 'eqx-bridge', 'ctrader-link', 'journal', 'mosha', 'mosha-lessons', 'notify', 'profile', 'sounds', 'trade-journal', 'trade-review', 'edge-analyst', 'users', 'structure-assistant', 'desk-chat']);

test('every handler file is known to this test (a new endpoint must be added to the lists on purpose)', () => {
  const PROTECTED = ['daily', 'demo-settings', 'live-settings', 'evolve', 'member-settings', 'desk-facts', 'lse', 'tester', 'chart-state', 'password', 'email', 'ai-status', 'ai-tools', 'suite-circle', 'suite-response', 'suite-ops'];
  for (const n of names) assert.ok(PUBLIC.has(n) || PROTECTED.includes(n), `new endpoint "${n}": add it to PUBLIC or PROTECTED after checking its sign-in rule`);
});
test('owner/member endpoints refuse an anonymous caller', async () => {
  global.fetch = async () => ({ ok: false, status: 404, json: async () => ({}), text: async () => '', arrayBuffer: async () => new ArrayBuffer(0), headers: { get: () => null } });
  for (const n of ['daily', 'demo-settings', 'live-settings', 'evolve', 'member-settings', 'desk-facts', 'lse', 'tester', 'chart-state', 'password', 'email', 'ai-status', 'ai-tools', 'suite-circle', 'suite-response', 'suite-ops']) {
    let h = require(R + n + '.js'); h = typeof h === 'function' ? h : h.default || h.handle;
    const r = res(); await h({ method: 'GET', headers: { host: 'x.test' }, query: {}, url: '/api/' + n }, r);
    assert.ok(([401, 403].concat(n === 'tester' || n === 'chart-state' || n === 'password' ? [503] : [])).includes(r.code), `${n} answered ${r.code} to an anonymous GET`);   // tester: 503 when no store is set up here (it fails closed, no data); 401 once configured
  }
});
// anyone with the link joins (owner, 24 Dec 2026), as a guest under a name; nobody but the owner's own account is the host
test('Studio: without an account, or with a forged cookie, only a guest with a name; a member with a code is never the host', async () => {
  const door = require(R + 'studio.js'), code = 'ABC234', ask = async (cookie, more) => { const r = res(); await door.handle({ method: 'POST', headers: { host: 'x.test', ...(cookie ? { cookie } : {}) }, body: { code, host: true, u: 'owner', ...more } }, r, { env: ENV, rooms: true, who: (q) => S.fromRequest(q, ENV, deps) }); return r; };
  const c = await member(); for (const bad of [null, c.slice(0, -4) + 'AAAA']) { const r = await ask(bad); assert.equal(r.code, 400); assert.equal(r.body.ticket, undefined); const g = await ask(bad, { name: 'owner', me: 'abcdef0123456789' }), t = require(R + '_battle.js').readTicket(ENV, g.body.ticket); assert.deepEqual([g.code, g.body.host, t.h, t.u], [200, false, false, 'guest:abcdef0123456789']); }
  const r = await ask(c); assert.equal(r.code, 200); assert.equal(r.body.host, false); assert.equal(require(R + '_battle.js').readTicket(ENV, r.body.ticket).h, false);
});
test('owner-only endpoints refuse a signed-in member', async () => {
  const cookie = await member();
  const deskFacts = require(R + 'desk-facts.js');
  const r = res(); await deskFacts.handle({ method: 'GET', headers: { host: 'x.test', cookie }, query: { market: 'eurusd' } }, r, { env: ENV, who: (q) => S.fromRequest(q, ENV, deps) });
  assert.ok([403].includes(r.code), 'desk-facts answered a member with ' + r.code);
  const deskChat = require(R + 'desk-chat.js');
  const r2 = res(); await deskChat.handle({ method: 'POST', headers: { host: 'x.test', origin: 'https://x.test', cookie }, body: { question: 'hi' }, query: {} }, r2, { env: ENV, who: (q) => S.fromRequest(q, ENV, deps), store: { get: async () => null, put: async () => {} } });
  assert.ok([403].includes(r2.code), 'desk-chat answered a member with ' + r2.code);
});
test('forged, altered or foreign session cookies give no account', async () => {
  const c = await member(), name = c.split('=')[0], val = c.slice(name.length + 1), [p, sig = ''] = val.split('.');
  const who = async (cookie, env = ENV) => { try { const a = await S.fromRequest({ headers: { host: 'x.test', cookie }, method: 'GET' }, env, deps); return a ? a.u : null; } catch (e) { return null; } };
  assert.ok(await who(c), 'the real cookie works');
  const bad = ['', name + '=', c.slice(0, -6), name + '=' + p + '.' + sig.slice(0, -2) + (sig.slice(-2) === 'AA' ? 'BB' : 'AA'), name + '=' + p,
    name + '=' + Buffer.from(JSON.stringify({ u: 'owner', exp: 9e12 })).toString('base64url') + '.' + sig,
    name + '=' + Buffer.from('{"alg":"none"}').toString('base64url') + '.' + Buffer.from('{"u":"owner"}').toString('base64url') + '.',
    name + '=%%%%', name + '=' + 'A'.repeat(100000), name + "=' OR 1=1--"];
  for (const b of bad) assert.equal(await who(b), null, 'accepted: ' + b.slice(0, 40));
  assert.equal(await who(c, { SESSION_SECRET: 'other-secret-0123456789abcdef' }), null, 'a cookie from another secret');
});
test('the session cookie is HttpOnly, Secure and SameSite', async () => {
  const r = res(); await login.handle({ method: 'POST', headers: { host: 'x.test' }, body: { id: 'luxus', password: 'lx-pw' } }, r, { env: ENV, deps });
  const ck = String(r.headers['set-cookie']); for (const f of ['HttpOnly', 'Secure', 'SameSite=Lax']) assert.ok(ck.includes(f), f);
});
test('no handler reads who the user is from the request: identity comes from the session', () => {
  for (const n of names) {
    const src = fs.readFileSync(R + n + '.js', 'utf8');
    assert.ok(!/(req\.query|req\.body|query|body|b|q)\.(who|uid|userId|user|as)\b\s*[^=!]/.test(src.replace(/d\.who/g, '')) || ['users', 'login', 'signup', 'ctrader-link', 'bridge', 'mcp'].includes(n), `${n} may take an identity from the request`);
  }
});
test('state-changing member endpoints refuse a cross-origin POST with a valid cookie', async () => {
  const cookie = await member(), m = {}, store = { get: async (k) => m[k] || null, put: async (k, v) => { m[k] = v; } };
  const profile = require(R + 'profile.js');
  const r = res(); await profile.handle({ method: 'POST', headers: { host: 'x.test', origin: 'https://evil.test', cookie }, body: { name: 'x' }, query: {} }, r, { env: ENV, deps, store });
  assert.equal(r.code, 403);
});
