// node --test tests/studio.test.mjs: Studio (23 Dec 2026): who may host, what a room passes and to whom, its limits, and the library's helpers.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { createRequire } from 'node:module';
import { StudioRoom, cleanSig, MAX } from '../cloudflare/src/studio-room.mjs'; import { headersFor } from '../cloudflare/src/routes.mjs';
const req = createRequire(import.meta.url), B = req('../api/_battle.js'), door = req('../api/studio.js'), P = req('../assets/studio.js'), ENV = { SESSION_SECRET: 'probe-secret-0123456789abcdef' };
const rig = () => { let t = 1e6; const out = [], shut = [], r = new StudioRoom({ send: (id, m) => out.push([id, m]), close: (id, c) => shut.push([id, c]), now: () => t }); return { r, out, shut, tick: (n) => { t += n; }, to: (id, k) => out.filter((x) => x[0] === id && x[1].t === k).map((x) => x[1]), say: (id, m) => r.message(id, JSON.stringify(m)) }; };
const O = { u: 'owner', n: 'Owner', h: true }, M = (n) => ({ u: 'm' + n, n: 'M' + n, h: false }), SIG = { candidate: 'candidate:1 1 udp 1 1.2.3.4 5 typ host', sdpMid: '0', sdpMLineIndex: 0 };

test('connection messages pass between the host and one guest, never guest to guest', () => {
  const x = rig(); x.r.join(1, M(1)); assert.equal(x.to(1, 'hello')[0].live, false); x.r.join(2, O); assert.deepEqual(x.to(2, 'on')[0].guests.map((g) => g.id), [1], 'a guest who waited is met'); x.r.join(3, M(3)); assert.equal(x.to(2, 'guest')[0].n, 'M3');
  x.say(2, { t: 'sig', to: 1, s: SIG }); assert.equal(x.to(1, 'sig').length, 1); assert.equal(x.to(3, 'sig').length, 0); x.say(3, { t: 'sig', to: 1, s: SIG }); assert.equal(x.to(1, 'sig').length, 1, 'a guest cannot reach a guest'); assert.equal(x.to(2, 'sig')[0].from, 3);
});
test('only the host records, names, removes; the guests are told of a recording, late ones too', () => {
  const x = rig(); x.r.join(1, M(1)); x.r.join(2, O); x.say(1, { t: 'rec', on: true }); assert.equal(x.r.rec, false); x.say(2, { t: 'rec', on: true }); assert.equal(x.to(1, 'rec').at(-1).on, true); x.r.join(3, M(3)); assert.equal(x.to(3, 'hello')[0].rec, true);
  x.say(1, { t: 'out', id: 3 }); assert.deepEqual(x.shut, []); x.say(2, { t: 'title', v: '<b>Gold' }); assert.equal(x.to(1, 'title')[0].v, 'bGold'); x.say(1, { t: 'me', hand: true, mic: false }); assert.equal(x.to(2, 'state')[0].hand, true); x.say(2, { t: 'low', id: 1 }); assert.equal(x.to(1, 'low').length, 1); x.say(2, { t: 'out', id: 1 }); assert.deepEqual(x.shut, [[1, 4003]]); assert.equal(x.to(2, 'gone')[0].id, 1);
  x.say(2, { t: 'bye' }); assert.equal(x.to(3, 'over').at(-1).end, true); x.r.leave(2); assert.equal(x.r.host, null); assert.equal(x.to(3, 'over').at(-1).end, undefined);
});
test('a removed guest stays out until the session ends; chat reaches all, late ones too, in bounds', () => {
  const x = rig(); x.r.join(1, M(1)); x.r.join(2, O); x.r.join(3, M(3)); x.say(2, { t: 'out', id: 1 }); assert.equal(x.r.join(4, M(1)), false); assert.deepEqual(x.shut.at(-1), [4, 4003]); assert.equal(x.r.guests.length, 1);
  x.say(3, { t: 'say', v: ' gold > 4000? ' }); assert.deepEqual(x.to(2, 'say')[0], { t: 'say', n: 'M3', v: 'gold > 4000?', h: false }); x.say(3, { t: 'say', v: 'again' }); assert.equal(x.to(2, 'say').length, 1, 'too fast'); x.tick(500); x.say(2, { t: 'say', v: 'z'.repeat(900) }); assert.equal(x.to(3, 'say').at(-1).v.length, 500); assert.equal(x.to(3, 'say').at(-1).h, true);
  x.r.join(5, M(5)); assert.equal(x.to(5, 'said')[0].list.length, 2); x.say(2, { t: 'bye' }); assert.equal(x.r.said.length, 0); assert.equal(x.r.join(6, M(1)), true);
});
test('limits: seats, the same member twice, a flood, bad messages', () => {
  const x = rig(); x.r.join(99, O); for (let i = 0; i < MAX; i++) assert.equal(x.r.join(i, M(i)), true); assert.equal(x.r.join(50, M(50)), false); assert.deepEqual(x.shut, [[50, 4001]]); assert.equal(x.r.join(51, M(0)), true, 'a reload takes its own seat back'); assert.deepEqual(x.shut[1], [0, 4000]); assert.equal(x.r.guests.length, MAX);
  for (let i = 0; i < 500; i++) x.say(1, { t: 'sig', s: SIG }); assert.equal(x.to(99, 'sig').length, 60); x.tick(1000); x.r.message(1, '{bad'); x.r.message(1, 'x'.repeat(60000)); x.say(1, { t: 'sig', s: { type: 'rollback' } }); assert.equal(x.to(99, 'sig').length, 60);
  assert.equal(cleanSig({ type: 'offer', sdp: 5 }), null); assert.deepEqual(cleanSig({ ...SIG, more: 1 }), SIG);
});
test('the door: signed in, same origin; the owner alone hosts; a member needs a code; tickets do not cross', async () => {
  const call = async (o) => { const r = { setHeader() {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } }; await door.handle({ method: o.method || 'POST', body: o.body }, r, { env: ENV, rooms: o.rooms !== false, sameOrigin: () => o.same !== false, who: async () => o.who || null }); return r; }, own = { u: 'owner', name: 'V' }, ann = { u: 'ann', name: 'Ann', role: 'viewer', host: true };
  assert.equal((await call({})).code, 401); assert.equal((await call({ method: 'GET' })).code, 405); assert.equal((await call({ who: own, same: false })).code, 403); assert.equal((await call({ who: { u: 'p', role: 'public' } })).code, 403); assert.equal((await call({ who: own, rooms: false })).code, 503); assert.equal((await call({ who: ann })).code, 400); assert.equal((await call({ who: ann, body: { code: 'nope' } })).code, 400);
  const o = (await call({ who: own })).body, m = (await call({ who: ann, body: { code: o.code } })).body; assert.equal(o.host, true); assert.match(o.code, /^[A-Z2-9]{6}$/); assert.equal(m.host, false); assert.equal(m.code, o.code);
  assert.deepEqual(B.readTicket(ENV, o.ticket), { u: 'owner', n: 'V', kind: 'studio', h: true, room: o.code }); assert.equal(B.readTicket(ENV, m.ticket).h, false); assert.equal(B.readTicket(ENV, m.ticket.replace(/^./, 'x')), null); assert.equal(B.readTicket(ENV, B.ticket(ENV, { u: 'a', room: 'ABC234' })).kind, undefined);
  const w = fs.readFileSync('cloudflare/src/worker.mjs', 'utf8'); assert.match(w, /who\.kind !== 'studio'\) return new Response\('ticket expired/); assert.match(w, /!who\.room \|\| who\.kind\) return new Response\('bad request'/);
});
test('the library: categories, search, names, times', () => {
  assert.equal(P.catOf(' study NOTES '), 'Study notes'); assert.equal(P.catOf('Prop firm'), 'Prop firm'); assert.equal(P.catOf(''), 'Lectures'); assert.equal(P.clock(3725e3), '1:02:05'); assert.equal(P.clock(65e3), '1:05'); assert.equal(P.size(2.34e9), '2.3 GB');
  const L = [{ id: 1, title: 'Gold', cat: 'Lectures', at: 1, note: 'Patience', marks: [{ s: 1, t: 'Entry' }] }, { id: 2, title: 'Nasdaq', cat: 'Backtesting', at: 2 }]; assert.deepEqual(P.pick(L, '', '').map((r) => r.id), [2, 1]); assert.deepEqual(P.pick(L, 'Lectures', '').map((r) => r.id), [1]); assert.deepEqual(P.pick(L, '', 'entry').map((r) => r.id), [1]); assert.deepEqual(P.pick(L, '', 'patience').map((r) => r.id), [1]);
  assert.equal(P.fileName({ title: 'Gold / London: 1', at: 0, type: 'video/webm;codecs=vp9' }), 'Gold-London-1-1970-01-01.webm'); assert.equal(P.session('v=0\r\no=- 123 2 IN IP4 127.0.0.1\r\n'), '123'); assert.equal(P.rate(1), 8e6); assert.equal(P.rate(6), 4e6);
});
test('the page: no inline handlers, its route, its permissions, and only there', () => {
  assert.doesNotMatch(fs.readFileSync('studio.html', 'utf8'), / on\w+="/); const V = JSON.parse(fs.readFileSync('vercel.json', 'utf8')), pol = (p) => headersFor(V.headers, new URL('https://x.test' + p))['Permissions-Policy']; assert.ok(V.rewrites.some((r) => r.source === '/studio'));
  assert.match(pol('/studio'), /microphone=\(self\), display-capture=\(self\)/); assert.doesNotMatch(pol('/toolbox'), /microphone=\(self\)/);
});
