// node --test tests/mosha-lessons.test.mjs: the Mosha desk as Luxus's main page and the lessons he sends (owner, 10 Nov 2026:
// "he will train u, allow him to send you trades images so u can learn", then "He needs to be 100% teachable"): who may open the
// desk and who may teach (api/mosha.js moshaLevel, the accounts), the lessons endpoint (api/mosha-lessons.js: pictures checked,
// lessons in words, the trade's levels with their stop, the conversation and its "right" / "not right", the desk's reading on the
// chart, the book the teacher confirms, corrects and erases; the assistant's key reads, answers and proposes, nothing else), the
// page's pure pieces and wiring, the script the assistant reads with. Offline.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const L = require('../api/mosha-lessons.js');
const { moshaLevel, canRead, handle: logHandle } = require('../api/mosha.js');
const A = require('../api/_accounts.js'), S = require('../api/_session.js'), G = require('../api/_guard.js');
const { cleanPerms, clean } = require('../api/users.js');
const TEACH = require('../assets/mosha-teach.js'), RP = require('../assets/mosha-replay.js'), I18N = require('../assets/mosha-i18n.js');
const TOOLS = await import('../scripts/mosha-lessons.mjs');
const rd = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const PAGE = rd('../market-structure.html'), JS = rd('../assets/mosha-teach.js'), API = rd('../api/mosha-lessons.js'), DESK = rd('../assets/mosha-desk.js'), TOOL = rd('../scripts/mosha-lessons.mjs');

const NOW = Date.UTC(2026, 10, 10, 16, 0, 0), ENV = { SESSION_SECRET: 'a-test-session-secret-0123456789' };
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(200, 7)]), JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 9)]), WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4, 1), Buffer.from('WEBP'), Buffer.alloc(200, 3)]);
const url = (type, buf) => `data:${type};base64,${buf.toString('base64')}`;
const mk = () => { let db = [], bk = null; const img = new Map(), gone = []; return { get: async () => JSON.parse(JSON.stringify(db)), put: async (v) => { db = JSON.parse(JSON.stringify(v)); }, getBook: async () => (bk ? JSON.parse(JSON.stringify(bk)) : null), putBook: async (v) => { bk = JSON.parse(JSON.stringify(v)); }, book: () => bk, seed: (v) => { db = JSON.parse(JSON.stringify(v)); }, putImg: async (id, type, buf) => { img.set(id, { type, buf }); }, getImg: async (id) => (img.has(id) ? img.get(id).buf : null), delImg: async (id) => { img.delete(id); gone.push(id); }, peek: () => db, img, gone }; };
let tick = 0;
const call = async (store, method, who, body, extra = {}) => { const out = { headers: {} }; const res = { setHeader(k, v) { out.headers[k.toLowerCase()] = v; }, status: (c) => { out.code = c; return res; }, json: (b) => { out.body = b; return out; }, send: (b) => { out.raw = b; return out; } };
  await L.handle({ method, body, query: extra.query || {}, headers: extra.headers || {} }, res, { env: ENV, store, who: async () => who, sameOrigin: extra.sameOrigin || (() => true), now: NOW + 1000 * ++tick }); return out; };
const OWNER = { u: 'owner', name: 'Owner', role: 'owner' }, LUXUS = { u: 'luxus', name: 'Luxus', role: 'viewer', mosha: 'teach', home: 'mosha' }, FRED = { u: 'fred', name: 'Fred', role: 'reviewer' }, CARLOS = { u: 'carlos', name: 'Carlos', role: 'viewer' };
// the server's time stamps on the levels (tests/mosha-trade-stamp.test.mjs checks them); the shape tests read the trade without them
const noStamp = (t) => { const { setAt, firstAt, exitSetAt, ...rest } = t || {}; return rest; };
const key = () => ({ headers: { authorization: `Bearer ${L.readerKey(ENV)}` } });

test('Luxus: the Mosha desk is his main page and he may teach; the defaults survive a stored copy of his record', () => {
  assert.equal(A.BUILT_IN.luxus.mosha, 'teach'); assert.equal(A.BUILT_IN.luxus.home, 'mosha'); assert.equal(A.BUILT_IN.luxus.role, 'viewer', 'still a viewer everywhere else');
  for (const k of ['fred', 'orlando', 'carlos']) { assert.equal(A.BUILT_IN[k].mosha, undefined, k); assert.equal(A.BUILT_IN[k].home, undefined, k); }
  assert.deepEqual(A.publicRecord(A.BUILT_IN.luxus), { name: 'Luxus', role: 'viewer', mosha: 'teach', home: 'mosha' });
  const stored = { name: 'Luxus', role: 'viewer', hash: 'b'.repeat(64) };   // what the Users page saves after "New password"
  assert.deepEqual(S.account('luxus', stored), { u: 'luxus', name: 'Luxus', role: 'viewer', mosha: 'teach', home: 'mosha' });
  assert.deepEqual(S.account('carlos', { name: 'Carlos', role: 'viewer', hash: 'b'.repeat(64) }), { u: 'carlos', name: 'Carlos', role: 'viewer' });
  assert.deepEqual(S.account('newone', { name: 'New', role: 'viewer', hash: 'b'.repeat(64), mosha: 'teach' }).mosha, 'teach');
  assert.equal(S.account('owner').role, 'owner');
});

test('who may open the Mosha desk and who may teach: a stored choice wins, then the member\'s own flag, then the other desks', () => {
  assert.equal(moshaLevel(null), false); assert.equal(moshaLevel(OWNER), 'read', 'the owner reads: teaching is Luxus\'s alone'); assert.equal(moshaLevel(LUXUS), 'teach'); assert.equal(moshaLevel(CARLOS), false);
  assert.equal(moshaLevel(FRED), 'read', 'a reviewer reads it with the other desks'); assert.equal(moshaLevel({ ...FRED, perms: { desks: false } }), false); assert.equal(moshaLevel({ ...CARLOS, perms: { desks: true } }), 'read');
  assert.equal(moshaLevel({ ...LUXUS, perms: { mosha: false } }), false, 'the owner can switch it off on the Users page'); assert.equal(moshaLevel({ ...LUXUS, perms: { mosha: 'read' } }), 'read');
  assert.equal(moshaLevel({ ...FRED, perms: { mosha: 'teach' } }), 'read', 'a stored "teach" on any other account only reads'); assert.equal(moshaLevel({ ...FRED, perms: { mosha: false } }), false); assert.equal(moshaLevel({ ...CARLOS, perms: { mosha: 'yes' } }), false, 'an unknown value gives nothing');
  assert.equal(canRead(LUXUS), true); assert.equal(canRead(CARLOS), false);
  assert.deepEqual(cleanPerms({ mosha: 'teach' }), { mosha: 'teach' }); assert.deepEqual(cleanPerms({ mosha: false, desks: true }), { mosha: false, desks: true }); assert.equal(cleanPerms({ mosha: true }), null); assert.equal(cleanPerms({ mosha: 'write' }), null);
  assert.deepEqual(clean({ luxus: { name: 'Luxus', role: 'viewer', hash: 'a'.repeat(64), mosha: 'teach', home: 'mosha', perms: { mosha: 'read' } } }).luxus, { name: 'Luxus', role: 'viewer', hash: 'a'.repeat(64), perms: { mosha: 'read' } }, 'only perms.mosha is stored: the built-in default is applied by key');
});

test('the trade log stays the owner\'s: Luxus reads it on his page and cannot write it', async () => {
  const out = {}, res = { setHeader() {}, status: (c) => { out.code = c; return res; }, json: (b) => { out.body = b; } }, store = { get: async () => [], put: async () => { throw new Error('written'); } };
  await logHandle({ method: 'GET' }, res, { env: {}, store, who: async () => LUXUS, sameOrigin: () => true }); assert.equal(out.code, 200); assert.equal(out.body.canWrite, false);
  await logHandle({ method: 'POST', body: { save: { side: 'sell', at: NOW / 1000, entry: 10, stop: 11 } } }, res, { env: {}, store, who: async () => LUXUS, sameOrigin: () => true }); assert.equal(out.code, 403);
});

test('a picture must really be a JPEG, PNG or WebP of an allowed size', () => {
  assert.deepEqual(Object.keys(L.imageOf(url('image/png', PNG))), ['type', 'buf']); assert.equal(L.imageOf(url('image/jpeg', JPG)).type, 'image/jpeg'); assert.equal(L.imageOf(url('image/webp', WEBP)).type, 'image/webp');
  assert.match(L.imageOf(url('image/png', JPG)).error, /not the picture it says/); assert.match(L.imageOf(url('image/jpeg', Buffer.from('<html><script>alert(1)</script>'.padEnd(300, ' ')))).error, /not the picture/);
  for (const bad of [url('image/svg+xml', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'.padEnd(200))), url('text/html', PNG), 'data:image/png;base64,@@@', 'https://example.com/a.png', '', null, 42, url('image/png', PNG.subarray(0, 20)), url('image/png', Buffer.concat([PNG, Buffer.alloc(L.MAX_BYTES)]))]) assert.ok(L.imageOf(bad).error, String(bad).slice(0, 40));
});

test('sending: a teacher starts a lesson and adds pictures to their own; readers read; nobody else writes', async () => {
  const s = mk();
  assert.equal((await call(s, 'GET', null)).code, 401); assert.equal((await call(s, 'GET', CARLOS)).code, 403); assert.equal((await call(s, 'PUT', OWNER)).code, 405);
  assert.equal((await call(s, 'POST', LUXUS, { add: { title: 'x', image: url('image/png', PNG) } }, { sameOrigin: () => false })).code, 403, 'cross-site refused');
  const g0 = await call(s, 'GET', LUXUS); assert.deepEqual([g0.body.lessons, g0.body.canTeach, g0.body.who], [[], true, 'luxus']); assert.equal((await call(s, 'GET', FRED)).body.canTeach, false); assert.equal(g0.headers['cache-control'], 'private, no-store');
  const a = await call(s, 'POST', LUXUS, { add: { title: ' 2 Nov sell, gold ', note: 'M30 high swept, then the M5 VR.', caption: 'M30 sweep high', image: url('image/png', PNG) } });
  assert.equal(a.code, 200); const id = a.body.lesson.id; assert.match(id, /^\d{17}[a-z0-9]{4}$/);
  assert.deepEqual({ ...a.body.lesson, id: 0, at: 0, shots: a.body.lesson.shots.map((x) => x.caption) }, { id: 0, by: 'luxus', name: 'Luxus', at: 0, edited: null, title: '2 Nov sell, gold', note: 'M30 high swept, then the M5 VR.', lang: 'en', trade: null, chart: null, shots: ['M30 sweep high'], thread: [], state: 'new' });
  assert.equal(s.img.size, 1); assert.deepEqual(s.img.get(a.body.img).buf, PNG);
  const b = await call(s, 'POST', LUXUS, { add: { lesson: id, caption: 'M5 vr', image: url('image/jpeg', JPG) } }); assert.equal(b.code, 200); assert.deepEqual(b.body.lesson.shots.map((x) => x.caption), ['M30 sweep high', 'M5 vr']); assert.equal(s.peek().length, 1);
  assert.equal(s.peek()[0].shots[1].type, 'image/jpeg', 'the stored type is the checked one');
  // without a title the first caption names the lesson
  assert.equal((await call(s, 'POST', LUXUS, { add: { caption: 'i just took entry after bo sell', image: url('image/webp', WEBP) } })).body.lesson.title, 'i just took entry after bo sell');
  // not a teacher, a bad picture, someone else's lesson
  assert.equal((await call(s, 'POST', FRED, { add: { title: 'x', image: url('image/png', PNG) } })).code, 403); assert.equal((await call(s, 'POST', { ...LUXUS, perms: { mosha: 'read' } }, { add: { title: 'x', image: url('image/png', PNG) } })).code, 403);
  assert.equal((await call(s, 'POST', LUXUS, { add: { title: 'x', image: url('image/png', JPG) } })).code, 400); assert.equal((await call(s, 'POST', LUXUS, { add: { title: 'x' } })).code, 400); assert.equal((await call(s, 'POST', LUXUS, { add: { lesson: '20260101000000000zzzz', image: url('image/png', PNG) } })).code, 404);
  const other = { u: 'mira', name: 'Mira', role: 'viewer', mosha: 'teach' };
  assert.equal((await call(s, 'POST', other, { add: { lesson: id, image: url('image/png', PNG) } })).code, 403); assert.equal((await call(s, 'POST', other, { edit: { id, note: 'mine now' } })).code, 403); assert.equal((await call(s, 'POST', other, { remove: { id } })).code, 403);
  assert.equal((await call(s, 'POST', OWNER, { add: { lesson: id, caption: 'from the owner', image: url('image/png', PNG) } })).code, 403, 'the owner reads: only Luxus teaches'); assert.equal((await call(s, 'POST', OWNER, { add: { note: 'A lesson of the owner.' } })).code, 403); assert.equal((await call(s, 'POST', { ...FRED, perms: { mosha: 'teach' } }, { add: { note: 'A lesson of another member.' } })).code, 403); assert.equal((await call(s, 'POST', LUXUS, { add: { lesson: id, caption: 'a third picture', image: url('image/png', PNG) } })).code, 200);
  assert.equal(s.img.size, 4); assert.equal((await call(s, 'POST', LUXUS, {})).code, 400); assert.equal((await call(s, 'POST', LUXUS, 'not json')).code, 400);
  // a lesson holds 12 pictures
  for (let i = 0; i < L.MAX_SHOTS - 3; i++) assert.equal((await call(s, 'POST', LUXUS, { add: { lesson: id, image: url('image/png', PNG) } })).code, 200);
  assert.match((await call(s, 'POST', LUXUS, { add: { lesson: id, image: url('image/png', PNG) } })).body.error, /holds 12 pictures/);
});

test('the pictures are served to readers only, as pictures; editing and removing', async () => {
  const s = mk(), a = await call(s, 'POST', LUXUS, { add: { title: '10 Nov sell', caption: 'H4 level', image: url('image/png', PNG) } }), id = a.body.lesson.id, img = a.body.img;
  const b = await call(s, 'POST', LUXUS, { add: { lesson: id, caption: 'M5 vr', image: url('image/jpeg', JPG) } });
  const p = await call(s, 'GET', FRED, null, { query: { img } }); assert.equal(p.code, 200); assert.deepEqual(p.raw, PNG); assert.equal(p.headers['content-type'], 'image/png'); assert.equal(p.headers['x-content-type-options'], 'nosniff'); assert.match(p.headers['cache-control'], /^private, /);
  assert.equal((await call(s, 'GET', null, null, { query: { img } })).code, 401); assert.equal((await call(s, 'GET', CARLOS, null, { query: { img } })).code, 403);
  assert.equal((await call(s, 'GET', FRED, null, { query: { img: '../users/x' } })).code, 400); assert.equal((await call(s, 'GET', FRED, null, { query: { img: '20260101000000000abcd' } })).code, 404);
  const e = await call(s, 'POST', LUXUS, { edit: { id, title: '10 Nov sell, gold', note: 'Wait for the return to the zone.', img, caption: 'Your level' } }); assert.deepEqual([e.body.lesson.title, e.body.lesson.note, e.body.lesson.shots[0].caption], ['10 Nov sell, gold', 'Wait for the return to the zone.', 'Your level']); assert.ok(e.body.lesson.edited);
  assert.equal((await call(s, 'POST', LUXUS, { edit: { id, img: '20260101000000000abcd', caption: 'x' } })).code, 404);
  const r1 = await call(s, 'POST', LUXUS, { remove: { id, img: b.body.img } }); assert.equal(r1.body.removed, 1); assert.equal(r1.body.lesson.shots.length, 1); assert.deepEqual(s.gone, [b.body.img]); assert.equal((await call(s, 'GET', FRED, null, { query: { img: b.body.img } })).code, 404);
  const r2 = await call(s, 'POST', OWNER, { remove: { id } }); assert.equal(r2.body.removed, 1); assert.equal(s.peek().length, 0); assert.equal(s.img.size, 0); assert.equal((await call(s, 'POST', OWNER, { remove: { id } })).code, 404);
});

test('the assistant\'s key: it reads the lessons and writes a reply, nothing else; a wrong key is counted like a wrong password', async () => {
  G._reset(); const s = mk(), a = await call(s, 'POST', LUXUS, { add: { title: '2 Nov buy', caption: 'the range', image: url('image/png', PNG) } }), id = a.body.lesson.id, k = L.readerKey(ENV);
  assert.equal((await call(s, 'POST', null, { reply: { id, text: '  ' } }, key())).code, 400, 'an empty answer is not an answer');
  assert.match(k, /^mr[0-9a-f]{40}$/); assert.equal(L.readerKey({}), null, 'no session secret, no key'); assert.equal(L.readerKey({ ...ENV, MOSHA_READER: 'off' }), null); assert.notEqual(L.readerKey({ ...ENV, MOSHA_READER_SALT: 'x' }), k);
  assert.equal((await call(s, 'GET', OWNER, null, { query: { get: 'reader' } })).body.key, k); assert.equal((await call(s, 'GET', LUXUS, null, { query: { get: 'reader' } })).code, 403); assert.equal((await call(s, 'GET', FRED, null, { query: { get: 'reader' } })).code, 403);
  const g = await call(s, 'GET', null, null, key()); assert.equal(g.code, 200); assert.deepEqual([g.body.who, g.body.canTeach, g.body.lessons.length], ['assistant', false, 1]);
  assert.deepEqual((await call(s, 'GET', null, null, { ...key(), query: { img: a.body.img } })).raw, PNG);
  assert.equal((await call(s, 'GET', null, null, { ...key(), query: { get: 'reader' } })).code, 403, 'the key does not show itself');
  const r = await call(s, 'POST', null, { reply: { id, text: 'A range at the lows after the sell: buy at 3900.7 with the stop under it at 3896.8.' } }, key()); assert.equal(r.code, 200); assert.deepEqual([r.body.lesson.thread.length, r.body.lesson.thread[0].by, r.body.lesson.thread[0].shots, r.body.lesson.state], [1, 'assistant', 1, 'read']); assert.equal(TEACH.stateOf(r.body.lesson), 'read');
  for (const body of [{ add: { title: 'x', image: url('image/png', PNG) } }, { edit: { id, note: 'x' } }, { remove: { id } }, { say: { id, text: 'x', verdict: 'right' } }, { book: { id: 'seed-01', confirm: true } }, { book: { id: 'seed-01', remove: true } }]) assert.equal((await call(s, 'POST', null, body, key())).code, 403, Object.keys(body)[0]);
  assert.equal(s.book(), null, 'the key never changes the teacher\'s say on the book');
  assert.equal(s.peek().length, 1); assert.equal(s.peek()[0].note, '');
  // a new picture after the reply: the lesson shows as not read again
  const more = await call(s, 'POST', LUXUS, { add: { lesson: id, caption: 'the entry', image: url('image/png', PNG) } }); assert.equal(TEACH.stateOf(more.body.lesson), 'more'); assert.equal(more.body.lesson.state, 'more');
  assert.equal((await call(s, 'POST', LUXUS, { reply: { id, text: 'x' } })).code, 403, 'a teacher does not write the desk\'s answer'); assert.equal((await call(s, 'POST', OWNER, { reply: { id, text: 'The owner answers for the desk.' } })).body.lesson.thread.length, 2);
  assert.equal((await call(s, 'POST', null, { reply: { id: '20260101000000000abcd', text: 'x' } }, key())).code, 404);
  // wrong keys: 401 each, then 429 from the shared guard; the right key is refused too while the guard is up
  G._reset(); for (let i = 0; i < G.MAX; i++) assert.equal((await call(s, 'GET', OWNER, null, { headers: { authorization: 'Bearer mr' + '0'.repeat(40) } })).code, 401, 'a header with a wrong key is never a session');
  assert.equal((await call(s, 'GET', null, null, key())).code, 429); G._reset();
  // the key switched off: nothing answers to it
  const out = {}, res = { setHeader() {}, status: (c) => { out.code = c; return res; }, json: (b) => { out.body = b; } };
  await L.handle({ method: 'GET', headers: { authorization: `Bearer ${k}` }, query: {} }, res, { env: { ...ENV, MOSHA_READER: 'off' }, store: s, who: async () => null, now: NOW }); assert.equal(out.code, 401); G._reset();
});

test('the page\'s pure pieces: the size a picture is sent at, a caption from a file name, where a lesson stands', () => {
  assert.deepEqual(TEACH.fit(3600, 1800, 1800), { w: 1800, h: 900 }); assert.deepEqual(TEACH.fit(900, 1950, 1800), { w: 831, h: 1800 }); assert.deepEqual(TEACH.fit(1280, 679, 1800), { w: 1280, h: 679 }, 'never enlarged');
  assert.equal(TEACH.captionOf('m5 vr.png'), 'm5 vr'); assert.equal(TEACH.captionOf('M30_sweep-high.JPG'), 'M30 sweep high');
  for (const n of ['IMG_2041.jpg', 'Screenshot 2026-11-02 at 12.03.png', 'photo.jpeg', '20261102_120301.png', 'WhatsApp Image 2026-11-02.jpeg', '', null]) assert.equal(TEACH.captionOf(n), '', String(n));
  const D = (o) => ({ by: 'assistant', at: '2026-11-10T10:00:00.000Z', text: 'x', shots: 1, ...o }), Y = (at) => ({ by: 'luxus', at, text: 'y' });
  const cases = [[{ shots: [1], thread: [] }, 'new'], [{ shots: [1, 2], thread: [D()] }, 'more'], [{ shots: [1], thread: [D()] }, 'read'], [{ shots: [1], thread: [D({ verdict: 'right', vat: '2026-11-10T11:00:00.000Z' })] }, 'agreed'],
    [{ shots: [1], thread: [D({ verdict: 'wrong', vat: '2026-11-10T11:00:00.000Z' }), Y('2026-11-10T11:00:00.000Z')] }, 'more'], [{ shots: [1], thread: [D(), Y('2026-11-10T11:00:00.000Z')] }, 'more'],
    [{ shots: [1], thread: [D({ verdict: 'right', vat: '2026-11-10T11:00:00.000Z' }), Y('2026-11-10T11:00:00.000Z')] }, 'agreed'], [{ shots: [1], thread: [D({ verdict: 'right', vat: '2026-11-10T11:00:00.000Z' }), Y('2026-11-10T12:00:00.000Z')] }, 'more'], [{ shots: [], thread: [D({ shots: 0 })] }, 'read']];
  for (const [l, want] of cases) { assert.equal(TEACH.stateOf(l), want, JSON.stringify(l.thread)); assert.equal(L.stateOf(l), want, 'the server and the page agree'); }
  assert.deepEqual(TEACH.summary(cases.map((c) => c[0])), { lessons: 9, shots: 9, unread: 5, toJudge: 2, agreed: 2 }); assert.deepEqual(TEACH.summary([]), { lessons: 0, shots: 0, unread: 0, toJudge: 0, agreed: 0 });
  assert.equal(TEACH.scoreLine({ lessons: 3, agreed: 1, waiting: 1, judged: 2, right: 1 }), '3 lessons · 1 understood · 1 waiting for the desk · right first time 1 of 2'); assert.equal(TEACH.scoreLine({ lessons: 1, agreed: 0, waiting: 0, judged: 0, right: 0 }), '1 lesson · 0 understood · none judged yet'); assert.equal(TEACH.scoreLine({ lessons: 0 }), '');
  assert.equal(TEACH.bookLine(L.SEED), '12 lines · 0 in the teacher\'s words · 12 still the desk\'s own reading'); assert.deepEqual(TEACH.bookGroups(L.SEED).map((g) => [g.name, g.items.length]), [['Terms', 7], ['Steps', 2], ['Rules', 2], ['What to avoid', 1]]);
  assert.equal(TEACH.tradeFrom({ side: '', entry: '', stop: '', target: '', at: '2026-11-02T07:00' }), null, 'an empty fold is no trade'); assert.deepEqual(Object.keys(TEACH.tradeFrom({ side: 'sell', entry: '3908.27', stop: '3916.10', target: '', at: '2026-11-02T07:00', market: 'xau' })), ['market', 'side', 'entry', 'stop', 'target', 'at']);
  assert.equal(TEACH.bytesOf('data:image/jpeg;base64,' + 'A'.repeat(4000)), 3000); assert.ok(TEACH.MAX_SIDE * 1 === 1800 && TEACH.MAX_PICK === 8);
});

test('page wiring: Luxus lands on the Mosha desk, the desk opens on its own, the cards and the script are there', () => {
  // the page's own permission function, lifted out of the page
  const code = PAGE.slice(PAGE.indexOf('window.MS_PERM_KEYS = ['), PAGE.indexOf('window.msMergeUsers')), w = {}; new Function('window', code)(w);
  assert.ok(w.MS_PERM_KEYS.includes('mosha')); const P = (R, owner) => w.msPerms(R, owner).mosha;
  assert.equal(P(null, true), 'read'); assert.equal(P(LUXUS), 'teach'); assert.equal(P(CARLOS), false); assert.equal(P(FRED), 'read'); assert.equal(P({ ...LUXUS, perms: { mosha: false } }), false); assert.equal(P({ ...FRED, perms: { desks: false } }), false); assert.equal(P({ ...FRED, perms: { mosha: 'teach' } }), 'read');
  for (const R of [LUXUS, CARLOS, FRED, { ...LUXUS, perms: { mosha: 'read' } }, { ...FRED, perms: { mosha: false } }, { ...CARLOS, perms: { desks: true } }]) assert.equal(P(R), moshaLevel(R), 'the page and the server agree: ' + JSON.stringify(R));
  assert.equal(w.msPerms(LUXUS).desks, false, 'the other desks stay closed to him'); assert.equal(w.msPerms(LUXUS).charts, false);
  assert.match(PAGE, /mosha: 'mosha', ict: 'ict', council: 'desk'/); assert.match(PAGE, /!h0 && window\.MS_ACCT && window\.MS_ACCT\.home === 'mosha' && !msDenied\('mosha'\) \? 'mosha'/);
  assert.match(PAGE, /if \(E\.mosha\) document\.documentElement\.dataset\.mosha = E\.mosha;/); assert.match(PAGE, /x\.perms \|\| null, x\.mosha \|\| false, x\.home \|\| false\]/, 'a new Mosha level reaches a signed-in page');
  assert.match(PAGE, /html\[data-deny~="desks"\] \.desk-sw a:not\(\.ictx\):not\(\[data-dsw="mosha"\]\), html:not\(\[data-mosha\]\) \.desk-sw a\[data-dsw="mosha"\] \{ display: none !important; \}/);
  assert.match(PAGE, /html\[data-deny~="desks"\]:not\(\[data-ict\]\):not\(\[data-mosha\]\) \.dsk \{ display: none !important; \}/);
  assert.match(PAGE, /k === 'ict' \? !!document\.documentElement\.dataset\.ict : !PUB && !msDenied\(k\)/);
  assert.ok(PAGE.includes('<script src="/assets/mosha-teach.js"></script>')); assert.match(DESK, /if \(root\.msMoshaTeach\) root\.msMoshaTeach\(\)/);
  const sec = PAGE.slice(PAGE.indexOf('id="v-mosha"'), PAGE.indexOf('id="v-profile"'));
  for (const id of ['mo-teach', 'mo-t-form', 'mo-t-file', 'mo-t-drop', 'mo-t-picks', 'mo-t-send', 'mo-t-msg', 'mo-lessons', 'mo-l-sub', 'mo-l-body', 'mo-l-key', 'mo-l-keybtn', 'mo-l-keyout', 'mo-book', 'mo-b-sub', 'mo-b-body']) assert.ok(sec.includes(`id="${id}"`), id);
  assert.match(sec, /id="mo-teach" hidden/); assert.match(sec, /id="mo-l-key" hidden/); assert.match(sec, /id="mo-t-file" accept="image\/png,image\/jpeg,image\/webp" multiple/); assert.match(sec, /id="mo-t-msg" role="status" aria-live="polite"/);
  assert.match(PAGE, /name="mosha" value="\$\{v\}"/); assert.match(PAGE, /if \(m\) perms\.mosha = m === 'off' \? false : m;/);
  // the script: it talks to the lessons endpoint only, escapes what it prints, and uses the styled dialogs
  assert.deepEqual([...new Set([...JS.matchAll(/fetch\(([A-Za-z_]+)/g)].map((m) => m[1]))], ['URL_']); assert.match(JS, /var URL_ = '\/api\/mosha-lessons'/);
  assert.ok(!/require\(|import /.test(JS)); assert.ok(!/[^.a-zA-Z](prompt|confirm|alert)\(/.test(JS)); assert.ok(!/innerHTML = [^;]*\+ (l|s|p)\.(title|note|caption|name)\b(?!\))/.test(JS), 'what a teacher wrote is escaped before it is printed');
  assert.ok(!/api\/(run|ctrader|bridge|mosha')/.test(JS)); assert.match(rd('../vercel.json'), /"api\/mosha-lessons\.js": \{\s*"maxDuration": 30/);
});

test('the endpoint and the assistant\'s script: lessons only, nothing that trades, the key never in a file', () => {
  assert.ok(!/council\/|ctrader|\/orders?\b|trades\.json/.test(API.replace(/^\/\/.*$/gm, ''))); assert.deepEqual([...API.matchAll(/require\('([^']+)'\)/g)].map((m) => m[1]), ['node:crypto', './_session.js', './_guard.js', './mosha.js', '@vercel/blob', './_accounts.js']);
  assert.match(API, /access: 'private'/g); assert.ok(!/access: 'public'/.test(API)); assert.match(API, /allowOverwrite: false, contentType: type/); assert.match(TOOL, /read BOOK\.md first/);
  assert.match(TOOL, /process\.env\.MOSHA_READER_KEY \? \{ Authorization/); assert.ok(!/mr[0-9a-f]{40}/.test(TOOL + API + JS + PAGE), 'no key in a file'); assert.match(TOOL, /GAP = 2500/);
});

test('a lesson in words, and the trade\'s levels: every trade has a stop', async () => {
  const s = mk(), T = { side: 'sell', entry: '3908.27', stop: '3916.10', target: '3878.42', at: Date.UTC(2026, 10, 2, 7, 0) / 1000, market: 'xau' };
  assert.equal((await call(s, 'POST', LUXUS, { add: { title: 'Never sell before the CF' } })).code, 400, 'words only need the words');
  const w = await call(s, 'POST', LUXUS, { add: { title: 'Never sell before the CF', note: 'A wick out of the VR is not a CF. Wait for the M5 candle to close.' } }); assert.equal(w.code, 200); assert.deepEqual([w.body.lesson.shots.length, w.body.img, w.body.lesson.state, s.img.size], [0, null, 'new', 0]);
  assert.equal((await call(s, 'POST', LUXUS, { add: { lesson: w.body.lesson.id, note: 'more words' } })).code, 400, 'more words go into the conversation, not into add');
  const a = await call(s, 'POST', LUXUS, { add: { title: '2 Nov sell', caption: 'M5 vr', image: url('image/png', PNG), trade: T } }); assert.deepEqual(noStamp(a.body.lesson.trade), { market: 'xau', side: 'sell', at: T.at, entry: 3908.27, stop: 3916.1, target: 3878.42 });
  const bad = async (o, re) => { const r = await call(s, 'POST', LUXUS, { add: { title: 'x', note: 'y', trade: { ...T, ...o } } }); assert.equal(r.code, 400, JSON.stringify(o)); assert.match(r.body.error, re); };
  await bad({ stop: '' }, /needs a stop/); await bad({ stop: 3900 }, /stop above the entry/); await bad({ side: 'buy' }, /stop below the entry/); await bad({ target: 3950 }, /target below the entry/); await bad({ side: 'short' }, /buy or sell/); await bad({ entry: '' }, /entry price/); await bad({ at: 0 }, /entry time/);
  assert.equal(s.peek().length, 2, 'a refused trade stores nothing');
  assert.deepEqual(L.tradeOf({}, NOW), { trade: null }); assert.deepEqual(L.tradeOf(null, NOW), { trade: null }); assert.deepEqual(L.tradeOf({ side: '', entry: '', stop: '', target: '' }, NOW), { trade: null });
  const id = a.body.lesson.id; assert.equal((await call(s, 'POST', LUXUS, { edit: { id, trade: { ...T, stop: '' } } })).code, 400); assert.equal((await call(s, 'POST', LUXUS, { edit: { id, trade: { ...T, target: '' } } })).body.lesson.trade.target, null);
  assert.equal((await call(s, 'POST', LUXUS, { edit: { id, trade: null } })).body.lesson.trade, null); assert.equal((await call(s, 'POST', LUXUS, { edit: { id, note: 'kept' } })).body.lesson.trade, null);
});

test('the conversation: the desk answers, the teacher says right or not right and why, the desk answers again', async () => {
  const s = mk(), a = await call(s, 'POST', LUXUS, { add: { title: '10 Nov sell', caption: 'level', image: url('image/png', PNG) } }), id = a.body.lesson.id;
  assert.match((await call(s, 'POST', LUXUS, { say: { id, verdict: 'right' } })).body.error, /has not answered/); assert.equal((await call(s, 'POST', LUXUS, { say: { id } })).code, 400);
  const pre = await call(s, 'POST', LUXUS, { say: { id, text: 'Look at the H4 first.' } }); assert.deepEqual([pre.body.lesson.thread.length, pre.body.lesson.state], [1, 'new']);
  await call(s, 'POST', null, { reply: { id, text: 'The VR is from the low up to the high.' } }, key());
  assert.match((await call(s, 'POST', LUXUS, { say: { id, verdict: 'wrong' } })).body.error, /say what is not right/, '"not right" needs its why');
  const no = await call(s, 'POST', LUXUS, { say: { id, verdict: 'wrong', text: 'No. For a sell the VR starts at the high.' } });
  assert.deepEqual([no.body.lesson.state, no.body.lesson.thread[1].verdict, no.body.lesson.thread.at(-1).by], ['more', 'wrong', 'luxus']);
  const again = await call(s, 'POST', null, { reply: { id, text: 'For a sell the VR runs from the extreme high down to the last swing low before it.' } }, key()); assert.equal(again.body.lesson.state, 'read');
  const yes = await call(s, 'POST', LUXUS, { say: { id, verdict: 'right', text: 'Yes.' } }); assert.deepEqual([yes.body.lesson.state, yes.body.lesson.thread.at(-2).verdict], ['agreed', 'right']);
  assert.equal((await call(s, 'POST', LUXUS, { say: { id, text: 'One more thing: the stop goes above the VR.' } })).body.lesson.state, 'more', 'later words reopen the lesson');
  // only the lesson's teacher or the owner talks in it; a reader cannot
  assert.equal((await call(s, 'POST', { u: 'mira', name: 'Mira', role: 'viewer', mosha: 'teach' }, { say: { id, text: 'x' } })).code, 403); assert.equal((await call(s, 'POST', FRED, { say: { id, text: 'x' } })).code, 403); assert.equal((await call(s, 'POST', OWNER, { say: { id, text: 'The owner adds a word.' } })).code, 403, 'only the teacher talks back'); assert.equal((await call(s, 'POST', OWNER, { say: { id, verdict: 'right' } })).code, 403); assert.equal((await call(s, 'POST', OWNER, { learn: { kind: 'rule', text: 'A rule of the owner.' } })).code, 403); assert.equal((await call(s, 'POST', OWNER, { book: { id: 'seed-01', confirm: true } })).code, 403, 'only the teacher decides the book');
  assert.equal((await call(s, 'POST', LUXUS, { say: { id: '20260101000000000abcd', text: 'x' } })).code, 404);
  // the score: judged on the desk's FIRST answer to each lesson
  const b = await call(s, 'POST', LUXUS, { add: { title: 'second', note: 'words' } }); await call(s, 'POST', null, { reply: { id: b.body.lesson.id, text: 'Understood as …' } }, key()); await call(s, 'POST', LUXUS, { say: { id: b.body.lesson.id, verdict: 'right' } });
  const sc = (await call(s, 'GET', LUXUS)).body.score; assert.deepEqual([sc.lessons, sc.judged, sc.right, sc.agreed, sc.waiting], [2, 2, 1, 1, 1]);
  // an older stored lesson with a single reply still reads as a conversation
  const old = mk(); old.seed([{ id: '20261110160000000abcd', by: 'luxus', name: 'Luxus', at: '2026-11-10T16:00:00.000Z', title: 'old', note: '', shots: [], reply: { text: 'first reading', at: '2026-11-10T16:05:00.000Z', shots: 0 } }]);
  const og = (await call(old, 'GET', LUXUS)).body.lessons[0]; assert.deepEqual([og.thread.length, og.thread[0].text, og.state, og.trade, og.chart], [1, 'first reading', 'read', null, null]);
});

test('the book: the desk proposes, only a teacher confirms, corrects or erases; a taught line is the teacher\'s word', async () => {
  const s = mk(), g = (await call(s, 'GET', LUXUS)).body;
  assert.equal(g.book.length, 24); assert.ok(g.book.every((b) => b.status === 'proposed' && b.by === 'assistant' && /^(seed|sop)-\d\d$/.test(b.id)), 'what the desk starts with is its own reading, never the teacher\'s'); assert.equal(s.book(), null, 'reading stores nothing');
  assert.deepEqual([g.score.book, g.score.taught, g.score.proposed], [24, 0, 24]); assert.ok(L.SEED.some((b) => /Every trade has a stop/.test(b.text)));
  const ok = await call(s, 'POST', LUXUS, { book: { id: 'seed-02', confirm: true } }); assert.equal(ok.body.book.find((b) => b.id === 'seed-02').status, 'confirmed'); assert.equal(s.book().length, 24, 'the first change stores the whole book');
  const fix = await call(s, 'POST', LUXUS, { book: { id: 'seed-03', text: 'VR: from the high to the last low before it, on M5 only.' } }), f3 = fix.body.book.find((b) => b.id === 'seed-03');
  assert.deepEqual([f3.status, f3.text, /^VR \(the "5 mn" box/.test(f3.was), f3.eby], ['corrected', 'VR: from the high to the last low before it, on M5 only.', true, 'luxus']);
  const fix2 = await call(s, 'POST', LUXUS, { book: { id: 'seed-03', text: 'VR: from the high to the last low before it.' } }); assert.match(fix2.body.book.find((b) => b.id === 'seed-03').was, /^VR \(the "5 mn" box/, 'the desk\'s first wording stays on record');
  assert.equal((await call(s, 'POST', LUXUS, { book: { id: 'seed-04', remove: true } })).body.book.length, 23); assert.equal((await call(s, 'POST', LUXUS, { book: { id: 'seed-04', confirm: true } })).code, 404);
  assert.equal((await call(s, 'POST', LUXUS, { book: { id: 'seed-05' } })).code, 400); assert.equal((await call(s, 'POST', LUXUS, { book: { id: '../x', confirm: true } })).code, 404); assert.equal((await call(s, 'POST', LUXUS, { book: { id: 'seed-05', text: ' ' } })).code, 400);
  // a line taught directly is confirmed at once; the assistant's line is only proposed, and it cannot touch any line
  const t = await call(s, 'POST', LUXUS, { learn: { kind: 'rule', text: 'Never sell before the M5 CF closes.' } }); assert.deepEqual([t.body.item.status, t.body.item.by, t.body.book.length], ['confirmed', 'luxus', 24]);
  const les = await call(s, 'POST', LUXUS, { add: { title: 'x', note: 'y' } });
  const p = await call(s, 'POST', null, { learn: { kind: 'avoid', text: 'Do not trade the first candle after the sweep.', from: [les.body.lesson.id, '20260101000000000zzzz', 'x'] } }, key()); assert.deepEqual([p.body.item.status, p.body.item.by, p.body.item.from], ['proposed', 'assistant', [les.body.lesson.id]]);
  assert.equal((await call(s, 'POST', null, { learn: { kind: 'avoid', text: 'do not trade the first candle after the sweep.' } }, key())).code, 409, 'the same line twice is refused');
  assert.equal((await call(s, 'POST', null, { learn: { kind: 'law', text: 'something' } }, key())).code, 400); assert.equal((await call(s, 'POST', null, { learn: { kind: 'rule', text: 'ab' } }, key())).code, 400);
  for (const body of [{ book: { id: t.body.item.id, text: 'changed by the key' } }, { book: { id: t.body.item.id, remove: true } }, { book: { id: p.body.item.id, confirm: true } }]) assert.equal((await call(s, 'POST', null, body, key())).code, 403);
  assert.equal(s.book().find((b) => b.id === t.body.item.id).text, 'Never sell before the M5 CF closes.');
  for (const who of [FRED, CARLOS]) { assert.ok([403].includes((await call(s, 'POST', who, { learn: { kind: 'rule', text: 'a reader teaches nothing' } })).code)); assert.equal((await call(s, 'POST', who, { book: { id: 'seed-01', remove: true } })).code, 403); }
  const sc = (await call(s, 'GET', FRED)).body.score; assert.deepEqual([sc.book, sc.taught, sc.proposed], [25, 3, 22]);
  // the reading script puts the teacher's word first and marks the rest as not confirmed
  const txt = TOOLS.bookText(s.book()); assert.ok(txt.indexOf('Never sell before the M5 CF closes.') < txt.indexOf('NOT confirmed')); assert.ok(txt.indexOf('Do not trade the first candle') > txt.indexOf('NOT confirmed')); assert.match(txt, /\(the desk had: VR \(the "5 mn" box/);
});

test('the desk\'s reading on the chart: checked marks and steps, a position only with its stop, and the replay opens it', async () => {
  const s = mk(), t0 = Date.UTC(2026, 10, 2, 1, 0) / 1000, T = { side: 'sell', entry: 3908.27, stop: 3916.1, target: 3878.42, at: t0 + 6 * 3600, market: 'xau' };
  const a = await call(s, 'POST', LUXUS, { add: { title: '2 Nov sell', caption: 'M30 sweep high', image: url('image/png', PNG), trade: T } }), id = a.body.lesson.id;
  const C = { market: 'xau', base: '5m', from: t0, to: t0 + 10 * 3600, side: 'sell', entry: 3908.27, stop: 3916.1, target: 3878.42, fillFrom: t0 + 6 * 3600,
    marks: [{ kind: 'level', label: 'M30 high 3915.2', p: 3915.2, a: t0, b: t0 + 4 * 3600 }, { kind: 'vr', label: 'M5 VR', top: 3919.51, bot: 3906.5, a: t0 + 4 * 3600, b: t0 + 6 * 3600, at: t0 + 4.5 * 3600, junk: '<script>' }],
    steps: [{ t: t0, text: 'An M30 high stands at 3915.2.' }, { t: t0 + 4.5 * 3600, text: 'The M5 VR.' }, { t: 'fill', text: 'Entry after the BO sell.' }, { t: 'exit', text: 'Closed.' }], evil: 'x' };
  const r = await call(s, 'POST', null, { reply: { id, text: 'A sell after a sweep.', chart: C } }, key()); assert.equal(r.code, 200); const ch = r.body.lesson.chart;
  assert.deepEqual(Object.keys(ch), ['market', 'base', 'from', 'to', 'side', 'entry', 'stop', 'target', 'fillFrom', 'marks', 'steps', 'at'], 'only known fields are kept'); assert.deepEqual(Object.keys(ch.marks[1]), ['kind', 'label', 'a', 'b', 'at', 'top', 'bot']); assert.equal(ch.steps.length, 4);
  const bad = (o, re) => { const x = L.chartOf({ ...C, ...o }, { trade: T }, NOW); assert.ok(x.error, JSON.stringify(o).slice(0, 60)); if (re) assert.match(x.error, re); };
  bad({ stop: 3900 }, /stop above the entry/); bad({ stop: '' }, /needs a stop/); bad({ fillFrom: t0 - 5 }, /looked for from/); bad({ to: t0 + 4901 * 300 }, /too long/); bad({ from: 0 }, /window/); bad({ marks: 'x' }); bad({ marks: Array(17).fill(C.marks[0]) }, /16 marks/);
  bad({ marks: [{ ...C.marks[0], kind: 'arrow' }] }); bad({ marks: [{ ...C.marks[0], p: -1 }] }, /no price/); bad({ marks: [{ ...C.marks[1], top: 3900 }] }, /top above/); bad({ marks: [{ ...C.marks[0], b: t0 + 99 * 3600 }] }, /inside the window/); bad({ marks: [{ ...C.marks[1], at: t0 }] });
  bad({ steps: [] }, /1 to 14/); bad({ steps: [{ t: t0 + 3600, text: 'b' }, { t: t0, text: 'a' }] }, /time order/); bad({ steps: [{ t: t0, text: '' }] }, /words/); bad({ steps: Array(15).fill({ t: t0, text: 'x' }) });
  assert.match(L.chartOf({ ...C, side: undefined, entry: undefined, stop: undefined, target: undefined, fillFrom: undefined }, {}, NOW).error, /needs a position/, 'no fill step without a position');
  const marksOnly = L.chartOf({ from: t0, to: t0 + 3600 * 5, marks: [C.marks[0]], steps: [C.steps[0]] }, {}, NOW).chart; assert.deepEqual([marksOnly.entry, marksOnly.stop, marksOnly.market, marksOnly.base], [null, null, 'xau', '5m']);
  assert.equal((await call(s, 'POST', null, { reply: { id, text: 'again', chart: { ...C, stop: 3900 } } }, key())).code, 400); assert.equal(s.peek()[0].thread.length, 1, 'a refused chart stores no answer');
  assert.equal((await call(s, 'POST', null, { reply: { id, text: 'words only this time' } }, key())).body.lesson.chart.entry, 3908.27, 'an answer without a chart keeps the last one');
  // the replay: the desk's reading when there is one, else the teacher's levels, else nothing
  const sp = RP.specOfLesson(r.body.lesson, NOW / 1000); assert.deepEqual([sp.id, sp.lesson, sp.title, sp.entry, sp.stop, sp.base, sp.marks.length, sp.steps.length, sp.h4off], ['lesson-' + id, true, '2 Nov sell', 3908.27, 3916.1, '5m', 2, 4, 7200]); assert.deepEqual(RP.tfsOf(sp), [300, 900, 3600]);
  const lv = RP.specOfLesson({ id: 'x', title: 'levels only', trade: T, chart: null }, NOW / 1000); assert.deepEqual([lv.entry, lv.stop, lv.target, lv.marks.length, lv.lesson, lv.label], [3908.27, 3916.1, 3878.42, 0, true, 'The levels of this lesson']); assert.equal(RP.specOfLesson({ id: 'y', title: 'words', trade: null, chart: null }, NOW / 1000), null);
  assert.equal(RP.usSummer(Date.UTC(2026, 9, 28) / 1000), true); assert.equal(RP.usSummer(Date.UTC(2026, 10, 2) / 1000), false); assert.equal(RP.usSummer(Date.UTC(2026, 2, 7) / 1000), false); assert.equal(RP.usSummer(Date.UTC(2026, 2, 9) / 1000), true);
  assert.match(rd('../assets/mosha-replay.js'), /root\.msMoshaReplayLesson = function/); assert.match(JS, /root\.msMoshaReplayLesson\(Lc\)/);
  // what the assistant gets to read: the levels, every caption, the whole conversation with the teacher's marks
  const txt = TOOLS.lessonText((await call(s, 'GET', LUXUS)).body.lessons[0]); assert.match(txt, /Levels: sell 3908\.27, stop 3916\.1, target 3878\.42/); assert.match(txt, /Picture 1: M30 sweep high/); assert.match(txt, /THE DESK: words only this time/);
  assert.equal(TOOLS.waiting({ state: 'new' }), true); assert.equal(TOOLS.waiting({ state: 'more' }), true); assert.equal(TOOLS.waiting({ state: 'read' }), false); assert.equal(TOOLS.waiting({ state: 'agreed' }), false);
});

test('backtest with him: a trade taken in a ChronosTrade replay goes to the desk with its levels, its exit and the chart', async () => {
  const BT = rd('../backtest.html'), s = mk(), at = Date.UTC(2026, 10, 2, 7, 0) / 1000;
  const T = { market: 'nas100', side: 'buy', at, entry: 25010.5, stop: 24980.5, target: 25070.5, exit: 25070.5, exitAt: at + 5400, tf: '5m', src: 'replay' };
  const a = await call(s, 'POST', LUXUS, { add: { title: '2026-11-02 buy, Nasdaq 100 (replay)', note: 'Sweep of the Asia low, then the M5 CF.', caption: 'ChronosTrade replay', image: url('image/jpeg', JPG), trade: T } });
  assert.equal(a.code, 200); assert.deepEqual(noStamp(a.body.lesson.trade), { market: 'nas100', side: 'buy', at, entry: 25010.5, stop: 24980.5, target: 25070.5, exit: 25070.5, exitAt: at + 5400, R: 2, tf: '5m', src: 'replay' }, 'R is worked out on the server');
  assert.equal(L.tradeOf({ ...T, exit: 24980.5 }, NOW).trade.R, -1); assert.equal(L.tradeOf({ ...T, side: 'sell', stop: 25040.5, target: 24950.5, exit: 24995.5 }, NOW).trade.R, 0.5);
  assert.match(L.tradeOf({ ...T, market: 'doge' }, NOW).error, /does not know that market/); assert.match(L.tradeOf({ ...T, exitAt: at - 60 }, NOW).error, /exit needs/); assert.match(L.tradeOf({ ...T, exit: 'x' }, NOW).error, /exit needs/);
  assert.match(L.tradeOf({ ...T, stop: 25010.5 }, NOW).error, /stop below the entry/, 'a stop moved to the entry is not a stop to learn: the page sends the one the trade was opened with');
  assert.deepEqual(Object.keys(L.tradeOf({ ...T, tf: '3d', src: 'x', exit: '', junk: 1 }, NOW).trade), ['market', 'side', 'at', 'entry', 'stop', 'target']);
  // the desk's chart shows how it ended
  const sp = RP.specOfLesson(a.body.lesson, NOW / 1000); assert.deepEqual([sp.market, sp.entry, sp.stop, sp.exit, sp.label, sp.yours], ['nas100', 25010.5, 24980.5, { p: 25070.5, t: at + 5400 }, 'A trade from a ChronosTrade replay', '+2.00R, closed at 25070.5']);
  assert.match(TOOLS.lessonText(a.body.lesson), /Levels: buy 25010\.5, stop 24980\.5, target 25070\.5, nas100 5m, entry at 2026-11-02T07:00:00\.000Z, closed 25070\.5 at 2026-11-02T08:30:00\.000Z = \+2R  \(taken in a ChronosTrade replay: practice on past candles, not a live trade\)/);
  // ChronosTrade: the button and the send, for a member who may teach; the server decides again
  assert.match(BT, /const TEACH = me\.u === 'luxus' && \(\(me\.perms && \(me\.perms\.mosha === false \|\| me\.perms\.mosha === 'read' \|\| me\.perms\.mosha === 'teach'\) \? me\.perms\.mosha : me\.mosha\) === 'teach'\);/);
  assert.match(BT, /\$\{TEACH \? `<button class="shot-add tch/); assert.match(BT, /data-teach="\$\{t\.id\}"/); assert.match(BT, /\$\('tch-btn'\)\.hidden = !TEACH;/); assert.match(BT, /<dialog id="teachd" class="hkd teachd"/); assert.match(BT, /id="tch-btn"[^>]* hidden>/);
  assert.match(BT, /const stop0 = \(t\) => \(t\.r0 > 0 \? \+\(t\.side === 'buy' \? t\.entry - t\.r0 : t\.entry \+ t\.r0\)/, 'the stop the trade was opened with');
  assert.match(BT, /trade: \{ market: S\.sym, side: t\.side, at: t\.openedAt, entry: t\.entry, stop: stop0\(t\), target: t\.target == null \? '' : t\.target, exit: t\.exit, exitAt: t\.closedAt, tf: S\.tf, src: 'replay' \}/);
  assert.match(BT, /fetch\('\/api\/mosha-lessons', \{ method: 'POST', credentials: 'same-origin'/); assert.match(BT, /ML\('Sent to the Mosha desk: \{title\}\. The desk will write back what it understood\.', \{ title: esc\(j\.lesson\.title \|\| title\) \}\)/, 'what the member typed is escaped in the toast');
  assert.equal([...BT.matchAll(/fetch\('\/api\/mosha-lessons'/g)].length, 2, 'one send, and one read of the answers that wait'); assert.ok(PAGE.includes('<a class="ms-tbtn" href="/backtest" data-tr>Backtest and teach in ChronosTrade</a>'));
  // every market ChronosTrade replays is one the desk knows
  const mk2 = [...BT.match(/const MARKETS = \[(.+?)\];/)[1].matchAll(/\['([a-z0-9]+)'/g)].map((m) => m[1]); assert.ok(mk2.length >= 16); for (const m of mk2) assert.ok(!L.tradeOf({ ...T, market: m }, NOW).error, m);
});

test('easier for the teacher: no name needed, his turn said at the top, captions to tap, the trade taught as it closes', async () => {
  const s = mk();
  // a lesson needs no name: the desk names it from the caption, else from the first words
  const w = await call(s, 'POST', LUXUS, { add: { note: 'Never sell before the M5 CF closes. Wait for the close out of the VR.' } }); assert.equal(w.code, 200); assert.equal(w.body.lesson.title, 'Never sell before the M5 CF closes');
  const p1 = await call(s, 'POST', LUXUS, { add: { image: url('image/jpeg', JPG), caption: 'M30 sweep high' } }); assert.equal(p1.body.lesson.title, 'M30 sweep high');
  const p2 = await call(s, 'POST', LUXUS, { add: { image: url('image/png', PNG) } }); assert.equal(p2.body.lesson.title, 'A trade');
  assert.equal((await call(s, 'POST', LUXUS, { add: { title: 'Only a name' } })).code, 400, 'words teach, a name alone does not');
  assert.equal(L.nameOf('2 Nov sell', 'M5 vr', 'x'), '2 Nov sell'); const long = L.nameOf('', '', 'A very long first sentence that keeps going on and on about the sweep of the high and the range under it'); assert.ok(long.length <= 61 && long.endsWith('…') && !/\s…$/.test(long));
  // what waits on him: the desk's answers to his own lessons and the unconfirmed lines of the book
  await call(s, 'POST', null, { reply: { id: w.body.lesson.id, text: 'Understood: no sell before the CF candle closes.' } }, key());
  const g = (await call(s, 'GET', LUXUS)).body, td = TEACH.todo(g.lessons, g.book, 'luxus', true);
  assert.deepEqual(td.judge, [w.body.lesson.id]); assert.equal(td.book, L.SEED.length + L.SOP.length); assert.equal(td.waiting, 2, 'his two pictures');
  assert.equal(TEACH.todo(g.lessons, g.book, 'carlos', true).waiting, 0, 'another member\'s lessons are not his'); assert.deepEqual(TEACH.todo(g.lessons, g.book, 'fred', false), { judge: [], turn: [], ask: 0, book: 0, waiting: 0 }, 'a reader has no turn');
  assert.deepEqual(Object.keys(TEACH.FLT), ['all', 'turn', 'wait', 'done']); assert.deepEqual([TEACH.filterLessons(g.lessons, 'all').length, TEACH.filterLessons(g.lessons, 'turn').length, TEACH.filterLessons(g.lessons, 'wait').length, TEACH.filterLessons(g.lessons, 'done').length], [3, 1, 2, 0]);
  await call(s, 'POST', LUXUS, { say: { id: w.body.lesson.id, verdict: 'right' } }); assert.equal(TEACH.filterLessons((await call(s, 'GET', LUXUS)).body.lessons, 'done').length, 1);
  // captions to tap: his own first, then the usual ones; a replay's automatic caption is not one of his
  const ideas = TEACH.captionIdeas([{ by: 'luxus', shots: [{ caption: 'Janda' }, { caption: 'm5 vr' }, { caption: 'M5 vr, Janda' }, { caption: 'ChronosTrade replay · Gold 5m' }] }, { by: 'owner', shots: [{ caption: 'Mine' }] }], 'luxus');
  assert.deepEqual(ideas.slice(0, 2), ['Janda', 'm5 vr'], 'a caption made of two taps counts as its two parts'); assert.equal(ideas.length, 8); assert.ok(!ideas.includes('Mine') && !ideas.some((c) => /ChronosTrade/.test(c)) && ideas.filter((c) => c.toLowerCase() === 'm5 vr').length === 1);
  assert.equal(TEACH.addCaption('', 'M5 vr'), 'M5 vr'); assert.equal(TEACH.addCaption('M30 sweep high', 'M5 vr'), 'M30 sweep high, M5 vr'); assert.equal(TEACH.addCaption('m5 vr', 'M5 vr'), 'm5 vr');
  // the desk: pictures and words first, everything else folded; the strip, the filters, drop and paste anywhere, a kept draft
  const form = PAGE.slice(PAGE.indexOf('<form id="mo-t-form"'), PAGE.indexOf('</form>', PAGE.indexOf('<form id="mo-t-form"')));
  assert.ok(form.indexOf('id="mo-t-drop"') < form.indexOf('name="note"') && form.indexOf('name="note"') < form.indexOf('<details class="mo-tc-lv" id="mo-t-more">') && form.indexOf('id="mo-t-more"') < form.indexOf('name="title"'), 'pictures, then words, then the fold with the name and the levels');
  for (const id of ['mo-todo', 'mo-t-to', 'mo-t-new', 'mo-t-more', 'mo-l-flt']) assert.ok(PAGE.includes(`id="${id}"`), id);
  assert.ok(!/Name the trade first/.test(JS)); assert.match(JS, /data-todo="judge"/); assert.match(JS, /data-todo="book"/); assert.match(JS, /document\.addEventListener\('paste'/); assert.match(JS, /view_\.addEventListener\('drop'/);
  assert.match(JS, /localStorage\.setItem\(DKEY\(\)/); assert.match(JS, /dropDraft\(\)/); assert.match(JS, /verdict: 'wrong', text: v/, 'not right is typed under the answer, no dialog'); assert.ok(!/title: 'Not right'/.test(JS));
  assert.match(JS, /ev\.ctrlKey \|\| ev\.metaKey/); assert.match(PAGE, /#v-mosha #mo-todo \{ order: -6; \}/);
  // ChronosTrade: the chip after a close, T, the count of answers that wait
  const BT = rd('../backtest.html'); for (const id of ['tchip', 'tchip-go', 'tchip-x', 'tch-n', 'hk-teach']) assert.ok(BT.includes(`id="${id}"`), id);
  assert.match(BT, /function teachNow\(\) \{ if \(!TEACH \|\|/); assert.match(BT, /\(e\.key === 't' \|\| e\.key === 'T'\)/); assert.match(BT, /l\.state === 'read' && \(me\.role === 'owner' \|\| l\.by === me\.u\)/);
  assert.match(BT, /if \(TEACH\) \{ setInterval\(teachSync, 600\)/, 'nothing runs for a member who may not teach'); assert.ok(!/Name it first/.test(BT));
});

test('the tutorial: five steps in the teacher\'s order, ticked from what he has really done, and brought back on request', async () => {
  const s = mk(), g0 = TEACH.guide([], L.SEED.map((b) => ({ ...b, status: 'proposed' })), 'luxus');
  assert.deepEqual(TEACH.STEPS.map((x) => x.k), ['send', 'wait', 'judge', 'book', 'replay']); assert.deepEqual([g0.done, g0.of, g0.next], [0, 5, 'send'], 'a new teacher starts by sending');
  for (const st of TEACH.STEPS) { assert.ok(st.t.length <= 40 && st.p.length >= 80 && st.p.length <= 320, st.k); assert.ok(!/\b(edge|profit|win rate|guarantee)/i.test(st.p), 'a tutorial, not a promise'); }
  const a = await call(s, 'POST', LUXUS, { add: { note: 'Never sell before the M5 CF closes.' } }), id = a.body.lesson.id;
  let v = (await call(s, 'GET', LUXUS)).body, g = TEACH.guide(v.lessons, v.book, 'luxus'); assert.deepEqual(g.steps.filter((x) => x.done).map((x) => x.k), ['send']); assert.equal(g.next, 'book', 'while the desk reads, the book is his to check');
  await call(s, 'POST', null, { reply: { id, text: 'No sell before the CF candle closes.' } }, key());
  v = (await call(s, 'GET', LUXUS)).body; g = TEACH.guide(v.lessons, v.book, 'luxus'); assert.deepEqual(g.steps.filter((x) => x.done).map((x) => x.k), ['send', 'wait']); assert.equal(g.next, 'judge');
  await call(s, 'POST', LUXUS, { say: { id, verdict: 'right' } }); await call(s, 'POST', LUXUS, { book: { id: v.book[0].id, confirm: true } });
  const at = Date.UTC(2026, 10, 2, 7, 0) / 1000; await call(s, 'POST', LUXUS, { add: { note: 'From the replay.', trade: { market: 'xau', side: 'sell', at, entry: 3908.27, stop: 3916.1, target: 3878.42, exit: 3916.1, exitAt: at + 900, tf: '5m', src: 'replay' } } });
  v = (await call(s, 'GET', LUXUS)).body; g = TEACH.guide(v.lessons, v.book, 'luxus'); assert.deepEqual([g.done, g.next], [5, null], 'every step done');
  assert.equal(TEACH.guide(v.lessons, v.book, 'carlos').steps[0].done, false, 'another member\'s lessons are not his steps'); assert.equal(TEACH.guide(v.lessons, v.book, 'owner').done, 5);
  // the page: the card comes first for a teacher, hides on request (kept per account), and "How to teach" brings it back
  assert.ok(PAGE.includes('<section class="card mo-wide mo-guide" id="mo-guide" aria-label="How to teach the desk" data-tr-aria hidden></section>')); assert.ok(PAGE.includes('id="mo-guide-open" data-tr>How to teach</button>')); assert.match(PAGE, /#v-mosha #mo-guide \{ order: -5; \}/);
  assert.match(JS, /if \(!T\.canTeach \|\| !T\.lessons\) \{ box\.hidden = true; return; \}/, 'never for a reader'); assert.match(JS, /T\.who !== 'owner' && !hid && g\.done < g\.of/); assert.match(JS, /localStorage\.setItem\(GKEY\(\), 'hide'\)/); assert.match(JS, /data-g-go="/); assert.match(JS, /role="progressbar"/);
  const BT = rd('../backtest.html'); assert.match(BT, /'btLab:teachTip:' \+ me\.u/, 'the hint in ChronosTrade is shown once'); assert.match(BT, /const t = me\.role === 'owner' \? null : lastNew\(\)/);
});

test('the key the assistant sets for itself: the same narrow door, and the same switch shuts it', async () => {
  const s = mk(), OWN = 'k'.repeat(40), env = { ...ENV, MOSHA_ASSISTANT_KEY: OWN }, hdr = (k) => ({ authorization: `Bearer ${k}` });
  const go = async (e, method, body, k) => { const out = {}; const res = { setHeader() {}, status: (c) => { out.code = c; return res; }, json: (b) => { out.body = b; return out; }, send: () => out };
    await L.handle({ method, body, query: {}, headers: hdr(k) }, res, { env: e, store: s, who: async () => null, sameOrigin: () => true, now: NOW + 1000 * ++tick }); return out; };
  const a = await call(s, 'POST', LUXUS, { add: { note: 'Never sell before the M5 CF closes.' } }), id = a.body.lesson.id;
  assert.equal(L.ownKey(env), OWN); assert.equal(L.ownKey(ENV), null); assert.equal(L.ownKey({ ...ENV, MOSHA_ASSISTANT_KEY: 'short' }), null, 'a short key does not count'); assert.equal(L.ownKey({ ...ENV, MOSHA_ASSISTANT_KEY: 'x y'.repeat(20) }), null);
  assert.equal((await go(env, 'GET', null, OWN)).code, 200); assert.equal((await go(env, 'GET', null, L.readerKey(ENV))).code, 200, 'the owner\'s own key still works');
  assert.equal((await go(ENV, 'GET', null, OWN)).code, 401, 'without the setting it opens nothing'); assert.equal((await go(env, 'GET', null, OWN + 'x')).code, 401);
  assert.equal((await go(env, 'POST', { reply: { id, text: 'No sell before the CF candle closes.' } }, OWN)).code, 200); assert.equal((await go(env, 'POST', { learn: { kind: 'avoid', text: 'Selling before the M5 CF closes.' } }, OWN)).body.item.status, 'proposed');
  for (const body of [{ add: { note: 'a lesson of its own' } }, { remove: { id } }, { book: { id: 'seed-01', confirm: true } }, { say: { id, verdict: 'right' } }, { edit: { id, note: 'changed' } }]) assert.ok((await go(env, 'POST', body, OWN)).code >= 400, 'it cannot ' + Object.keys(body)[0]);
  assert.equal((await go({ ...env, MOSHA_READER: 'off' }, 'GET', null, OWN)).code, 401, 'the off switch shuts both keys');
});


test('the desk\'s questions: asked under its answer, answered by the teacher with one tap or a few words, read back by the desk', async () => {
  const s = mk(), a = await call(s, 'POST', LUXUS, { add: { title: '11 Nov buy', note: 'M5 vr bo buy formed', image: url('image/png', PNG) } }), id = a.body.lesson.id;
  // the shape of a question list
  assert.match(L.askOf([]).error, /1 to 6/); assert.match(L.askOf(Array(7).fill('Is it so?')).error, /1 to 6/); assert.match(L.askOf(['ok?']).error, /needs its words/); assert.match(L.askOf('Is it so?').error, /1 to 6/);
  assert.deepEqual(L.askOf(['Where does the VR start?', { q: 'Is the stop under the zone?', yn: true }]).ask, [{ q: 'Where does the VR start?', yn: false, a: null, aat: null }, { q: 'Is the stop under the zone?', yn: true, a: null, aat: null }]);
  // questions alone need an answer to sit under; only the desk (or the owner) asks
  assert.match((await call(s, 'POST', null, { reply: { id, ask: ['Is the stop under the zone?'] } }, key())).body.error, /has not answered/);
  assert.equal((await call(s, 'POST', LUXUS, { reply: { id, text: 'x', ask: ['Is it so?'] } })).code, 403);
  assert.equal((await call(s, 'POST', null, { reply: { id, text: 'The buy is from 4,025.49.', ask: 'no list' } }, key())).code, 400, 'a bad list refuses the whole answer');
  assert.equal((await call(s, 'GET', LUXUS)).body.lessons[0].state, 'new');
  const r = await call(s, 'POST', null, { reply: { id, text: 'The buy is from 4,025.49 with the stop at 4,018.82.', ask: [{ q: 'Is the stop under the zone of the BO buy?', yn: true }, 'Where does the M5 VR start?'] } }, key());
  assert.equal(r.code, 200); assert.deepEqual(r.body.lesson.thread.at(-1).ask, [{ q: 'Is the stop under the zone of the BO buy?', yn: true, a: null, aat: null }, { q: 'Where does the M5 VR start?', yn: false, a: null, aat: null }]); assert.equal(r.body.lesson.state, 'read');
  // the questions can be replaced while nothing is answered
  const r2 = await call(s, 'POST', null, { reply: { id, ask: [{ q: 'Is the stop under the zone of the BO buy?', yn: true }, 'Where does the M5 VR of this buy start?', { q: 'Is the third box a planned sell?', yn: true }] } }, key());
  assert.deepEqual([r2.code, r2.body.lesson.thread.length, r2.body.lesson.thread.at(-1).ask.length], [200, 1, 3], 'no new message: the questions sit under the last answer');
  // the teacher answers: only his own lesson, only a question that exists, never empty; the key cannot answer for him
  assert.equal((await call(s, 'POST', null, { say: { id, answers: [{ i: 0, a: 'yes' }] } }, key())).code, 403);
  assert.equal((await call(s, 'POST', OWNER, { say: { id, answers: [{ i: 0, a: 'yes' }] } })).code, 403); assert.equal((await call(s, 'POST', FRED, { say: { id, answers: [{ i: 0, a: 'yes' }] } })).code, 403);
  for (const bad of [[{ i: 3, a: 'yes' }], [{ i: -1, a: 'yes' }], [{ i: 0.5, a: 'yes' }], [{ i: 0, a: ' ' }], [], 'yes', [null]]) assert.equal((await call(s, 'POST', LUXUS, { say: { id, answers: bad } })).code, 400, JSON.stringify(bad));
  const y = await call(s, 'POST', LUXUS, { say: { id, answers: [{ i: 0, a: 'YES' }] } }); assert.equal(y.code, 200);
  assert.deepEqual([y.body.lesson.thread.at(-1).ask[0].a, y.body.lesson.thread.at(-1).ask[1].a, y.body.lesson.thread.length, y.body.lesson.state], ['yes', null, 1, 'more'], 'an answer is not a new message; the desk now owes a reading');
  assert.equal(TEACH.stateOf(y.body.lesson), 'more', 'the page agrees');
  const w = await call(s, 'POST', LUXUS, { say: { id, answers: [{ i: 1, a: 'From the low 4,014 up to the last swing high before it.' }, { i: 0, a: 'no' }] } });
  assert.deepEqual(w.body.lesson.thread.at(-1).ask.map((x) => x.a), ['no', 'From the low 4,014 up to the last swing high before it.', null], 'an answer can be changed, several can come at once');
  assert.match((await call(s, 'POST', null, { reply: { id, ask: ['Another question?'] } }, key())).body.error, /already answered/, 'answered questions are never replaced');
  // he may still say "right" after answering; answers given with or before "right" do not reopen the lesson, later ones do
  const ok = await call(s, 'POST', LUXUS, { say: { id, verdict: 'right', answers: [{ i: 2, a: 'yes' }] } }); assert.deepEqual([ok.body.lesson.state, TEACH.stateOf(ok.body.lesson)], ['agreed', 'agreed']);
  const late = await call(s, 'POST', LUXUS, { say: { id, answers: [{ i: 2, a: 'no' }] } }); assert.deepEqual([late.body.lesson.state, TEACH.stateOf(late.body.lesson)], ['more', 'more']);
  // the desk reads the answers back, each beside its question; a new answer starts clean
  const txt = TOOLS.lessonText(late.body.lesson);
  assert.match(txt, /Question 1 \(yes \/ no\): Is the stop under the zone of the BO buy\?\n\s+-> THE TEACHER ANSWERED: no/); assert.match(txt, /Question 2: Where does the M5 VR of this buy start\?\n\s+-> THE TEACHER ANSWERED: From the low 4,014/);
  const next = await call(s, 'POST', null, { reply: { id, text: 'So the stop is not under the zone, and the VR runs from the low 4,014 up to the last swing high before it.' } }, key());
  assert.deepEqual([next.body.lesson.state, next.body.lesson.thread.at(-1).ask], ['read', undefined]); assert.equal(next.body.lesson.thread[0].ask.length, 3, 'the earlier questions and answers stay in the conversation');
  assert.match((await call(s, 'POST', LUXUS, { say: { id, answers: [{ i: 0, a: 'yes' }] } })).body.error, /asked nothing/, 'only the last answer\'s questions are open');
  // same rule on the server and on the page, with and without "right"
  const D = (o) => ({ by: 'assistant', at: '2026-11-11T10:00:00.000Z', text: 'x', shots: 0, ...o }), Q = (a, aat) => ({ q: 'Is it so?', yn: true, a, aat });
  for (const [l, want] of [[{ shots: [], thread: [D({ ask: [Q(null, null)] })] }, 'read'], [{ shots: [], thread: [D({ ask: [Q('yes', '2026-11-11T11:00:00.000Z')] })] }, 'more'],
    [{ shots: [], thread: [D({ verdict: 'right', vat: '2026-11-11T11:00:00.000Z', ask: [Q('yes', '2026-11-11T11:00:00.000Z')] })] }, 'agreed'], [{ shots: [], thread: [D({ verdict: 'right', vat: '2026-11-11T11:00:00.000Z', ask: [Q('no', '2026-11-11T12:00:00.000Z')] })] }, 'more']])
    { assert.equal(L.stateOf(l), want); assert.equal(TEACH.stateOf(l), want, 'the server and the page agree'); }
  // the page: the questions under the desk's last answer with Yes / No and a field, in both languages; the script sends and attaches them
  for (const k of ['askHTML', 'data-qa="yes"', 'data-qa="no"', 'form class="mo-q-f"', 'data-qedit', 'answers: [{ i: +f.dataset.i, a: a }]', "L('The desk asks')", "L('Yes')", "L('No')"]) assert.ok(JS.includes(k), k);
  assert.match(PAGE, /#v-mosha \.mo-q \{/); assert.match(PAGE, /@media \(pointer: coarse\) \{ #v-mosha \.mo-q-f input, #v-mosha \.mo-q-f \.ms-tbtn \{ min-height: 44px; \}/);
  assert.match(TOOL, /cmd === 'ask' && a && b \? post\(\{ reply: \{ id: a, ask:/); assert.match(TOOL, /Array\.isArray\(j\)\) o\.ask = j; else o\.chart = j;/);
});

// 11 Nov 2026, the teacher's page polished: what is his to do is first, counted and answerable in place.
test('his turn is first and one tap away: the strip, the questions that are still his, feedback, errors that say what to do', async () => {
  const s = mk();
  const a = (await call(s, 'POST', LUXUS, { add: { note: 'Sell after the M30 sweep, M5 vr then cf.' } })).body.lesson.id, b = (await call(s, 'POST', LUXUS, { add: { note: 'H4 BO sell then pullback.' } })).body.lesson.id, c = (await call(s, 'POST', LUXUS, { add: { note: 'Not answered yet.' } })).body.lesson.id;
  await call(s, 'POST', null, { reply: { id: a, text: 'A sell after the sweep.', ask: [{ q: 'Does the VR start at the high?', yn: true }, 'Where is the stop?'] } }, key());
  await call(s, 'POST', null, { reply: { id: b, text: 'An H4 BO sell, then the pullback.' } }, key());
  let g = (await call(s, 'GET', LUXUS)).body, td = TEACH.todo(g.lessons, g.book, 'luxus', true); const by = (id) => g.lessons.find((l) => l.id === id);
  assert.deepEqual(td.turn, [a, b], 'the oldest answer first'); assert.equal(td.ask, 2); assert.equal(td.waiting, 1); assert.deepEqual(TEACH.turnOf(by(a)), { open: 2 }); assert.deepEqual(TEACH.turnOf(by(b)), { open: 0 }); assert.equal(TEACH.turnOf(by(c)), null);
  // one of two questions answered: the server calls the lesson "more", but the other question is still his, so it stays his turn
  await call(s, 'POST', LUXUS, { say: { id: a, answers: [{ i: 0, a: 'yes' }] } }); g = (await call(s, 'GET', LUXUS)).body; td = TEACH.todo(g.lessons, g.book, 'luxus', true);
  assert.equal(by(a).state, 'more'); assert.deepEqual(TEACH.turnOf(by(a)), { open: 1 }); assert.deepEqual(td.turn, [a, b]); assert.equal(td.ask, 1); assert.deepEqual(td.judge, [b], 'judge keeps its meaning: the answers nothing was said to'); assert.equal(td.waiting, 1);
  assert.deepEqual([TEACH.filterLessons(g.lessons, 'turn').length, TEACH.filterLessons(g.lessons, 'wait').length], [2, 1], 'the filter agrees with the strip');
  // the last question answered: now the desk owes a reading; words after an answer, a verdict or a new picture end his turn too
  await call(s, 'POST', LUXUS, { say: { id: a, answers: [{ i: 1, a: 'Above the high.' }] } }); g = (await call(s, 'GET', LUXUS)).body; assert.equal(TEACH.turnOf(by(a)), null); assert.deepEqual(TEACH.todo(g.lessons, g.book, 'luxus', true).turn, [b]);
  const D = (o) => ({ by: 'assistant', at: '2026-11-11T10:00:00.000Z', text: 'x', shots: 0, ...o }), Q = (x) => ({ q: 'Is it so?', yn: true, a: x, aat: x ? '2026-11-11T11:00:00.000Z' : null });
  assert.equal(TEACH.turnOf({ shots: [], thread: [D({ ask: [Q('yes'), Q(null)] }), { by: 'luxus', at: '2026-11-11T12:00:00.000Z', text: 'more words' }] }), null, 'he wrote after it: the desk reads');
  assert.equal(TEACH.turnOf({ shots: [{}], thread: [D({ ask: [Q(null)] })] }), null, 'a picture the desk has not seen'); assert.equal(TEACH.turnOf({ shots: [], thread: [D({ verdict: 'wrong', ask: [Q(null)] })] }), null); assert.equal(TEACH.turnOf({ shots: [], thread: [D({ verdict: 'right', vat: 'x' })] }), null);
  assert.deepEqual(TEACH.todo(g.lessons, g.book, 'fred', false).turn, [], 'a reader has no turn'); assert.deepEqual(TEACH.todo(g.lessons, g.book, 'owner', false).turn, []);
  // the page: the strip comes before the guide on his page, holds a live line for what just happened, and draws the first item with the lesson's own buttons
  assert.match(PAGE, /<div class="mo-todo mo-wide" id="mo-todo" hidden><p class="mo-td-flash" id="mo-td-flash" role="status" aria-live="polite" hidden><\/p><div class="mo-td-body" id="mo-td-body"><\/div><\/div>/);
  assert.match(PAGE, /#v-mosha #mo-guide \{ order: -5; \}/); assert.match(PAGE, /#v-mosha #mo-todo \{ order: -6; \}/); assert.match(PAGE, /#v-mosha\.mo-turn \.v-head \.ms-note\.mo-tch \{ display: none; \}/); assert.match(PAGE, /#v-mosha \.mo-td-item \.mo-l-judge \.ms-tbtn \{ min-height: 48px;/);
  const strip = JS.slice(JS.indexOf('function drawTodo(td)'), JS.indexOf('function firstLang()'));
  for (const k of ['qLi(l, open[0].x, open[0].i, true)', 'data-right="', 'data-wrong="', 'data-b-ok="', 'data-b-fix="', 'data-b-rm="', 'data-td-later="', 'data-todo="judge"', 'data-todo="book"', "L('Here is the next one.')", "L('Nothing waits on you.')", "L('{n} questions from the desk'"]) assert.ok(strip.includes(k), k);
  assert.match(JS, /\[card, strip\]\.forEach\(function \(el\) \{ if \(!el\) return; el\.addEventListener\('click', onClick\); el\.addEventListener\('input', onInput\); el\.addEventListener\('submit', onSubmit\); \}\)/, 'the same handlers in the lesson and in the strip');
  assert.match(JS, /book\.addEventListener\('click', onBook\); if \(strip\) strip\.addEventListener\('click', onBook\)/);
  // a tap is answered: the buttons rest while it travels, then the strip says what happened; a send that fails keeps the words
  for (const k of ["L('Marked right: the desk keeps it.')", "L('Answer sent.')", "L('Answer sent: the desk will read it and answer again.')", "L('Sent: the desk will read your correction and answer again.')", "L('Confirmed: this line is now your word.')", "strip.classList.toggle('mo-busy', !!T.acting)", 'if (!b || T.acting) return;', '.then(function () { delete T.sd[sid]; if (wrong) T.wrong = null; })']) assert.ok(JS.includes(k), k);
  assert.ok(!/f\.elements\.text\.value = ''; var wrong/.test(JS), 'the box is not emptied before the desk has the words');
  // errors say what to do, in both languages
  for (const k of ['no connection: nothing was sent. Check the network and try again', 'too many requests at once: wait a minute, then try again', 'that picture is too large for the desk: take it out, crop it or take a smaller screenshot, and add it again', 'no connection: the lessons could not be read', 'Try again']) { assert.ok(JS.includes("L('" + k + "')"), k); assert.ok(I18N.FR[k], k); }
  assert.match(JS, /data-reload="1"/); assert.equal(TEACH.STATE.new, 'Not read by the desk yet', 'who has not read it is said');
  // nothing new can be done from the strip: no key, no other account, no new endpoint
  assert.ok(!/reader|Bearer|perms|canTeach = true/.test(strip));
});

test('the reading script says whose move each lesson is, and pull counts them plainly', async () => {
  const s = mk();
  const a = (await call(s, 'POST', LUXUS, { add: { note: 'First lesson in words.' } })).body.lesson.id, b = (await call(s, 'POST', LUXUS, { add: { note: 'Second lesson in words.' } })).body.lesson.id, c = (await call(s, 'POST', LUXUS, { add: { note: 'Third lesson in words.' } })).body.lesson.id, d = (await call(s, 'POST', LUXUS, { add: { note: 'Fourth lesson in words.' } })).body.lesson.id;
  await call(s, 'POST', null, { reply: { id: a, text: 'Read one.', ask: [{ q: 'Is it so?', yn: true }, 'And where?'] } }, key()); await call(s, 'POST', null, { reply: { id: b, text: 'Read two.' } }, key()); await call(s, 'POST', null, { reply: { id: c, text: 'Read three.' } }, key());
  await call(s, 'POST', LUXUS, { say: { id: b, verdict: 'right' } }); await call(s, 'POST', LUXUS, { say: { id: c, verdict: 'wrong', text: 'No: the VR starts at the high.' } });
  let ls = (await call(s, 'GET', null, null, key())).body.lessons; const by = (id) => ls.find((l) => l.id === id);
  assert.match(TOOLS.why(by(d)), /^WAITS FOR THE DESK: not answered yet\./); assert.match(TOOLS.why(by(b)), /^Understood: the teacher marked the desk's last answer RIGHT/);
  assert.match(TOOLS.why(by(a)), /^Waits for the TEACHER: he has not said right or not right yet, and 2 of the desk's questions are not answered\. Do not answer again\./);
  assert.match(TOOLS.why(by(c)), /^WAITS FOR THE DESK: the teacher marked the last answer NOT RIGHT \(his correction is his word: restate it, do not argue it\)\.$/);
  await call(s, 'POST', LUXUS, { say: { id: a, answers: [{ i: 0, a: 'yes' }] } }); ls = (await call(s, 'GET', null, null, key())).body.lessons;
  assert.match(TOOLS.why(by(a)), /^WAITS FOR THE DESK: the teacher answered 1 of the desk's 2 questions \(each answer is his word on that point\)\. 1 question is still unanswered: they stay on his page, do not ask them again\.$/);
  const txt = TOOLS.lessonText(by(a)).split('\n'); assert.match(txt[2], /^WAITS FOR THE DESK/, 'said right under the heading, before the language line'); assert.match(txt[3], /^Answer in English\./);
  const cn = TOOLS.counts(ls); assert.deepEqual(cn, { all: 4, fresh: 1, more: 2, teacher: 0, agreed: 1, desk: 3 });
  assert.equal(TOOLS.countsText(cn), '3 lessons wait for the desk (1 not answered yet, 2 with something new from the teacher)  ·  0 wait for the teacher  ·  1 understood  ·  4 in all');
  assert.equal(TOOLS.countsText({ all: 1, fresh: 1, more: 0, teacher: 0, agreed: 0, desk: 1 }).split('  ·  ')[0], '1 lesson waits for the desk (1 not answered yet, 0 with something new from the teacher)');
  assert.match(TOOL, /console\.log\(countsText\(counts\(lessons\)\)\);/);
  assert.match(TOOLS.bookText(L.SEED), /\n12 lines: 0 the teacher's word, 12 still the desk's own reading \(not confirmed\)\.\n/);
});

// 20 Nov 2026: the method's own SOP from the owner's course documents joins the book as proposed lines, stored book or not
test('the SOP lines: proposed, joined to a stored book once, and an erased one stays erased', async () => {
  assert.equal(L.SOP.length, 12); assert.ok(L.SOP.every((b) => /^sop-\d\d$/.test(b.id) && b.status === 'proposed' && b.by === 'assistant'));
  assert.ok(L.SOP.some((b) => /back in the direction of the BO/.test(b.text)), 'the CF goes with the BO');
  const s = mk();
  await call(s, 'POST', LUXUS, { book: { id: 'seed-01', confirm: true } });
  // a book stored before the SOP lines existed gets them on the next read
  const before = s.book().filter((b) => !/^sop-/.test(b.id)); assert.equal(before.length, 12);
  const s2 = mk(); await call(s2, 'POST', LUXUS, { book: { id: 'seed-01', confirm: true } });
  let g = (await call(s2, 'GET', LUXUS)).body; assert.equal(g.book.filter((b) => /^sop-/.test(b.id)).length, 12);
  const gone = await call(s2, 'POST', LUXUS, { book: { id: 'sop-03', remove: true } }); assert.equal(gone.code, 200);
  g = (await call(s2, 'GET', LUXUS)).body; assert.equal(g.book.some((b) => b.id === 'sop-03'), false, 'erased stays erased');
  assert.equal(g.book.length, 23); assert.ok(g.book.every((b) => b.text && !b.gone), 'no marker reaches the page');
  const ok = await call(s2, 'POST', LUXUS, { book: { id: 'sop-04', confirm: true } }); assert.equal(ok.body.book.find((b) => b.id === 'sop-04').status, 'confirmed');
  assert.equal((await call(s2, 'GET', LUXUS)).body.book.some((b) => b.id === 'sop-03'), false);
});
