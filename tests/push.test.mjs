// Phone notifications (api/_push.js, api/push.js, 24 Dec 2026). Offline: node:sqlite stands in for the site's database; nothing is sent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { webcrypto, createECDH, randomBytes } from 'node:crypto';
const require = createRequire(import.meta.url), P = require('../api/_push.js'), { handle } = require('../api/push.js'), S = require('../api/_session.js'), PW = require('../api/_password.js');
const d1 = () => { const q = new DatabaseSync(':memory:'); return { q, prepare(sql) { const s = q.prepare(sql), w = (x) => ({ run: () => ({ meta: { changes: Number(s.run(...x).changes) } }), all: () => ({ results: s.all(...x) }) }); return { ...w([]), bind: (...x) => w(x) }; } }; };
const env = { SESSION_SECRET: 'x'.repeat(48) }, NOW = Date.UTC(2026, 11, 24, 12, 0, 0), EP = 'https://fcm.googleapis.com/fcm/send/';
const u8 = (s) => new Uint8Array(Buffer.from(s, 'base64url'));

test('the message is encrypted as RFC 8291 says (its own example)', async () => {
  const pub = u8('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8'), xy = { x: Buffer.from(pub.slice(1, 33)).toString('base64url'), y: Buffer.from(pub.slice(33)).toString('base64url') };
  const EC = { name: 'ECDH', namedCurve: 'P-256' }, jwk = { kty: 'EC', crv: 'P-256', ...xy };
  const pair = { publicKey: await webcrypto.subtle.importKey('jwk', jwk, EC, true, []), privateKey: await webcrypto.subtle.importKey('jwk', { ...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, EC, true, ['deriveBits']) };
  const out = await P.encrypt('When I grow up, I want to be a watermelon', { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' }, { pair, salt: u8('DGv6ra1nlYgDCS1FRnbzlw') });
  assert.equal(Buffer.from(out).toString('base64url'), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
test('the signature checks out with the public key, and the key is kept sealed', async () => {
  const db = d1(); await P.prepare(db); const v = await P.vapidOf(db, env), again = await P.vapidOf(db, env); assert.equal(v.pub, again.pub);
  assert.ok(!db.q.prepare('SELECT v FROM push_meta').get().v.includes(v.jwk.d));
  const h = await P.bearer(EP + 'a', v, NOW), [, t, k] = /^vapid t=(\S+), k=(\S+)$/.exec(h), [a, b, c] = t.split('.'); assert.equal(k, v.pub); assert.equal(JSON.parse(Buffer.from(b, 'base64url')).aud, 'https://fcm.googleapis.com');
  const key = await webcrypto.subtle.importKey('raw', u8(v.pub), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.ok(await webcrypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, u8(c), new TextEncoder().encode(a + '.' + b)));
});
test('only the browsers\' own push services', () => {
  for (const e of [EP + 'x', 'https://web.push.apple.com/x', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://db5p.notify.windows.com/w/?token=x']) assert.ok(P.goodEndpoint(e), e);
  for (const e of ['http://fcm.googleapis.com/x', 'https://evil.test/x', 'https://fcm.googleapis.com.evil.test/x', 'https://fcm.googleapis.com:8443/x', 'https://a@fcm.googleapis.com/x', 'https://127.0.0.1/', '', null]) assert.ok(!P.goodEndpoint(e), String(e));
});

const pw = PW.make('a made-up password 1'), users = (o = {}) => ({ users: { amy: { name: 'Amy', role: 'member', hash: pw, perms: { obsidian: true } }, ben: { name: 'Ben', role: 'member', hash: pw, perms: {} }, ...o } });
const mk = () => { const e = createECDH('prime256v1'); e.generateKeys(); return { p256dh: e.getPublicKey().toString('base64url'), auth: randomBytes(16).toString('base64url') }; };
function site(list = users()) {
  const db = d1(), sent = [], deps = { builtIns: {}, blobUsers: async () => list }, x = { db, env, deps, now: NOW, perMin: 1000, sameOrigin: () => true, fetch: async (u, o) => { sent.push({ u, o }); return { status: x.code || 201 }; } };
  const call = async (u, method, body) => { const res = { h: {}, setHeader(k, v) { this.h[k] = v; }, status(c) { this.c = c; return this; }, json(j) { this.j = j; return this; } }, tok = u && S.issue(env, u, pw, NOW);
    await handle({ method, body, query: {}, headers: u ? { cookie: `${S.COOKIE}=${encodeURIComponent(tok)}` } : {} }, res, x); return res; };
  return { x, db, sent, call, list };
}
const sub = (n) => ({ endpoint: EP + n, keys: mk() });

test('switching on needs a session; trades only for who may see Obsidian; anyone else\'s device stays theirs', async () => {
  const s = site(); assert.equal((await s.call(null, 'GET')).c, 401); const g = await s.call('ben', 'GET'); assert.equal(g.c, 200); assert.deepEqual(g.j.can, { trades: false }); assert.equal(g.h['Cache-Control'], 'private, no-store');
  const r = await s.call('ben', 'POST', { subscribe: sub('b'), types: { trades: true, news: 'all' }, hello: true }); assert.deepEqual(r.j.types, { alerts: true, trades: false, news: 'all' }); assert.equal(r.j.hello, true); assert.equal(s.sent.length, 1); assert.equal(s.sent[0].o.redirect, 'manual');
  assert.equal((await s.call('ben', 'POST', { subscribe: { endpoint: 'https://evil.test/', keys: mk() } })).c, 400);
  for (let i = 0; i < 10; i++) await s.call('ben', 'POST', { subscribe: sub('n' + i) }); assert.equal((await s.call('ben', 'GET')).j.devices, P.DEVICES);
  await s.call(null, 'POST', { unsubscribe: EP + 'n9' }); assert.equal((await s.call('ben', 'GET')).j.devices, P.DEVICES - 1);
});
const files = { 'obsidian/desk.json': { records: [{ id: 'xau:secret-rule', label: 'Secret rule', src: 'live', market: 'nas100', side: 1, t: NOW / 1000 + 60, entry: 20000, stop: 19900, target: 20200, status: 'open', R: null, endT: null }] },
  'macro/cache.json': { cal: [{ title: 'CPI m/m', country: 'USD', at: NOW / 1000 + 900, impact: 'High', forecast: '0.3%', previous: '0.2%' }, { title: 'BOJ Speech', country: 'JPY', at: NOW / 1000 + 900, impact: 'High' }, { title: 'Later', country: 'USD', at: NOW / 1000 + 9000, impact: 'High' }] } };
const readFile = async (p) => ({ ok: true, buf: Buffer.from(JSON.stringify(files[p])) });
test('a minute\'s round: an alert once to its owner, a trade without its rule, the release ahead; then silence', async () => {
  const s = site(), told = []; await s.call('amy', 'POST', { subscribe: sub('amy') }); await s.call('ben', 'POST', { subscribe: sub('ben'), types: { news: 'off' } });
  const al = { id: 'xau1', k: 'xau', d: 'a', p: 4300, c: NOW / 1000 - 120, name: 'Gold' }; await s.call('ben', 'POST', { alerts: [al, { ...al, id: 'usd', k: 'usd' }], dev: 'd1' });
  const bars = [{ time: NOW / 1000 - 180, high: 4400, low: 4290, close: 4295 }, { time: NOW / 1000 - 60, high: 4301, low: 4290, close: 4298 }], d = { ...s.x, now: NOW + 120e3, every: true, candles: async (k) => { told.push(k); return bars; }, readFile };
  s.sent.length = 0; const r = await P.tick(s.db, env, d); assert.deepEqual(r, { alerts: 1, trades: 1, news: 1, failed: 0 }); assert.deepEqual(told, ['xau']); assert.equal(s.sent.filter((x) => x.u.endsWith('ben')).length, 1); assert.equal(s.sent.filter((x) => x.u.endsWith('amy')).length, 2);
  assert.equal(await P.tick(s.db, env, d) && s.sent.length, s.sent.length); assert.equal(s.sent.length, 3);
  await s.call('ben', 'POST', { alerts: [al], dev: 'd1' }); assert.equal(s.db.q.prepare('SELECT count(*) n FROM push_alerts').get().n, 0, 'a fired alert does not come back');
  const n = P.tradeNotes(files['obsidian/desk.json'], NOW + 120e3)[0]; assert.doesNotMatch(JSON.stringify(n), /secret/i); assert.match(n.title, /paper trade: Buy Nasdaq 100/);
});
test('an alert not reached waits; a permission taken back, a new password or a dead device ends it', async () => {
  const s = site(); await s.call('amy', 'POST', { subscribe: sub('amy') }); await s.call('ben', 'POST', { subscribe: sub('ben'), types: { news: 'all' } }); s.sent.length = 0;
  await s.call('ben', 'POST', { alerts: [{ id: 'q', k: 'xau', d: 'b', p: 100, c: NOW / 1000, name: 'Gold' }], dev: 'd1' });
  const d = { ...s.x, now: NOW + 120e3, every: true, candles: async () => [{ time: NOW / 1000 + 60, high: 4301, low: 4290, close: 4298 }], readFile };
  s.list.users.amy.perms.obsidian = false; s.list.users.ben.hash = PW.make('another made-up one 2');
  const r = await P.tick(s.db, env, d); assert.equal(r.trades, 0); assert.equal(r.news, 1); assert.equal(s.db.q.prepare("SELECT count(*) n FROM push_subs WHERE account = 'ben'").get().n, 0); assert.equal(s.db.q.prepare('SELECT checked c FROM push_alerts').get().c, NOW / 1000 + 60);
  s.x.code = 410; const e = await P.tick(s.db, env, { ...d, now: NOW + 8200e3 }); assert.equal(e.failed, 1); assert.equal(await P.tick(s.db, env, d), null, 'nobody left: nothing is read');
});
