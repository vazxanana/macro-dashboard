// Phone notifications (24 Dec 2026): the encryption against RFC 8291's own example, the endpoint, and the one-minute timer.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
const require = createRequire(import.meta.url), W = require('../api/_webpush.js'), P = require('../api/push.js'), S = require('../api/_session.js');
const b = (s) => Buffer.from(s, 'base64url'), { subtle } = globalThis.crypto;
function d1() { const db = new DatabaseSync(':memory:'), st = (sql, a = []) => ({ bind: (...x) => st(sql, x), run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...a).changes) } }), first: async () => db.prepare(sql).get(...a) || null, all: async () => ({ results: db.prepare(sql).all(...a) }) });
  return { prepare: (s) => st(s), batch: async (L) => { for (const x of L) await x.run(); }, raw: db }; }

test('RFC 8291, appendix A: the same bytes', async () => {
  const pub = b('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8'), d = 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw';
  const jwk = { kty: 'EC', crv: 'P-256', x: pub.subarray(1, 33).toString('base64url'), y: pub.subarray(33).toString('base64url') }, alg = { name: 'ECDH', namedCurve: 'P-256' };
  const keys = { publicKey: await subtle.importKey('jwk', jwk, alg, true, []), privateKey: await subtle.importKey('jwk', { ...jwk, d }, alg, true, ['deriveBits']) };
  const out = await W.encrypt({ p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' }, 'When I grow up, I want to be a watermelon', { keys, salt: new Uint8Array(b('DGv6ra1nlYgDCS1FRnbzlw')) });
  assert.equal(Buffer.from(out).toString('base64url'), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
test('the signature is good, and only the browsers\' own push services are ever called', async () => {
  const k = await W.newKeys(), h = await W.vapid('https://web.push.apple.com/abc', k, 1e12), [, t, key] = /^vapid t=(.+), k=(.+)$/.exec(h), [x, y, z] = t.split('.');
  assert.equal(key, k.pub); assert.equal(JSON.parse(b(y)).aud, 'https://web.push.apple.com');
  assert.ok(await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, await subtle.importKey('raw', b(k.pub), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']), b(z), Buffer.from(x + '.' + y)));
  for (const e of ['http://fcm.googleapis.com/x', 'https://evil.example/x', 'https://fcm.googleapis.com.evil.example/', 'https://127.0.0.1/', 'https://fcm.googleapis.com:8443/x', 'https://notify.windows.com/']) assert.equal(W.goodSub({ ...SUB, endpoint: e }), null, e);
  assert.ok(W.goodSub(SUB)); assert.equal(W.goodSub({ endpoint: SUB.endpoint, keys: { p256dh: 'AA', auth: 'AA' } }), null);
});
const SUB = { endpoint: 'https://fcm.googleapis.com/fcm/send/one', keys: { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' } };
const env = { SESSION_SECRET: 'a-test-secret-of-enough-length' }, NOW = Date.parse('2026-12-23T13:20:00Z'), T = NOW / 1000;
const HASH = 'c'.repeat(64), USERS = { ann: { name: 'Ann', role: 'reviewer', hash: HASH }, bob: { name: 'Bob', role: 'reviewer', hash: HASH, perms: { macro: false } } };
const call = async (db, u, body, o = {}) => { const S0 = S.fromRequest; S.fromRequest = async () => (u ? { u, ...(USERS[u] || {}) } : null); const out = {}; const res = { setHeader() {}, status(c) { out.code = c; return this; }, json(j) { out.j = j; return this; } };
  try { await P.handle({ method: body ? 'POST' : 'GET', headers: { host: 'x.test', origin: o.origin ?? 'https://x.test' }, body }, res, { env, db, now: o.now ?? NOW, fetch: o.fetch }); } finally { S.fromRequest = S0; } return out; };
const io = (x = {}) => ({ bars: async () => [], notices: async () => [], week: async () => null, health: async () => null, users: async () => USERS, tell: async () => {}, ...x });
const go = (db, x, now = NOW) => { const got = []; return P.run(env, { db, io: io(x), now, send: async (s, m) => { got.push([s.endpoint.split('/').pop(), m.title]); return x && x.how || 'sent'; } }).then((r) => ({ r, got })); };

test('on, off, test: signed in, from this site, own devices only; the site key stays the same and sealed', async () => {
  const db = d1(); assert.equal((await call(db, null, { op: 'on', sub: SUB })).code, 401); assert.equal((await call(db, 'ann', { op: 'on', sub: SUB }, { origin: 'https://evil.example' })).code, 403);
  const k = (await call(db, 'ann')).j.key; assert.equal(b(k).length, 65); assert.equal((await call(db, 'bob')).j.key, k); assert.doesNotMatch(db.raw.prepare('SELECT v FROM push_state').get().v, /"d"/);
  assert.equal((await call(db, 'ann', { op: 'on', sub: { ...SUB, endpoint: 'https://evil.example/' } })).code, 400);
  assert.equal((await call(db, 'ann', { op: 'on', sub: SUB, prefs: { news: false, evil: 1 }, tz: 'Mars/One' })).j.prefs.tz, 'Europe/London');
  let hits = 0; const fetch = async (u, o) => { hits++; assert.equal(u, SUB.endpoint); assert.equal(o.headers['Content-Encoding'], 'aes128gcm'); return { status: 201 }; };
  assert.equal((await call(db, 'bob', { op: 'test', endpoint: SUB.endpoint }, { fetch })).code, 404); assert.equal((await call(db, 'ann', { op: 'test', endpoint: SUB.endpoint }, { fetch })).code, 200); assert.equal((await call(db, 'ann', { op: 'test', endpoint: SUB.endpoint }, { fetch })).code, 429); assert.equal(hits, 1);
  await call(db, 'bob', { op: 'off', endpoint: SUB.endpoint }); assert.equal(db.raw.prepare('SELECT count(*) n FROM push_subs').get().n, 1); await call(db, 'ann', { op: 'off', endpoint: SUB.endpoint }); assert.equal(db.raw.prepare('SELECT count(*) n FROM push_subs').get().n, 0);
  for (let i = 0; i < 9; i++) await call(db, 'ann', { op: 'on', sub: { ...SUB, endpoint: SUB.endpoint + i } }, { now: NOW + i }); assert.equal(db.raw.prepare('SELECT count(*) n FROM push_subs').get().n, 6);
});
test('a price alert is said once, to its owner, from every candle since the last look, and is not lost while prices cannot be read', async () => {
  const db = d1(); await call(db, 'ann', { op: 'on', sub: SUB }); await call(db, 'bob', { op: 'on', sub: { ...SUB, endpoint: SUB.endpoint + 'bob' } });
  const list = [{ k: 'XAU', d: 'a', p: 3650, id: 'q', c: T - 600 }, { k: 'nope', d: 'a', p: 1 }, { k: 'xau', d: 'z', p: 1 }, { k: 'eurusd', d: 'b', p: 0 }], sync = () => call(db, 'ann', { op: 'alerts', src: 'markets', dev: 'device0001', list });
  assert.equal((await sync()).j.n, 1);
  const c = (t, high, low, close) => ({ time: t, open: close, high, low, close });
  assert.deepEqual((await go(db, { bars: async () => null })).got, []); assert.deepEqual((await go(db, { bars: async () => [c(T - 60, 3649, 3640, 3641)] })).got, []);
  assert.deepEqual((await go(db, { bars: async () => [c(T - 9000, 3700, 3640, 3641), c(T, 3649, 3640, 3645)] })).got, [], 'a candle from before the alert does not count');
  const hit = { bars: async () => [c(T, 3651, 3640, 3645)] }; assert.deepEqual((await go(db, { ...hit, users: async () => { throw new Error('x'); } })).got, [], 'the member list is not readable');
  assert.deepEqual((await go(db, hit)).got, [['one', 'Gold reached 3,650']]); await sync(); assert.deepEqual((await go(db, hit)).got, [], 'the page sends it again: said once');
  assert.equal(P.reached({ d: 'x', p: 5, c: 60 }, [c(60, 6, 4, 5)]), true); assert.equal(P.reached({ d: 'b', p: 5, c: 60 }, [c(60, 9, 6, 7)]), false);
});
test('notices, news, quiet nights and closed accounts', async () => {
  const db = d1(); for (const [u, e] of [['owner', 'own'], ['ann', 'ann'], ['bob', 'bob']]) await call(db, u, { op: 'on', sub: { ...SUB, endpoint: 'https://fcm.googleapis.com/' + e }, tz: 'UTC' });
  const at = new Date(NOW - 60e3).toISOString(), notices = async () => [{ id: '1', at, title: 'V3 opened a trade', ownerOnly: true, link: '/live' }, { id: '2', at, title: 'Hello Bob', recipient: 'bob' }, { id: '3', at, title: 'Daily', perm: 'macro' }, { id: '4', at: '2026-12-20T00:00:00Z', title: 'Old' }];
  const { got } = await go(db, { notices }); assert.deepEqual(got.map((x) => x.join(': ')).sort(), ['ann: Daily', 'bob: Hello Bob', 'own: Daily', 'own: V3 opened a trade']); assert.deepEqual((await go(db, { notices })).got, []);
  const week = async () => ({ days: [{ releases: [{ t: T + 600, title: 'CPI m/m', country: 'USD', impact: 'high' }, { t: T + 600, title: 'x', country: 'CAD', impact: 'high' }, { t: T + 4000, title: 'late', country: 'USD', impact: 'high' }] }] });
  assert.deepEqual((await go(db, { week })).got.sort(), [['ann', 'US news in 10 minutes'], ['own', 'US news in 10 minutes']]);
  const night = Date.parse('2026-12-23T23:00:00Z'); assert.deepEqual((await go(db, { notices: async () => [{ id: '9', at: new Date(night).toISOString(), title: 'Late' }] }, night)).got, []); assert.equal(P.wants({ quiet: true, tz: 'UTC' }, 'prices', night), true);
  await go(db, { how: 'gone', notices: async () => [{ id: '7', at, title: 'x', recipient: 'bob' }] }); assert.equal(db.raw.prepare("SELECT count(*) n FROM push_subs WHERE u='bob'").get().n, 0);
  await go(db, { users: async () => ({ ann: { ...USERS.ann, disabled: true } }), notices: async () => [{ id: '8', at, title: 'x' }] }); assert.equal(db.raw.prepare("SELECT count(*) n FROM push_subs WHERE u='ann'").get().n, 0);
});
test('a stopped broker is told once, and once when it is back, even when no device is on', async () => {
  const db = d1(), told = [], tell = async (n) => told.push(n.title), now = NOW + 5 * 60e3, h = (status) => async () => ({ at: new Date(now).toISOString(), feeds: { files: { markets: { 'ctrader/mirror.json': { status, ageMin: 90, issues: [{ detail: 'not configured: CTRADER_CLIENT_ID' }] } } } } });
  for (const s of ['ok', 'bad', 'bad', 'ok', 'ok']) await go(db, { tell, health: h(s) }, now); assert.deepEqual(told, ['cTrader is not connected', 'cTrader is connected again']);
});
test('the device shows the message, and a tap opens a page of this site only', async () => {
  const on = {}, shown = [], opened = [], self = { addEventListener: (k, f) => { on[k] = f; }, location: { origin: 'https://x.test' }, registration: { showNotification: async (t, o) => shown.push([t, o]) }, clients: { openWindow: async (u) => opened.push(u) }, skipWaiting() {} };
  vm.runInNewContext(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), { self, URL, caches: {}, Response, Request, fetch() {}, console });
  const w = []; on.push({ data: { json: () => ({ title: 'Gold', body: 'b', url: '/pro?s=xau', tag: 't' }) }, waitUntil: (p) => w.push(p) }); on.push({ data: null, waitUntil: (p) => w.push(p) }); await Promise.all(w); assert.equal(shown[0][0], 'Gold'); assert.equal(shown[1][0], 'Aureum Desk');
  for (const url of ['/pro?s=xau', 'https://evil.example/', '//evil.example/']) on.notificationclick({ notification: { close() {}, data: { url } }, waitUntil() {} }); assert.deepEqual(opened, ['https://x.test/pro?s=xau', 'https://x.test/', 'https://x.test/']);
});

test('condition alerts: finished candles only, once or each time, on every device, and nothing is lost while something cannot be read', async () => {
  const db = d1(), rule = { k: 'xau', tf: '1h', all: [{ a: { t: 'px' }, op: 'up', b: { t: 'num', v: 100 } }] }, H = T - (T % 3600), at = (h, m = 1) => (H + h * 3600 + m * 60) * 1000;
  const bars = (closes, from) => closes.map((c, i) => ({ time: from + i * 3600, open: c, high: c, low: c, close: c }));
  assert.equal((await call(db, 'ann', { op: 'rule', rule: { ...rule, k: 'nope' } })).code, 400); assert.equal((await call(db, 'ann', { op: 'rule', rule: { ...rule, all: [] } })).code, 400);
  const id = (await call(db, 'ann', { op: 'rule', rule })).j.id, list = async () => { const S0 = S.fromRequest; S.fromRequest = async () => ({ u: 'ann' }); let j; try { await P.handle({ method: 'GET', headers: {}, query: { rules: '1' } }, { setHeader() {}, status() { return this; }, json(x) { j = x; } }, { env, db, now: NOW }); } finally { S.fromRequest = S0; } return j.rules; };
  assert.equal((await call(db, 'bob', { op: 'rule-off', id })).j.rules.length, 0); assert.equal((await list()).length, 1, 'another member cannot remove it');
  // the candle that crosses is still running: nothing; asked for the hourly candles
  let asked = []; const feed = (B) => async (k, n, tf) => { asked.push([k, tf]); return B; };
  await go(db, { bars: feed(bars([90, 90, 90, 110], H - 3 * 3600)) }, at(0, 30)); assert.deepEqual(asked, [], 'no candle closed since'); assert.equal((await list())[0].fired, 0);
  await go(db, { bars: async () => null }, at(1)); assert.equal((await list())[0].on, true, 'not read: asked again');
  // no phone: the page still learns of it, and a once-only alert stops
  await go(db, { bars: feed(bars([90, 90, 90, 110, 120], H - 3 * 3600)) }, at(1, 2)); let r = (await list())[0]; assert.deepEqual([r.on, r.fired, r.px], [false, H + 3600, 110]); assert.deepEqual(asked, [['xau', '1h']]);
  // with a phone, each time
  await call(db, 'ann', { op: 'on', sub: SUB }); const two = (await call(db, 'ann', { op: 'rule', rule: { ...rule, every: true } }, { now: at(1, 5) })).j.id, B = { bars: feed(bars([90, 110, 90, 110, 120], H - 3600)) };
  assert.deepEqual((await go(db, { ...B, users: async () => { throw new Error('x'); } }, at(3))).got, []); assert.deepEqual((await go(db, B, at(3))).got, [['one', 'Gold, 1h: your alert']]); assert.deepEqual((await go(db, B, at(3, 2))).got, []);
  r = (await list()).find((x) => x.id === two); assert.deepEqual([r.on, r.fired], [true, H + 3 * 3600]);
  assert.deepEqual((await go(db, { bars: feed(bars([90, 110, 90, 110, 120, 90, 130], H - 3600)) }, at(6))).got.length, 1, 'again');
  for (let i = 0; i < 25; i++) await call(db, 'bob', { op: 'rule', rule: { ...rule, all: [{ a: { t: 'px' }, op: 'up', b: { t: 'num', v: i + 1 } }] } }); assert.equal(db.raw.prepare("SELECT count(*) n FROM push_rules WHERE u='bob'").get().n, 20);
});

test('an alert ends on its day, comes back without the date, and the history keeps what came true', async () => {
  const db = d1(), H = T - (T % 3600), at = (h, m = 1) => (H + h * 3600 + m * 60) * 1000, rule = { k: 'xau', tf: '1h', every: true, all: [{ a: { t: 'px' }, op: 'up', b: { t: 'num', v: 100 } }] };
  const bars = (closes, from) => closes.map((c, i) => ({ time: from + i * 3600, open: c, high: c, low: c, close: c })), get = async (q, u = 'ann') => { const S0 = S.fromRequest; S.fromRequest = async () => ({ u }); let j; try { await P.handle({ method: 'GET', headers: {}, query: { [q]: '1' } }, { setHeader() {}, status() { return this; }, json(x) { j = x; } }, { env, db, now: NOW }); } finally { S.fromRequest = S0; } return j[q]; };
  assert.equal((await call(db, 'ann', { op: 'rule', rule: { ...rule, end: H - 60 } }, { now: at(0) })).code, 400, 'a day gone by');
  const end = H + 2 * 3600, id = (await call(db, 'ann', { op: 'rule', rule: { ...rule, end } }, { now: at(0) })).j.id; let r = (await get('rules'))[0]; assert.deepEqual([r.on, r.end], [true, end]);
  // it crosses in the first hour (said) and again in the third (after the end: not said), and then it is off
  await go(db, { bars: async () => bars([90, 110], H - 3600) }, at(1)); assert.deepEqual((await get('log')).map((x) => [x.k, x.p, x.at]), [['xau', 110, H + 3600]]); assert.equal((await get('rules'))[0].on, true);
  await go(db, { bars: async () => bars([90, 110, 90, 110], H - 3600) }, at(3)); r = (await get('rules'))[0]; assert.deepEqual([r.on, r.fired], [false, H + 3600]); assert.equal((await get('log')).length, 1);
  r = (await call(db, 'ann', { op: 'rule-on', id, on: true }, { now: at(4) })).j.rules[0]; assert.deepEqual([r.on, r.end], [true, undefined], 'on again: the old date is gone');
  assert.deepEqual(await get('log', 'bob'), [], 'nobody else reads it'); assert.deepEqual((await call(db, 'bob', { op: 'log-clear' })).j.log, []); assert.equal((await get('log')).length, 1); await call(db, 'ann', { op: 'log-clear' }); assert.equal((await get('log')).length, 0);
});
