// node --test tests/studio.test.mjs: Studio (23 Dec 2026): who may host, what a room passes and to whom, its limits, and the library's helpers.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { createRequire } from 'node:module';
import { StudioRoom, cleanSig, MAX } from '../cloudflare/src/studio-room.mjs'; import { headersFor } from '../cloudflare/src/routes.mjs'; import { scriptPolicy } from '../cloudflare/build-page-scripts.mjs'; import { pagePolicy } from '../cloudflare/src/page-policy.mjs';
const req = createRequire(import.meta.url), B = req('../api/_battle.js'), door = req('../api/studio.js'), P = req('../assets/studio.js'), ENV = { SESSION_SECRET: 'probe-secret-0123456789abcdef' };
const rig = (door = false) => { let t = 1e6; const out = [], shut = [], kept = [], r = new StudioRoom({ send: (id, m) => out.push([id, m]), close: (id, c) => shut.push([id, c]), now: () => t, keep: (l) => kept.push(l) }); r.door = door; return { r, out, kept, shut, tick: (n) => { t += n; }, to: (id, k) => out.filter((x) => x[0] === id && x[1].t === k).map((x) => x[1]), say: (id, m) => r.message(id, JSON.stringify(m)) }; };
const O = { u: 'owner', n: 'Owner', h: true }, M = (n) => ({ u: 'm' + n, n: 'M' + n, h: false }), SIG = { candidate: 'candidate:1 1 udp 1 1.2.3.4 5 typ host', sdpMid: '0', sdpMLineIndex: 0 };

test('connection messages pass between the host and one guest, never guest to guest', () => {
  const x = rig(); x.r.join(1, M(1)); assert.equal(x.to(1, 'hello')[0].live, false); x.r.join(2, O); assert.deepEqual(x.to(2, 'on')[0].guests.map((g) => g.id), [1], 'a guest who waited is met'); x.r.join(3, M(3)); assert.equal(x.to(2, 'guest')[0].n, 'M3');
  x.say(2, { t: 'sig', to: 1, s: SIG }); assert.equal(x.to(1, 'sig').length, 1); assert.equal(x.to(3, 'sig').length, 0); x.say(3, { t: 'sig', to: 1, s: SIG }); assert.equal(x.to(1, 'sig').length, 1, 'a guest cannot reach a guest'); assert.equal(x.to(2, 'sig')[0].from, 3);
});
test('only the host records, names, removes; the guests are told of a recording, late ones too', () => {
  const x = rig(); x.r.join(1, M(1)); x.r.join(2, O); x.say(1, { t: 'rec', on: true }); assert.equal(x.r.rec, false); x.say(2, { t: 'rec', on: true }); assert.equal(x.to(1, 'rec').at(-1).on, true); x.r.join(3, M(3)); assert.equal(x.to(3, 'hello')[0].rec, true);
  x.say(1, { t: 'out', id: 3 }); assert.deepEqual(x.shut, []); x.say(2, { t: 'title', v: 'Gold > 4,000\n<b>' }); assert.equal(x.to(1, 'title')[0].v, 'Gold > 4,000 <b>', 'as typed: the page writes it as text'); x.say(1, { t: 'me', hand: true, mic: false }); assert.equal(x.to(2, 'state')[0].hand, true); x.say(2, { t: 'low', id: 1 }); assert.equal(x.to(1, 'low').length, 1); x.say(2, { t: 'out', id: 1 }); assert.deepEqual(x.shut, [[1, 4003]]); assert.equal(x.to(2, 'gone')[0].id, 1);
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
test('one member in bounds: large messages cost more, a new connection buys no new budget, too many connections are refused', () => {
  const x = rig(), big = { t: 'sig', s: { type: 'answer', sdp: 'v'.repeat(39000) } }, small = { t: 'sig', s: { type: 'answer', sdp: 'v'.repeat(4000) } }; x.r.join(99, O); x.r.join(1, M(1)); for (let i = 0; i < 60; i++) x.say(1, big); assert.equal(x.to(99, 'sig').length, 1, '40 KB sixty times a second would fill the host\'s line');
  x.r.join(2, M(1)); x.say(2, big); assert.equal(x.to(99, 'sig').length, 1, 'the same second, a new connection'); x.tick(1000); for (let i = 0; i < 5; i++) x.say(2, small); assert.equal(x.to(99, 'sig').length, 6, 'ordinary answers pass'); x.r.join(3, M(2)); x.say(3, small); assert.equal(x.to(99, 'sig').length, 7, 'each member has their own');
  x.say(2, { t: 'say', v: 'one' }); x.r.join(4, M(1)); x.say(4, { t: 'say', v: 'two' }); assert.equal(x.to(99, 'say').length, 1);
  for (let i = 10; i < 90; i++) x.r.join(i, M(3)); assert.equal(x.to(99, 'guest').filter((g) => g.n === 'M3').length, 20, 'one ticket opens many sockets for two minutes'); assert.deepEqual(x.shut.at(-1), [89, 4008]); assert.equal(x.r.guests.length, 3, 'the connection that was up stays'); x.tick(60000); assert.equal(x.r.join(90, M(3)), true);
});
test('text of the wrong type is dropped, not an error', () => {
  const x = rig(), odd = { toString: 1, valueOf: 1 }; x.r.join(1, M(1)); x.r.join(2, O);
  for (const id of [1, 2]) for (const m of [{ t: 'say', v: odd }, { t: 'title', v: odd }, { t: 'sig', to: 1, s: { candidate: 'c', sdpMid: odd } }, { t: 'sig', to: odd, s: SIG }, { t: 'out', id: odd }, { t: odd }, [], 5]) assert.doesNotThrow(() => x.say(id, m)); assert.equal(x.to(2, 'say').length, 0); assert.deepEqual(x.shut, []);
});
test('a question to the class: one answer a member, counts to the host at once, to the guests when it closes', () => {
  const x = rig(); x.r.join(1, M(1)); x.r.join(9, O); x.say(1, { t: 'ask', q: 'Mine?', a: ['a', 'b'] }); assert.equal(x.r.poll, null, 'only the host asks'); x.say(9, { t: 'ask', q: 'One?', a: ['a'] }); x.say(9, { t: 'ask', q: 'Odd?', a: 5 }); assert.equal(x.r.poll, null);
  x.say(9, { t: 'ask', q: 'What next?', a: ['Buy', 'Sell', 'Wait'] }); assert.deepEqual(x.to(1, 'poll')[0], { t: 'poll', q: 'What next?', a: ['Buy', 'Sell', 'Wait'], done: false, mine: null, n: null });
  for (const i of [0, 7, -1, '1', 1.5, null]) x.say(1, { t: 'vote', i }); x.say(1, { t: 'vote', i: 2 }); assert.deepEqual(x.to(9, 'poll').at(-1).n, [0, 0, 1], 'changed, not counted twice'); assert.equal(x.to(1, 'poll').at(-1).n, null); assert.equal(x.to(1, 'poll').at(-1).mine, 2);
  x.r.join(3, M(3)); assert.equal(x.to(3, 'poll')[0].q, 'What next?', 'late guests get it'); x.r.leave(1); x.r.join(4, M(1)); assert.equal(x.to(4, 'poll')[0].mine, 2, 'a reload keeps the answer');
  x.say(9, { t: 'asked' }); assert.deepEqual(x.to(3, 'poll').at(-1).n, [0, 0, 1]); x.say(3, { t: 'vote', i: 0 }); assert.deepEqual(x.r.tally(), [0, 0, 1], 'closed'); x.say(9, { t: 'bye' }); assert.equal(x.r.poll, null);
});
test('the end clears the name of the session too', () => { const x = rig(); x.r.join(2, O); x.say(2, { t: 'title', v: 'Private class' }); x.say(2, { t: 'bye' }); x.r.leave(2); x.r.door = false; x.r.join(3, M(3)); assert.equal(x.to(3, 'hello')[0].title, ''); });
test('a restart of the room (a deploy): the removed stay out until the end, and an id is never used twice', async () => {
  const src = fs.readFileSync('cloudflare/src/worker.mjs', 'utf8'), all = [], cls = src.slice(src.indexOf('export class BattleRoom'), src.indexOf('async function battleWs')).replace('export ', 'return ');
  class Pair { constructor() { const on = {}, got = []; this[0] = { got, say: (m) => on.message({ data: JSON.stringify(m) }) }; this[1] = { accept() {}, addEventListener: (k, f) => { on[k] = f; }, send: (m) => got.push(JSON.parse(m)), close: (c) => { this[0].code = c; } }; all.push(this[0]); } }
  const Room = new Function('DurableObject', 'Room', 'Inbox', 'LiveRoom', 'StudioRoom', 'WebSocketPair', 'Response', cls)(class { constructor(ctx) { this.ctx = ctx; } }, class {}, class {}, class {}, StudioRoom, Pair, class {});
  const disk = new Map(); let bell = null; const storage = { get: async (k) => disk.get(k), put: async (k, v) => { disk.set(k, structuredClone(v)); }, deleteAll: async () => { disk.clear(); }, setAlarm: async (t) => { bell = t; }, deleteAlarm: async () => { bell = null; } };
  const open = async (room, who) => { await room.fetch({ url: 'https://battle.internal/studio', headers: new Headers({ 'x-battle-who': JSON.stringify({ kind: 'studio', room: 'ABC234', ...who }) }) }); return all.at(-1); };
  const a = new Room({ storage }, {}), h = await open(a, O); h.say({ t: 'door', on: false }); await open(a, M(1)); await open(a, M(2)); const ids = h.got.filter((m) => m.t === 'guest').map((m) => m.id); assert.equal(disk.size, 0); h.say({ t: 'out', id: ids[0] }); await 0; assert.equal(disk.size, 1); assert.ok(bell > Date.now(), 'cleared by itself if the host never comes back');
  await new Promise((ok) => setTimeout(ok, 20)); const b = new Room({ storage }, {}), h2 = await open(b, O), back = (h2.say({ t: 'door', on: false }), await open(b, M(1))); assert.equal(back.code, 4003); await open(b, M(2)); const later = h2.got.filter((m) => m.t === 'guest').map((m) => m.id); assert.equal(later.length, 1); assert.ok(!ids.includes(later[0]), 'the host\'s page still holds the old ids: the same number for another guest would let Remove hit the wrong one');
  h2.say({ t: 'bye' }); await 0; assert.equal(disk.size, 0); assert.equal((await open(new Room({ storage }, {}), M(1))).code, undefined); disk.set('out', ['m1']); await b.alarm(); assert.equal(disk.size, 0);
});
test('the door: signed in, same origin; the owner alone hosts; a member needs a code; tickets do not cross', async () => {
  const call = async (o) => { const r = { setHeader() {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } }; await door.handle({ method: o.method || 'POST', body: o.body }, r, { env: ENV, rooms: o.rooms !== false, sameOrigin: () => o.same !== false, who: async () => o.who || null }); return r; }, own = { u: 'owner', name: 'V' }, ann = { u: 'ann', name: 'Ann', role: 'viewer', host: true };
  assert.equal((await call({})).code, 400, 'no code'); assert.equal((await call({ method: 'GET' })).code, 405); assert.equal((await call({ who: own, same: false })).code, 403); assert.equal((await call({ who: { u: 'p', role: 'public' }, body: { code: 'ABC234' } })).code, 200, 'anyone with the link'); assert.equal((await call({ who: own, rooms: false })).code, 503); assert.equal((await call({ who: ann })).code, 400); assert.equal((await call({ who: ann, body: { code: 'nope' } })).code, 400);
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
  assert.match(scriptPolicy('studio.html', fs.readFileSync('studio.html', 'utf8')), /'wasm-unsafe-eval'/); assert.doesNotMatch(scriptPolicy('studio.html', fs.readFileSync('studio.html', 'utf8')), /jsdelivr/); assert.match(pagePolicy("script-src 'self'; frame-src 'self'", { '/studio.html': "script-src 'self' 'wasm-unsafe-eval'" }, '/studio.html', 200), /frame-src 'self'$/, 'the noise removal does not open the Python frame');
  assert.match(pol('/studio'), /camera=\(self\), microphone=\(self\), display-capture=\(self\)/); assert.match(pol('/pro'), /camera=\(\)/); assert.match(pol('/toolbox'), /camera=\(\)/); assert.doesNotMatch(pol('/toolbox'), /microphone=\(self\)/);
});
test('a recording gets its length and an index, however its parts are cut; anything else is left as it is', async () => {
  const F = req('../assets/studio-file.js'), el = (id, ...b) => { const c = Buffer.concat(b.map((x) => Buffer.from(x))); return Buffer.concat([Buffer.from(id, 'hex'), Buffer.from([0x40 | (c.length >> 8), c.length & 255]), c]); }, open = (id) => Buffer.from(id + '01ffffffffffffff', 'hex');
  const pic = (t, key) => el('a0', el('a1', [0x82, t >> 8, t & 255, 0], Buffer.alloc(300, 0x1f)), ...(key ? [] : [el('fb', [1])])), snd = (t) => el('a3', [0x81, t >> 8, t & 255, 0x80], Buffer.alloc(40, 7)), cluster = (t, ...b) => Buffer.concat([open('1f43b675'), el('e7', [t >> 8, t & 255]), ...b]);
  const head = Buffer.concat([el('1a45dfa3', el('4282', Buffer.from('webm'))), open('18538067'), el('1549a966', el('2ad7b1', [0x0f, 0x42, 0x40])), el('1654ae6b', el('ae', el('d7', [1]), el('83', [2])), el('ae', el('d7', [2]), el('83', [1])))]);
  const c = [cluster(0, snd(0), pic(5, true), pic(38, false)), cluster(2000, pic(0, false), snd(10)), cluster(4000, snd(0), pic(3, true), pic(700, false))], file = Buffer.concat([head, ...c]), p2 = head.length + c[0].length + c[1].length;
  for (const cut of [1, 7, 250, file.length]) { const ix = F.index(); for (let i = 0; i < file.length; i += cut) ix.add(new Uint8Array(file.subarray(i, i + cut))); const { c: every, ...x } = ix.x; assert.equal(every.length, 9); assert.deepEqual([every[1], every[4], every[7]], [0, 2000, 4000]); assert.deepEqual(x, { at: [head.length, 5, p2, 4003], head: head.length, ms: 4700 }, 'cut every ' + cut + ': only pictures that stand on their own'); }
  const ix = F.index(); ix.add(new Uint8Array(file)); const out = Buffer.from(await (await F.whole(new Blob([file], { type: 'video/webm' }), ix.x)).arrayBuffer()), at = out.indexOf(Buffer.from('4489', 'hex')), seg = out.indexOf(Buffer.from('18538067', 'hex')) + 12;
  assert.equal(out.readDoubleBE(at + 10), 4733); assert.ok(out.subarray(-file.length + head.length).equals(file.subarray(head.length)), 'the parts are untouched');
  const places = []; for (let i = out.indexOf(Buffer.from('f1010000', 'hex')); i > 0; i = out.indexOf(Buffer.from('f1010000', 'hex'), i + 1)) places.push(seg + Number(out.readBigUInt64BE(i + 8) & 0xffffffffffffffn)); assert.equal(places.length, 2); for (const p of places) assert.equal(out.readUInt32BE(p), 0x1f43b675, 'the index points at the picture');
  // trimmed: times start at zero again, the index follows, and the cut file reads like any other
  const again = async (a, b) => { const r = await F.cut(new Blob([file]), ix.x, a, b); if (!r) return r; const u = new Uint8Array(await r.blob.arrayBuffer()), from = Buffer.from(u).indexOf(Buffer.from('1f43b675', 'hex')), y = F.index(); y.add(new Uint8Array(head)); y.add(u.slice(from)); return { from: r.from, ms: r.ms, at: [y.x.at[1], y.x.at[3]], starts: y.x.c.filter((v, i) => i % 3 === 1), last: y.x.ms }; };
  assert.deepEqual(await again(4500, 1e9), { from: 4000, ms: 733, at: [3, undefined], starts: [0], last: 700 }); assert.deepEqual(await again(3000, 1e9), { from: 0, ms: 4733, at: [5, 4003], starts: [0, 2000, 4000], last: 4700 }, 'back to a picture that stands on its own'); assert.deepEqual((await again(0, 2500)).starts, [0, 2000]); assert.equal(await again(4500, 100), null);
  const same = new Blob(['x']); assert.equal(await F.whole(same, undefined), same); assert.equal(await F.whole(same, { at: [1, 2], head: 1, ms: 5 }), same); assert.throws(() => F.index().add(new Uint8Array(40)));
});

test('Studio is in the menu of every page that has one, for signed-in members (owner, 23 Dec 2026)', () => {
  for (const f of ['backtest', 'challenge', 'edge-lab', 'live', 'macro-desk', 'market-structure', 'markets', 'studio', 'tester', 'toolbox']) {
    const nav = /<nav class="hdr-sw[^>]*>([\s\S]*?)<\/nav>/.exec(fs.readFileSync(f + '.html', 'utf8'))[1], a = /<a href="\/studio"[^>]*>/.exec(nav); assert.ok(a, f); assert.match(a[0], / hidden/, f + ': not for a guest'); assert.match(a[0], / data-studio/, f + ': nor for a public account'); assert.doesNotMatch(a[0], /hdr-x/, f + ': at every width'); assert.ok(nav.indexOf('<span>Studio') < nav.indexOf('<span>Live'), f);
  } assert.match(fs.readFileSync('assets/tester-link.js', 'utf8'), /\[data-studio\]/);
});

test('a guest says they are lost: the host hears it, the other guests do not', () => {
  const x = rig(); x.r.join(9, O); x.r.join(1, M(1)); x.r.join(2, M(2)); const before = x.to(2, 'state').length; x.say(1, { t: 'me', feel: 'lost' }); assert.equal(x.to(9, 'state').at(-1).feel, 'lost'); assert.equal(x.to(2, 'state').length, before);
  x.say(1, { t: 'me', feel: '<b>' }); assert.equal(x.to(9, 'state').at(-1).feel, '', 'two words only'); x.say(1, { t: 'me', feel: 'lost', hand: true }); x.say(9, { t: 'low', id: 1 }); assert.deepEqual([x.r.peers.get(1).feel, x.r.peers.get(1).hand], ['', false], 'cleared by the host');
});

test('a question about a price: its signs and its thousands arrive as typed (23 Dec 2026)', async () => {
  const { createRequire } = await import('node:module'), { answers } = createRequire(import.meta.url)('../assets/studio.js');
  assert.deepEqual(answers('Above 4,000, Below 4,000'), ['Above 4,000', 'Below 4,000']); assert.deepEqual(answers('Buy, Sell,Wait'), ['Buy', 'Sell', 'Wait']); assert.deepEqual(answers('1,2,3'), ['1', '2', '3']);
  assert.deepEqual(answers('100,200'), ['100', '200'], 'never fewer than two when a plain split gives them'); assert.deepEqual(answers('1.5, 2,500, 1,000,000'), ['1.5', '2,500', '1,000,000']); assert.deepEqual(answers(' , '), []);
  const x = rig(); x.r.join(1, M(1)); x.r.join(9, O); x.say(9, { t: 'ask', q: 'Close > 4,000?', a: ['> 4,000', '< 4,000'] }); const p = x.to(1, 'poll')[0]; assert.equal(p.q, 'Close > 4,000?'); assert.deepEqual(p.a, ['> 4,000', '< 4,000']);
});
test('call the trade: the host says what was right, each guest hears only their own score', () => {
  const x = rig(); x.r.join(9, O); x.r.join(1, M(1)); x.r.join(2, M(2)); const ask = () => x.say(9, { t: 'ask', q: 'Now?', a: ['Buy', 'Sell', 'Wait'] }), last = (id) => x.to(id, 'poll').at(-1);
  x.say(9, { t: 'right', i: 0 }); assert.equal(x.r.calls.length, 0, 'no question yet'); ask(); x.say(1, { t: 'vote', i: 0 }); x.say(1, { t: 'right', i: 0 }); assert.equal(x.r.poll.done, false, 'only the host says it'); for (const i of [3, -1, '0', null]) x.say(9, { t: 'right', i }); assert.equal(x.r.poll.right, undefined);
  x.say(9, { t: 'right', i: 0 }); assert.deepEqual([last(1).right, last(1).score, last(1).done], [0, { ok: 1, of: 1 }, true]); assert.deepEqual(last(2).score, { ok: 0, of: 0 }, 'did not answer: not counted'); assert.equal(last(9).score, undefined, 'the host gets no scores by name');
  assert.ok(last(9).k && last(1).k === undefined, 'only the host gets the number of the question'); x.say(9, { t: 'right', i: 1 }); assert.deepEqual(last(1).score, { ok: 0, of: 1 }, 'corrected, not counted twice'); ask(); assert.equal(last(1).right, undefined); x.say(1, { t: 'vote', i: 2 }); x.say(2, { t: 'vote', i: 1 }); x.say(9, { t: 'asked' }); x.say(9, { t: 'right', i: 2 }); assert.deepEqual([last(1).score, last(2).score], [{ ok: 1, of: 2 }, { ok: 0, of: 1 }]);
  x.say(9, { t: 'bye' }); assert.equal(x.r.calls.length, 0, 'gone with the session');
});
test('both windows close a question the same way, and say so when it did not get through (23 Dec 2026)', () => {
  const s = fs.readFileSync('assets/studio.js', 'utf8'); assert.equal(s.split("L.send({ t: 'asked' })").length, 2, 'one place sends it'); assert.equal(s.split('closeIt()').length, 3);
  let said = ''; const run = (ok) => { said = ''; new Function('L', 'say', s.match(/const closeIt = .*/)[0] + ' closeIt();')({ send: () => ok }, (t) => { said = t; }); return said; }; assert.equal(run(true), ''); assert.match(run(false), /still open/);
});

test('the trades called so far: each guest their own answer, never the others\'', () => {
  const sent = [], r = new StudioRoom({ now: () => 5, send: (id, m) => sent.push([id, m]) }); r.calls = [{ q: 'Here?', a: ['Buy', 'Sell'], right: 1, by: new Map([['u1', 0]]) }];
  assert.deepEqual(r.past('u1'), { t: 'past', list: [{ q: 'Here?', a: 'Sell', mine: 'Buy' }] }); assert.deepEqual(r.past('u2').list, [{ q: 'Here?', a: 'Sell', mine: null }]); assert.ok(!JSON.stringify(r.past('u2')).includes('u1'));
});

test('the practice score: first tries of Buy, Sell and Wait only, and no trend from a few', () => {
  const W = ['Buy', 'Sell', 'Wait'], c = (r, m, at, a = W) => ({ s: at, a, r, first: m == null ? undefined : { m, at } }), few = P.score([{ id: 'a', title: 'A', calls: [c(0, 0, 2), c(1, 0, 1), c(2, null, 3), c(0, 0, 4, ['Up', 'Down', 'Flat']), { s: 9, a: W }] }, { id: 'b', title: 'B' }]);
  assert.deepEqual([few.ok, few.of, few.last, few.habit], [1, 2, null, null]); assert.deepEqual(few.by.map((x) => [x.ok, x.of]), [[1, 1], [0, 1], [0, 0]]); assert.equal(few.missed[0].s, 1); assert.equal(P.score([]).of, 0);
  const many = P.score([{ id: 'a', title: 'A', calls: Array.from({ length: 20 }, (x, i) => c(1, i < 8 ? 0 : 1, i)) }]); assert.deepEqual(many.last, [10, 2]); assert.deepEqual(many.habit, { w: 'Buy', n: 8, of: 8 }); assert.equal(many.missed.length, 5); assert.equal(many.missed[0].s, 7, 'the newest first');
});

test('trades inside a video file: found again, the video untouched, and nothing private goes along', async () => {
  const F = req('../assets/studio-file.js'), W = ['Buy', 'Sell', 'Wait'], r = { title: 'Gold', cat: 'Lectures', note: 'secret note', chat: [{ n: 'ann', v: 'secret chat', s: 11 }], trim: { from: 10000, ms: 20000 }, marks: [{ s: 5, t: 'Before' }, { s: 12, t: 'Entry' }], calls: [{ s: 4, q: 'Q', a: W, r: 0, rs: 6 }, { s: 12, q: 'Q', a: W, r: 1, rs: 15, first: { m: 0, at: 1 } }, { s: 13, q: 'Q', a: W }] }, d = P.pack(r);
  assert.deepEqual(d, { v: 1, title: 'Gold', cat: 'Lectures', calls: [{ s: 2, q: 'Q', a: W, r: 1, rs: 5 }], marks: [{ s: 2, t: 'Entry' }] }); const video = Buffer.alloc(300, 7);
  for (const type of ['video/webm', 'video/mp4']) { const b = F.tag(new Blob([video], { type }), d), u = await F.untag(b), extra = Buffer.from(await b.arrayBuffer()).subarray(300); assert.deepEqual(u.data, d); assert.equal(u.blob.type, type); assert.deepEqual(Buffer.from(await u.blob.arrayBuffer()), video); assert.ok(!extra.includes('secret')); if (type === 'video/mp4') assert.deepEqual([extra.readUInt32BE(0), extra.subarray(4, 8).toString()], [extra.length, 'uuid']); else assert.deepEqual([extra[0], extra[1], extra.readUInt32BE(5)], [0xEC, 1, extra.length - 9]); }
  const plain = new Blob([video], { type: 'video/webm' }); assert.equal((await F.untag(plain)).data, null); assert.equal((await F.untag(new Blob([video, 'x'.repeat(8), 'AUREUMv1']))).data, null, 'a false mark');
  assert.deepEqual(P.unpack(d, 20).calls, d.calls); assert.deepEqual(P.unpack({ title: 5, marks: 'x', calls: [null, { s: 1, a: W, r: 9, rs: 2 }, { s: 3, a: W, r: 0, rs: 2 }, { s: 99, a: W, r: 0, rs: 100 }, { s: '1"', a: W, r: 0, rs: 2 }, { s: 1, a: [1, 2], r: 0, rs: 2 }] }, 20), { title: '', cat: '', marks: [], calls: [] }); assert.deepEqual(P.unpack(null, 5).calls, []);
});

test('the pace of the picture: down when the computer is full, back only when the next step fits', () => {
  assert.equal(P.pace(30, 1.7, 4), 30); assert.equal(P.pace(30, 2.4, 4), 20); assert.equal(P.pace(10, 9, 4), 10, 'never below ten'); assert.equal(P.pace(20, 1.2, 4), 20, 'at 30 that would be 1.8: no room'); assert.equal(P.pace(20, .8, 4), 30); assert.equal(P.pace(30, 0, 4), 30); assert.equal(P.pace(30, 2.4, 16), 30, 'a stronger computer carries it');
  for (const c of [2, 4, 8]) for (let l = 0; l < 6; l += .1) { const d = P.pace(30, l, c); if (d < 30) assert.ok(P.pace(d, l * d / 30, c) <= d, 'no going to and fro'); }
});

test('no account: a name and the link are enough, never the host, and the removed stay out under another name', async () => {
  const me = 'abcdef0123456789abcd', call = async (body, ip = '1.2.3.4', who = null) => { const r = { setHeader() {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } }; await door.handle({ method: 'POST', body, headers: { 'x-real-ip': ip } }, r, { env: ENV, rooms: true, sameOrigin: () => true, who: async () => who }); return r; };
  for (const b of [{ code: 'ABC234' }, { code: 'ABC234', name: '  ', me }, { code: 'ABC234', name: '<>()', me }, { code: 'ABC234', name: 'Mia' }, { code: 'ABC234', name: 'Mia', me: 'short' }, { code: 'ABC234', name: 5, me }, { name: 'Mia', me }, { code: 'nope', name: 'Mia', me }]) assert.equal((await call(b, '9.9.9.1')).code, 400);
  const t = async (name, id, ip) => B.readTicket(ENV, (await call({ code: 'ABC234', name, me: id, host: true }, ip)).body.ticket), a = await t('Mia (host) <b>', me, '1.2.3.4'); assert.deepEqual([a.u, a.n, a.h, a.room], ['guest:' + me, 'Mia host b', false, 'ABC234']); assert.ok(a.x && !JSON.stringify(a).includes('1.2.3.4'), 'the address itself is not in it');
  assert.equal((await t('张伟 Zoë', me, '1.2.3.4')).n, '张伟 Zoë'); assert.equal((await t('owner', me, '1.2.3.4')).u, 'guest:' + me, 'a name is not an account'); const again = await t('Someone else', 'zzzzzzzzzzzzzzzzzzzz', '1.2.3.4'), far = await t('Leo', 'yyyyyyyyyyyyyyyyyyyy', '5.6.7.8'); assert.equal(again.x, a.x); assert.notEqual(far.x, a.x);
  const x = rig(); x.r.join(9, O); x.r.join(1, a); assert.equal(x.to(9, 'guest')[0].free, 1); x.r.join(2, M(2)); assert.equal(x.to(9, 'guest')[1].free, undefined); x.say(9, { t: 'out', id: 1 }); assert.equal(x.r.join(3, again), false); assert.equal(x.r.join(4, far), true); assert.equal(x.r.join(5, M(3)), true, 'a member from any network still comes in'); x.say(9, { t: 'bye' }); assert.equal(x.r.join(6, again), true, 'until the end');
  const y = rig(); let no = 0; for (let i = 0; i < 100; i++) if (!y.r.join(i, { ...a, u: 'guest:n' + i }) && y.shut.at(-1)[1] === 4008) no++; assert.ok(no >= 60, 'new numbers from one network run out'); let codes = []; for (let i = 0; i < 62; i++) codes.push((await call({ code: 'ABC234', name: 'Mia', me: 'q'.repeat(12) + i }, '7.7.7.7')).code); assert.deepEqual([codes[59], codes[60]], [200, 429], 'guessing codes is slow');
  const src = fs.readFileSync('cloudflare/src/worker.mjs', 'utf8'); assert.match(src, /studio', \{ headers: \{ upgrade: 'websocket', 'x-battle-who': JSON\.stringify\(who\)\.replace/); const h = JSON.stringify({ n: '张伟' }).replace(/[^\x20-\x7e]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')); assert.doesNotThrow(() => new Headers({ a: h })); assert.equal(JSON.parse(h).n, '张伟');
});

test('the door: a guest waits, sees nothing of the class, and comes in when the host says so', () => {
  const x = rig(null); x.r.join(1, M(1)); assert.deepEqual(x.to(1, 'wait'), [{ t: 'wait', live: false }]); x.r.join(9, O); assert.deepEqual(x.to(9, 'on')[0].wait, [{ id: 1, n: 'M1' }]); assert.deepEqual(x.to(9, 'on')[0].guests, []); assert.equal(x.to(1, 'wait').at(-1).live, true);
  x.say(9, { t: 'door', on: true }); x.say(9, { t: 'title', v: 'Private class' }); x.say(9, { t: 'say', v: 'secret' }); x.r.join(2, { u: 'guest:abc', n: 'Mia', x: 'net1' }); assert.deepEqual(x.to(9, 'knock')[0], { t: 'knock', id: 2, n: 'Mia', free: 1 });
  for (const m of [{ t: 'say', v: 'hi' }, { t: 'sig', s: SIG }, { t: 'me', hand: true }, { t: 'let', id: 1 }, { t: 'let', all: true }, { t: 'door', on: false }]) x.say(1, m); assert.equal(x.r.guests.length, 0, 'nobody lets themselves in'); assert.equal(x.to(9, 'sig').length, 0); assert.ok(x.out.filter((o) => o[0] < 3).every((o) => o[1].t === 'wait'), 'neither the name nor the chat'); x.say(9, { t: 'sig', to: 1, s: SIG }); assert.equal(x.to(1, 'sig').length, 0);
  x.say(9, { t: 'let', id: 1 }); assert.equal(x.to(1, 'hello')[0].title, 'Private class'); assert.equal(x.to(9, 'guest')[0].id, 1); assert.deepEqual(x.kept.at(-1), ['in:m1']); x.r.leave(1); x.r.join(3, M(1)); assert.equal(x.to(3, 'hello').length, 1, 'a reload does not wait again');
  x.say(9, { t: 'no', id: 2 }); assert.deepEqual(x.shut.at(-1), [2, 4005]); assert.equal(x.r.join(4, { u: 'guest:abc', n: 'Mia', x: 'net1' }), false); x.r.join(5, { u: 'guest:def', n: 'Leo', x: 'net1' }); assert.equal(x.to(5, 'wait').length, 1, 'someone else in the same house may still ask'); x.r.leave(5); assert.equal(x.to(9, 'gone').at(-1).id, 5);
  x.r.join(6, M(6)); x.say(9, { t: 'bye' }); assert.equal(x.to(6, 'over').at(-1).end, true); assert.deepEqual(x.kept.at(-1), []); x.r.leave(9); x.r.leave(3); x.r.join(7, M(1)); assert.equal(x.to(7, 'wait').length, 1, 'the same link, a new class: asked again');
});
test('the door: open it and those who wait come in, six at most; close it and those inside stay; an old host page has no door', () => {
  const x = rig(null); x.r.join(9, O); x.say(9, { t: 'door', on: true }); for (let i = 1; i <= 8; i++) x.r.join(i, M(i)); x.say(9, { t: 'let', all: true }); assert.equal(x.r.guests.length, MAX); assert.equal(x.r.wait.size, 2, 'the rest go on waiting'); x.r.leave(1); x.say(9, { t: 'let', id: 7 }); assert.equal(x.r.guests.length, MAX);
  x.say(9, { t: 'door', on: false }); assert.deepEqual(x.shut.at(-1), [8, 4001]); x.r.leave(2); x.r.join(20, M(20)); assert.equal(x.to(20, 'hello').length, 1); x.say(9, { t: 'door', on: true }); x.r.leave(20); x.r.join(21, M(20)); assert.equal(x.to(21, 'hello').length, 1, 'was inside when it closed');
  const y = rig(null); y.r.join(1, M(1)); y.r.join(9, O); y.say(9, { t: 'title', v: 'x' }); assert.equal(y.to(1, 'hello').length, 1);
  const z = rig(true); z.r.join(9, O); for (let i = 0; i < 12; i++) z.r.join(100 + i, { u: 'guest:n' + i, n: 'N', x: 'one' }); assert.equal(z.r.wait.size, 8, 'one network does not fill the door'); assert.equal(z.shut.at(-1)[1], 4006); for (let i = 0; i < 30; i++) z.r.join(200 + i, M(200 + i)); assert.equal(z.r.wait.size, 20);
  const k = new StudioRoom({ send() {}, close() {}, out: ['m5', 'in:m1'] }); k.join(9, O); k.join(1, M(1)); assert.equal(k.guests.length, 1, 'a deploy sends nobody back to the door'); assert.equal(k.join(5, M(5)), false);
});
test('a class the host never ended: hours later the same link starts with nothing of it', () => {
  const x = rig(); x.r.join(9, O); x.r.join(1, M(1)); x.say(9, { t: 'say', v: 'old' }); x.r.leave(9); x.tick(60e3); x.r.join(10, O); assert.equal(x.r.said.length, 1, 'a reload keeps the class'); x.r.leave(10); x.tick(3 * 3600e3); x.r.join(11, O); assert.equal(x.r.said.length, 0); assert.equal(x.to(1, 'over').at(-1).end, true); assert.equal(x.r.host, 11);
});
test('only the host mutes, one guest at a time', () => { const x = rig(); x.r.join(9, O); x.r.join(1, M(1)); x.r.join(2, M(2)); x.say(1, { t: 'hush', id: 2 }); assert.equal(x.to(2, 'hush').length, 0); x.say(9, { t: 'hush', id: 2 }); assert.equal(x.to(2, 'hush').length, 1); assert.equal(x.to(1, 'hush').length, 0); });
test('one link for every class: kept, the owner\'s alone, changed when asked; the class opens without the store too', async () => {
  let kept = null, down = false; const store = { get: async () => { if (down) throw new Error('x'); return kept; }, put: async (v) => { if (down) throw new Error('x'); kept = v; } }, own = { u: 'owner', name: 'V' };
  const call = async (body, who = own, st = store) => { const r = { setHeader() {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } }; await door.handle({ method: 'POST', body, headers: { 'x-real-ip': '8.8.4.4' } }, r, { env: ENV, rooms: true, sameOrigin: () => true, who: async () => who, store: st }); return r; };
  const a = (await call({ link: 'mine' })).body.code; assert.match(a, /^[A-Z2-9]{6}$/); assert.equal((await call({})).body.code, a); assert.equal((await call({})).body.kept, true); assert.equal((await call({ link: 'mine' })).body.code, a); const b = (await call({ link: 'new' })).body.code; assert.notEqual(b, a); assert.equal((await call({})).body.code, b);
  for (const who of [null, { u: 'ann', name: 'Ann', role: 'viewer' }]) assert.equal((await call({ link: 'mine', code: b }, who)).code, 403); down = true; assert.equal((await call({ link: 'mine' })).code, 503); const c = (await call({})).body; assert.match(c.code, /^[A-Z2-9]{6}$/); assert.equal(c.kept, undefined); assert.equal((await call({ code: 'ABC234' })).body.code, 'ABC234'); assert.equal(kept.code, b);
});
