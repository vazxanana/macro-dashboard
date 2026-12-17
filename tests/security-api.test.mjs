// node --test tests/security-api.test.mjs: the server-side security pass of 10 Dec 2026 (docs/notes/platform.md "Security pass:
// server side (10 Dec 2026)"). Offline: fake user list, fake GitHub reads, fake stores.
//   1. /cdata: the files under owner/ (the owner's live and demo settings, each member's own Obsidian settings) are the owner's
//      alone, like live/; a member reading another member's settings file gets not found.
//   2. /api/ctrader-link?trade-status=<member>: the member's own session (or the owner's) only; it used to answer anyone.
//   3. The Cloudflare adapter refuses a request body over MAX_BODY with 413 before any handler runs.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { run, bodyOf, MAX_BODY } from '../cloudflare/src/adapter.mjs';
const require = createRequire(import.meta.url);
const data = require('../api/data.js'), S = require('../api/_session.js'), A = require('../api/_accounts.js'), LINK = require('../api/ctrader-link.js');

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const ENV = { CTRADER_LINK_KEY: 'link-key-fake-0123456789', CTRADER_CLIENT_ID: 'id', CTRADER_CLIENT_SECRET: 'app-secret', BLOB_READ_WRITE_TOKEN: 'blob-fake' };
// alice has liveTrade 'yes': the owner lets her name her own account (item 69, 6 Dec 2026)
const USERS = { alice: { name: 'Alice', role: 'viewer', hash: sha('alice-pw-1'), perms: { liveTrade: 'yes' } }, bob: { name: 'Bob', role: 'reviewer', hash: sha('bob-pw-22') } };
const deps = { builtIns: {}, blobUsers: async () => ({ users: USERS }) };
const cookieFor = (u) => { const tok = u === 'owner' ? S.issue(ENV, 'owner', A.OWNER_HASH, S.account('owner')) : S.issue(ENV, u, USERS[u].hash, S.account(u, USERS[u]));
  return `${S.COOKIE}=${encodeURIComponent(tok)}`; };
function res() { const r = { code: 0, body: null, headers: {} };
  r.setHeader = (k, v) => { r.headers[k.toLowerCase()] = v; }; r.status = (c) => { r.code = c; return r; };
  r.json = (b) => { r.body = b; return r; }; r.send = (b) => { r.body = b; return r; }; r.end = (b) => { r.body = b ?? null; return r; };
  r.redirect = (c, l) => { r.code = c; r.headers.location = l; return r; }; return r; }

// ---- 1. /cdata owner/ files ----
const FILES = { 'owner/live-settings.json': '{"rules":{"q1":false}}', 'owner/demo-settings.json': '{"v":1}', 'owner/member-settings/alice.json': '{"v":1,"risk":0.001}',
  'owner/member-settings/bob.json': '{"v":1,"news":"pause"}', 'live/account.json': '{"balance":1}', 'macro/veteran.json': '{"at":"x"}' };
const fetchOf = async (u) => { const f = Object.keys(FILES).find((k) => String(u).includes(`/contents/${k}?`) || String(u).includes(`/council-data/${k}?`));
  if (!f) return { ok: false, status: 404 }; const b = Buffer.from(FILES[f]); return { ok: true, status: 200, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const ask = async (p, who) => { S._cache.users = null; const r = res();
  await data.handle({ method: 'GET', headers: { host: 'x.test', ...(who ? { cookie: cookieFor(who) } : {}) }, query: { p } }, r, { env: ENV, fetch: fetchOf, deps }); return r; };

test('cdata: a member reads no file under owner/ (not another member\'s settings, not the owner\'s), nor live/', async () => {
  for (const p of Object.keys(FILES).filter((k) => /^(owner|live)\//.test(k))) {
    for (const who of ['alice', 'bob']) assert.equal((await ask(p, who)).code, 404, `${who} ${p}`);
    assert.equal((await ask(p)).code, 401, `guest ${p}`);
  }
  assert.equal((await ask('OWNER/member-settings/bob.json', 'alice')).code, 404, 'case does not slip past');
});

test('cdata: the owner still reads owner/ and live/; members still read the other signed-in files', async () => {
  for (const p of Object.keys(FILES).filter((k) => /^(owner|live)\//.test(k))) { const r = await ask(p, 'owner'); assert.equal(r.code, 200, p); assert.equal(r.body.toString('utf8'), FILES[p]); }
  assert.equal((await ask('macro/veteran.json', 'alice')).code, 200);
  assert.ok(data.OWNER_ONLY.test('owner/x.json') && data.OWNER_ONLY.test('live/x.json') && !data.OWNER_ONLY.test('ownerish/x.json'));
});

// ---- 2. ctrader-link trade-status ----
function memStore(init = {}) { const m = new Map(Object.entries(init)); return { get: async (k) => m.get(k) ?? null, set: async (k, v) => { m.set(k, v); }, del: async (k) => { m.delete(k); } }; }
const statusOf = async (u, who) => { const r = res(), store = memStore({ 'trade-want-alice': { tail: '1234' }, 'trade-alice': { box: { at: '2026-12-01T10:00:00Z', tail: '1234' } } });
  await LINK.handle({ method: 'GET', headers: { host: 'x.test', ...(who ? { cookie: cookieFor(who) } : {}) }, query: { 'trade-status': u } }, r, { env: ENV, deps: { store, blobUsers: deps.blobUsers, builtIns: {} } }); return r; };

test('ctrader-link trade-status: a visitor gets 401, another member 404, the member and the owner the answer', async () => {
  assert.equal((await statusOf('alice')).code, 401, 'no session');
  assert.equal((await statusOf('alice', 'bob')).code, 404, 'another member learns nothing');
  const own = await statusOf('alice', 'alice'); assert.equal(own.code, 200); assert.deepEqual(own.body, { approved: true, at: '2026-12-01T10:00:00Z' });
  const ow = await statusOf('alice', 'owner'); assert.equal(ow.code, 200); assert.equal(ow.body.approved, true);
  assert.equal((await statusOf('bob', 'bob')).code, 404, 'no digits named: unknown, as before');
  const forged = res(); await LINK.handle({ method: 'GET', headers: { cookie: `${S.COOKIE}=x.y` }, query: { 'trade-status': 'alice' } }, forged, { env: ENV, deps: { store: memStore(), blobUsers: deps.blobUsers, builtIns: {} } });
  assert.equal(forged.code, 401, 'a forged cookie is no session');
});

// ---- 3. request body cap on Cloudflare ----
const okHandler = async (req, r) => r.status(200).json({ got: req.body });
const post = (body, headers = {}) => new Request('https://x.test/api/thing', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body });

test('adapter: a body over the cap is refused with 413 before the handler runs', async () => {
  let ran = false; const h = async (req, r) => { ran = true; return r.status(200).json({}); };
  const big = '"' + 'a'.repeat(MAX_BODY) + '"';
  const r1 = await run(h, post(big), new URL('https://x.test/api/thing')); assert.equal(r1.status, 413); assert.equal(ran, false);
  // a chunked body (no Content-Length) is counted as it arrives
  const chunks = 3, part = new Uint8Array(Math.ceil(MAX_BODY / 2)).fill(97);
  const stream = new ReadableStream({ i: 0, pull(c) { if (this.i++ < chunks) c.enqueue(part); else c.close(); } });
  const r2 = await run(h, new Request('https://x.test/api/thing', { method: 'POST', body: stream, duplex: 'half', headers: { 'content-type': 'text/plain' } }), new URL('https://x.test/api/thing'));
  assert.equal(r2.status, 413); assert.equal(ran, false);
  await assert.rejects(bodyOf(post('{"a":1}'), 3), (e) => e.status === 413, 'the cap is the one asked for');
});

test('adapter: a body under the cap reaches the handler as before', async () => {
  assert.ok(MAX_BODY >= 4 * 1024 * 1024, 'room for a Mosha lesson screenshot (1.5 MB as base64) and the sounds (700 KB)');
  const pic = 'data:image/png;base64,' + Buffer.alloc(1.5 * 1024 * 1024, 1).toString('base64');
  const r = await run(okHandler, post(JSON.stringify({ img: pic })), new URL('https://x.test/api/thing'));
  assert.equal(r.status, 200); assert.equal((await r.json()).got.img.length, pic.length);
  assert.deepEqual(await bodyOf(post('{"a":1}')), { a: 1 });
  assert.equal(await bodyOf(new Request('https://x.test/', { method: 'GET' })), undefined);
});
