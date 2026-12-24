// Messages to the owner (api/contact.js) and the one-time charts announcement (api/_announce.js, api/notify.js ?job=announce).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const C = require('../api/contact.js'), N = require('../api/notify.js'), AN = require('../api/_announce.js');
const mem = (init = []) => { let L = init.slice(); return { get: async () => L.slice(), put: async (x) => { L = x.slice(); }, peek: () => L }; };
const call = async (H, { method = 'GET', body, acct, url = '/', headers = {}, ...d }) => { const res = { code: 0, body: null, setHeader() {}, status(c) { this.code = c; return this; }, json(j) { this.body = j; return this; } };
  await H.handle({ method, body, url, headers, query: Object.fromEntries(new URL(url, 'https://x').searchParams) }, res, { env: { CRON_SECRET: 'c'.repeat(24), OWNER_EMAIL: 'owner@example.com' }, who: async () => acct, sameOrigin: () => true, ...d }); return res; };
const M = { u: 'fred', name: 'Fred' }, O = { u: 'owner', name: 'Owner' };

test('a member writes, only the owner reads and removes; the owner is emailed', async () => {
  const store = mem(), sent = []; const send = async (to, sub, text, html) => sent.push({ to, sub, text, html });
  assert.equal((await call(C, { acct: null, store })).code, 401);
  assert.equal((await call(C, { method: 'POST', body: { text: 'hi' }, acct: M, store, send })).code, 400);
  const r = await call(C, { method: 'POST', body: { text: 'Please add the Ichimoku cloud <b>' }, acct: M, store, send });
  assert.equal(r.code, 200); assert.equal(r.body.mailed, true); assert.equal(sent[0].to, 'owner@example.com'); assert.match(sent[0].sub, /Fred/); assert.doesNotMatch(sent[0].html, /<b>'|Ichimoku cloud <b>/);
  assert.deepEqual((await call(C, { acct: M, store })).body, { canSend: true });           // a member never reads the list
  const L = (await call(C, { acct: O, store })).body.items; assert.equal(L.length, 1); assert.equal(L[0].u, 'fred'); assert.equal(L[0].text, 'Please add the Ichimoku cloud <b>');
  assert.equal((await call(C, { method: 'POST', body: { remove: L[0].id }, acct: M, store })).code, 403);
  assert.equal((await call(C, { method: 'POST', body: { remove: L[0].id }, acct: O, store })).body.removed, 1);
  assert.equal(store.peek().length, 0);
});

test('limits: 1000 characters, five an hour an account, a foreign origin refused, a failing sender keeps the message', async () => {
  const store = mem();
  assert.equal((await call(C, { method: 'POST', body: { text: 'x'.repeat(1001) }, acct: M, store })).code, 400);
  assert.equal((await call(C, { method: 'POST', body: { text: 'hello there' }, acct: M, store, sameOrigin: () => false })).code, 403);
  for (let i = 0; i < 5; i++) { const r = await call(C, { method: 'POST', body: { text: 'message ' + i }, acct: M, store, send: async () => { throw new Error('down'); } }); assert.equal(r.code, 200); assert.equal(r.body.mailed, false); }
  assert.equal((await call(C, { method: 'POST', body: { text: 'one more' }, acct: M, store })).code, 429);
  assert.equal((await call(C, { method: 'POST', body: { text: 'another member' }, acct: { u: 'luxus', name: 'Luxus' }, store, send: async () => {} })).code, 200);
  assert.equal(store.peek().length, 6);
  const bad = { get: async () => { throw new Error('read'); }, put: async () => { throw new Error('must not write'); } };
  assert.equal((await call(C, { method: 'POST', body: { text: 'hello there' }, acct: M, store: bad })).code, 500);
});

test('the charts announcement goes out once, needs the cron secret, and waits while nothing can be sent', async () => {
  const X = AN.LIST[0], now = Date.UTC(2026, 11, 2), users = { fred: { email: 'fred@example.com' }, off: { email: 'off@example.com', disabled: true }, noaddr: {} };
  const H = { authorization: 'Bearer ' + 'c'.repeat(24) }, store = mem(), sent = [], send = async (to, sub, text, html) => sent.push({ to, sub, text, html });
  assert.equal((await call(N, { url: '/api/notify?job=announce', store, users, send, now })).code, 401);
  assert.equal((await call(N, { url: '/api/notify?job=announce', headers: H, store, userList: async () => { throw new Error('x'); }, send, now })).body.sent[0].why, 'member list unreadable');
  assert.equal(store.peek().length, 0);                                                     // nothing marked: the next run tries again
  const r = await call(N, { url: '/api/notify?job=announce', headers: H, store, users, send, now });
  assert.deepEqual(r.body.sent, [{ id: X.id, ok: 2, failed: 0, recipients: 2 }]);
  assert.deepEqual(sent.map((x) => x.to).sort(), ['fred@example.com', 'owner@example.com']);
  assert.equal(store.peek()[0].id, X.id); assert.equal(store.peek()[0].link, '/pro');
  assert.deepEqual((await call(N, { url: '/api/notify?job=announce', headers: H, store, users, send, now })).body.sent, []);   // never twice
  assert.deepEqual((await call(N, { url: '/api/notify?job=announce', headers: H, store: mem(), users, send, now: X.until + 1 })).body.sent, []);   // never after its date
  assert.equal(sent.length, 2);
  const h = sent[0].html; assert.match(h, /https:\/\/aureumdesk\.co\.uk\/pro/); assert.match(h, /Message the desk/); assert.match(sent[0].text, /aureumdesk\.co\.uk\/pro/);
  assert.doesNotMatch(h + sent[0].text, /guarantee|better than/i);
});

test('wiring: the Worker routes /api/contact and runs the announcement in its cron chain; the Profile has the card', () => {
  const w = fs.readFileSync(new URL('../cloudflare/src/worker.mjs', import.meta.url), 'utf8'), p = fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');
  assert.match(w, /import contact from '..\/..\/api\/contact\.js'/); assert.match(w, /bridge, contact,/); assert.match(w, /'\/api\/notify\?job=announce'/);
  assert.match(p, /id="ms-pf-msg"/); assert.match(p, /id="ms-pf-tab-msg" data-pf-tab="msg"/); assert.match(p, /<script id="ms-msg-js">/);
  const js = p.slice(p.indexOf('<script id="ms-msg-js">'), p.indexOf('</script>', p.indexOf('<script id="ms-msg-js">')));
  assert.doesNotMatch(js, /localStorage|sessionStorage/);
  assert.match(fs.readFileSync(new URL('../api/contact.js', import.meta.url), 'utf8'), /await F\(fresh\(b\.url\)/);
});

test('24 Dec 2026: the Christmas email goes once to every active address, each on its own, in the approved words', async () => {
  const X = AN.LIST.find((x) => x.id === 'announce-christmas-2026'), now = Date.UTC(2026, 11, 24, 23), got = [], H = { authorization: 'Bearer ' + 'c'.repeat(24) }, store = mem();
  const users = { ann: { role: 'viewer', email: 'ann@example.com' }, bob: { role: 'viewer', email: 'bob@example.com', disabled: true }, cat: { role: 'viewer' } };
  const send = async (...a) => { got.push(a); };
  const run = (at, st = store) => call(N, { url: '/api/notify?job=announce', headers: H, store: st, users, send, now: at });
  assert.equal((await run(now)).body.sent[0].ok, got.length);
  assert.ok(got.some((g) => g[0] === 'ann@example.com') && !got.some((g) => g[0] === 'bob@example.com') && got.every((g) => typeof g[0] === 'string' && !g[0].includes(',')));
  assert.equal(got[0][1], 'Merry Christmas from Aureum Desk');
  for (const part of [got[0][2], got[0][3]]) for (const w of [X.lead, ...X.paras]) assert.ok(part.includes(w), w);
  assert.doesNotMatch(got[0][3], /undefined|<script|data:/);
  const n = got.length; assert.deepEqual((await run(now + 6e5)).body.sent, []); assert.equal(got.length, n);
  assert.deepEqual((await run(X.until + 1, mem())).body.sent, []);
});
