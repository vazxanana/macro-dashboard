// A script's own alerts with the page closed (api/_script-alerts.js, 25 Dec 2026): what is kept, when it is worked out, what is said, and its limits.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
const require = createRequire(import.meta.url), P = require('../api/push.js'), X = require('../api/_script-alerts.js'), S = require('../api/_session.js');
function d1() { const db = new DatabaseSync(':memory:'), st = (sql, a = []) => ({ bind: (...x) => st(sql, x), run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...a).changes) } }), first: async () => db.prepare(sql).get(...a) || null, all: async () => ({ results: db.prepare(sql).all(...a) }) });
  return { prepare: (s) => st(s), batch: async (L) => { for (const x of L) await x.run(); }, raw: db }; }
const SUB = { endpoint: 'https://fcm.googleapis.com/fcm/send/one', keys: { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' } };
const env = { SESSION_SECRET: 'a-test-secret-of-enough-length' }, T0 = Date.parse('2026-12-23T13:00:00Z') / 1000, HASH = 'c'.repeat(64), USERS = { ann: { name: 'Ann', role: 'reviewer', hash: HASH }, bob: { name: 'Bob', role: 'reviewer', hash: HASH } };
const call = async (db, u, body, now = T0 + 60) => { const was = S.fromRequest, out = {}; S.fromRequest = async () => ({ u }); try { await P.handle({ method: body ? 'POST' : 'GET', query: { scripts: '1' }, headers: { host: 'x.test', origin: 'https://x.test' }, body }, { setHeader() {}, status(c) { out.code = c; return this; }, json(j) { out.j = j; return this; } }, { env, db, now: now * 1000 }); } finally { S.fromRequest = was; } return out; };
// gold on 15-minute candles, flat at 100; `at` gives a candle another close
const bars = (now, at = {}) => { const L = [], end = Math.floor(now / 900) * 900; for (let t = end - 60 * 900; t <= end; t += 900) { const c = at[t] ?? 100, o = at[t - 900] ?? 100; L.push({ time: t, open: o, high: Math.max(o, c), low: Math.min(o, c), close: c, volume: 1 }); } return L; };
const go = async (db, now, at, x = {}) => { const got = [], read = []; const r = await P.runScripts(env, { db, now: now * 1000, io: { users: async () => USERS, bars: async (k, n, tf) => { read.push([k, n, tf].join(' ')); return bars(now, at); }, ...x }, send: async (s, m) => { got.push([s.endpoint.split('/').pop(), m.title, m.body]); return 'sent'; } }); return { r, got, read }; };
const CODE = '//@version=6\nindicator("A")\nn = input.int(110, "Level")\nplot(close, "C")\nalertcondition(close > n, "High", "{{ticker}} {{close}} over")\nif close > n\n    alert("loud " + str.tostring(n))';
const body = (o = {}) => ({ op: 'script', s: 'u1', name: 'Mine', k: 'xau', tf: '15m', w: ['c:High'], code: CODE, h: 'h1', ...o }), T1 = T0 + 900;

test('a condition is said once, on the closed candle, to its own member, with the member\'s own setting', async () => {
  const db = d1(); await call(db, 'ann', { op: 'on', sub: SUB }); await call(db, 'bob', { op: 'on', sub: { ...SUB, endpoint: SUB.endpoint + 'bob' } });
  const a = await call(db, 'ann', body({ w: ['c:High', 'alert()'], inputs: { Level: 105 } })); assert.equal(a.code, 200); assert.equal(a.j.devices, 1); assert.ok(!('code' in a.j.scripts[0])); assert.deepEqual((await call(db, 'bob')).j.scripts, []);
  const high = { [T0]: 107 };
  assert.deepEqual(await go(db, T0 + 600, high).then((x) => [x.got, x.read]), [[], []], 'the candle is still forming: nothing is even read');
  assert.deepEqual((await go(db, T1 + 5, high)).got, [['one', 'Mine, Gold 15m', 'XAUUSD 107 over'], ['one', 'Mine, Gold 15m', 'loud 105']]);
  assert.deepEqual((await go(db, T1 + 65, high)).got, []); assert.deepEqual((await go(db, T1 + 905, high)).got, [], 'the next candle says nothing');
  const l = (await call(db, 'ann')).j.scripts[0]; assert.equal(l.said, 'loud 105'); assert.equal(l.fired, T1 + 5);
});
test('an order is told at the open it is filled at, and one from before the switch is not', async () => {
  const db = d1(), code = '//@version=6\nstrategy("S")\nif close > 105 and strategy.position_size == 0\n    strategy.entry("L", strategy.long)\nif close < 95\n    strategy.close("L")'; await call(db, 'ann', { op: 'on', sub: SUB });
  await call(db, 'ann', body({ code, w: ['orders'] }), T1 + 60);
  const at = { [T0]: 107, [T1]: 106, [T1 + 900]: 90 }; assert.deepEqual((await go(db, T1 + 905, at)).got, [], 'bought before it was switched on');
  assert.deepEqual((await go(db, T1 + 1805, at)).got, [['one', 'Mine, Gold 15m', 'Closed the buy at 90']]); assert.deepEqual((await go(db, T1 + 2705, at)).got, []);
});
test('candles or members that cannot be read skip nothing', async () => {
  const db = d1(); await call(db, 'ann', { op: 'on', sub: SUB }); await call(db, 'ann', body()); const high = { [T0]: 120 };
  assert.deepEqual((await go(db, T1 + 5, high, { bars: async () => null })).got, []); assert.equal((await go(db, T1 + 5, high, { users: async () => { throw new Error('x'); } })).r, null); assert.equal((await go(db, T1 + 65, high)).got.length, 1);
});
test('what is refused: under five minutes, too long, strange names, a sixth script; one gone takes its copy away', async () => {
  const db = d1(); for (const o of [{ tf: '1m' }, { k: 'nope' }, { k: '__proto__' }, { w: [] }, { code: 'x'.repeat(80001) }, { code: '' }, { inputs: { a: {} } }, { libs: { 'bad name': 'x' } }, { libs: { 'a/b/1': 'x'.repeat(400001) } }, { h: '' }]) assert.equal((await call(db, 'ann', body(o))).code, 400, JSON.stringify(o).slice(0, 60));
  for (let i = 0; i < X.MAX; i++) assert.equal((await call(db, 'ann', body({ s: 'u' + i }))).code, 200); assert.equal((await call(db, 'ann', body({ s: 'u9' }))).code, 409); assert.equal((await call(db, 'ann', body({ s: 'u1', h: 'h2' }))).code, 200, 'the same one again is a change');
  const id = (await call(db, 'ann')).j.scripts.find((r) => r.s === 'u1').id; await call(db, 'bob', { op: 'script-off', id }); assert.equal(db.raw.prepare('SELECT count(*) n FROM push_scripts').get().n, 5, 'not another member\'s'); await call(db, 'ann', { op: 'script-off', id }); assert.equal(db.raw.prepare('SELECT count(*) n FROM push_scripts').get().n, 4);
});
test('a script that fails, or breaks the timer off, is switched off after five times and its member told; a change starts it again', async () => {
  const db = d1(); await call(db, 'ann', { op: 'on', sub: SUB }); await call(db, 'ann', body({ code: '//@version=6\nindicator("B")\nplot(nothing)' })); let all = [];
  for (let i = 1; i <= 7; i++) all.push(...(await go(db, T0 + 900 * i + 5)).got); assert.equal(all.length, 1); assert.match(all[0][2], /^The site stopped watching this script: Unknown name "nothing"/);
  let l = (await call(db, 'ann')).j.scripts[0]; assert.equal(l.on, false); await call(db, 'ann', body({ h: 'h2' })); l = (await call(db, 'ann')).j.scripts[0]; assert.deepEqual([l.on, l.err], [true, '']);
  db.raw.prepare('UPDATE push_scripts SET tries=5').run(); const g = await go(db, T0 + 1805); assert.match(g.got[0][2], /too much work/);
  await call(db, 'ann', body({ h: 'h3', code: '//@version=6\nindicator("C")\nx = 0\nfor i = 0 to 400000\n    x += 1\nplot(x)' }), T0 + 1800); const t = Date.now(); await go(db, T0 + 2705); assert.ok(Date.now() - t < 20000); assert.match((await call(db, 'ann')).j.scripts[0].err, /too long to run|takes too long/);
});
test('at most eight scripts a minute, the longest waiting first; no device, no work', async () => {
  const db = d1(); for (const u of ['ann', 'bob']) for (let i = 0; i < 5; i++) await call(db, u, body({ s: 'u' + i })); assert.equal((await go(db, T1 + 5)).r, null);
  await call(db, 'ann', { op: 'on', sub: SUB }); await call(db, 'bob', { op: 'on', sub: { ...SUB, endpoint: SUB.endpoint + 'bob' } }); const a = await go(db, T1 + 5); assert.equal(a.r.runs, X.RUNS); assert.equal(a.read.length, 1, 'the same candles are read once'); assert.equal((await go(db, T1 + 65)).r.runs, 2);
});
test('request.security: the script\'s other timeframe is read from the site\'s own candles', async () => {
  const db = d1(); await call(db, 'ann', { op: 'on', sub: SUB }); await call(db, 'ann', body({ code: '//@version=6\nindicator("H")\nh = request.security(syminfo.tickerid, "60", close[1], lookahead = barmerge.lookahead_on)\nalertcondition(not na(h), "High", "hour " + "ok")' }));
  const g = await go(db, T1 + 5); assert.ok(g.read.some((x) => /^xau \d+ 1h$/.test(x)), g.read.join()); assert.equal((await call(db, 'ann')).j.scripts[0].err, ''); assert.equal(g.got.length, 1);
});
