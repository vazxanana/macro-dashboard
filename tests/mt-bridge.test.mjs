// The MetaTrader connection (api/mt.js, api/_mt.js), offline with node:sqlite for D1, and the two programs' guards.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';

const require = createRequire(import.meta.url);
const M = require('../api/_mt.js');
const api = require('../api/mt.js');
const S = require('../api/_session.js');

const d1 = () => {
  const db = new DatabaseSync(':memory:');
  const st = (sql, a = []) => ({ bind: (...b) => st(sql, b),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...a).changes) } }),
    all: async () => ({ results: db.prepare(sql).all(...a) }),
    first: async () => db.prepare(sql).get(...a) || null });
  return { prepare: (sql) => st(sql) };
};
const env = { SESSION_SECRET: 'a-test-secret-of-enough-length' };
const order = { market: 'xau', side: 'buy', stop: 1990, target: 2020, px: 2000, riskBps: 25, dayBps: 300 };
const T = 'T'.repeat(16), U = 'U'.repeat(16);
const ctx = () => { const now = { t: Date.UTC(2027, 0, 4, 15) }; return { x: { db: d1(), env, now: () => now.t }, now }; };
const hello = 'hello,1,mt5,demo,1234';
const poll = async (c, ...lines) => (await M.poll(c.x, [hello, ...lines].join('\n'))).trim().split('\n');
const trades = async (c) => (await M.book(c.x)).trades;
const opened = async () => {
  const c = ctx(); await poll(c);
  assert.equal((await M.place(c.x, order, T)).status, 'queued');
  await poll(c); await poll(c, 'done,1,place,ok,', 'pos,1,0.25,1990,2020');
  return c;
};

test('nothing is queued unless a demo MetaTrader has just asked', async () => {
  const c = ctx();
  assert.match((await M.place(c.x, order, T)).note, /not connected/);
  await poll(c); c.now.t += 30e3;
  assert.match((await M.place(c.x, order, T)).note, /not connected/);
});
test('a real account is given nothing', async () => {
  const c = ctx(); await poll(c); await M.place(c.x, order, T);
  assert.deepEqual((await M.poll(c.x, 'hello,1,mt5,real,1234')).trim().split('\n'), ['no,Demo accounts only']);
  assert.equal((await trades(c))[0].status, 'queued');
});
test('an order is handed out once, with its stop', async () => {
  const c = ctx(); await poll(c); await M.place(c.x, order, T);
  assert.deepEqual((await poll(c)).slice(1), ['place,1,xau,buy,1990,2020,2000,25,300']);
  assert.equal((await poll(c)).length, 1);
  assert.equal((await trades(c))[0].status, 'sent');
});
test('no stop or a wrong stop queues nothing', async () => {
  const c = ctx(); await poll(c);
  for (const bad of [{ stop: null }, { stop: 2010 }, { market: 'zzz' }, { target: 1900 }, { riskBps: 500 }]) assert.equal((await M.place(c.x, { ...order, ...bad }, T)).status, 'refused', JSON.stringify(bad));
  assert.equal((await poll(c)).length, 1);
});
test('one trade a market, and the same click is not queued twice', async () => {
  const c = ctx(); await poll(c); await M.place(c.x, order, T);
  assert.equal((await M.place(c.x, order, U)).status, 'refused');
  assert.equal((await M.place(c.x, { ...order, market: 'nas100' }, T)).status, 'refused');
});
test('an order not collected in 20 seconds is never sent', async () => {
  const c = ctx(); await poll(c); await M.place(c.x, order, T);
  c.now.t += 21e3;
  assert.equal((await poll(c)).length, 1);
  assert.equal((await trades(c))[0].status, 'refused');
});
test('the fill, a refusal, a close at the broker and a missing answer', async () => {
  const c = await opened();
  assert.deepEqual((await trades(c)).map((t) => [t.status, t.amount, t.stop]), [['open', 0.25, 1990]]);
  await poll(c);
  assert.equal((await trades(c))[0].status, 'closed');
  const d = ctx(); await poll(d); await M.place(d.x, order, T); await poll(d); await poll(d, 'done,1,place,no,not enough money');
  assert.deepEqual((await trades(d)).map((t) => [t.status, t.note]), [['refused', 'not enough money']]);
  const e = ctx(); await poll(e); await M.place(e.x, order, T); await poll(e); e.now.t += 61e3; await poll(e);
  assert.equal((await trades(e))[0].status, 'check');
});
test('a change MetaTrader made or refused stops reading as waiting', async () => {
  const c = await opened(), row = async () => (await trades(c))[0];
  await M.move(c.x, T, { stop: 1995, px: 2000 });
  await poll(c, 'pos,1,0.25,1990,2020');
  await poll(c, 'done,1,move,ok,Moved', 'pos,1,0.25,1995,2020');
  assert.deepEqual([(await row()).note, (await row()).stop], ['Moved', 1995]);
  await M.move(c.x, T, { stop: 1997, px: 2000 });
  await poll(c, 'pos,1,0.25,1995,2020');
  await poll(c, 'done,1,move,no,invalid stops', 'pos,1,0.25,1995,2020');
  assert.equal((await row()).note, 'invalid stops');
});
test('both programs report a move that worked, and version 5 takes "order placed" as sent', () => {
  for (const p of ['mt5/XChartsBridge.mq5', 'mt4/XChartsBridge.mq4']) assert.match(fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8'), /Done\(id, "move", true, "Moved"\)/, p);
  assert.match(fs.readFileSync(new URL('../mt5/XChartsBridge.mq5', import.meta.url), 'utf8'), /TRADE_RETCODE_PLACED/);
});
test('another terminal is refused while one is connected, and cannot touch its trades', async () => {
  const c = await opened();
  assert.match(await M.poll(c.x, 'hello,1,mt4,demo,9999'), /^no,Another MetaTrader/);
  c.now.t += 60e3;
  await M.poll(c.x, 'hello,1,mt4,demo,9999');
  assert.equal((await trades(c))[0].status, 'open');
});
test('a stop moves only closer, and close is sent once', async () => {
  const c = await opened();
  await assert.rejects(M.move(c.x, T, { stop: 1980, px: 2000 }), /closer/);
  await M.move(c.x, T, { stop: 1995, px: 2000 });
  assert.deepEqual((await poll(c, 'pos,1,0.25,1990,2020')).slice(1), ['move,1,1995,0']);
  await M.close(c.x, T);
  assert.deepEqual((await poll(c, 'pos,1,0.25,1995,2020')).slice(1), ['close,1']);
  assert.equal((await poll(c, 'done,1,close,ok,')).length, 1);
  assert.equal((await trades(c))[0].status, 'closed');
});
test('the endpoint: the program needs the key, the page needs the owner on this site', async () => {
  const c = ctx(), key = await M.keyOf(c.x);
  const run = async ({ who = null, headers = {}, body = {} }) => {
    const res = { code: 0, body: null, setHeader() {}, status(n) { res.code = n; return res; }, json(b) { res.body = b; return res; }, send(b) { res.body = b; return res; } };
    await api.handle({ method: 'POST', query: {}, headers: { host: 'site.test', ...headers }, body }, res, { env, db: c.x.db, now: c.x.now, who: async () => who });
    return res;
  };
  const ea = await run({ headers: { authorization: 'Bearer ' + key }, body: hello });
  assert.equal(ea.code, 200); assert.match(ea.body, /^ok,/);
  assert.equal((await run({ headers: { authorization: 'Bearer ' + key.slice(0, -1) + '!' }, body: hello })).code, 401);
  assert.equal((await run({ body: { action: 'book' } })).code, 401);
  assert.equal((await run({ who: { u: 'macro' }, headers: { origin: 'https://site.test' }, body: { action: 'book' } })).code, 403);
  assert.equal((await run({ who: { u: 'owner' }, headers: { origin: 'https://evil.test' }, body: { action: 'book' } })).code, 403);
  const mine = { who: { u: 'owner' }, headers: { origin: 'https://site.test' } };
  assert.equal((await run({ ...mine, body: { action: 'book' } })).body.state, 'ok');
  c.now.t += 30e3;
  const off = (await run({ ...mine, body: { action: 'book' } })).body;
  assert.equal(off.state, 'connect'); assert.equal(off.key, key);
  const fresh = (await run({ ...mine, body: { action: 'newkey' } })).body.key;
  assert.notEqual(fresh, key);
  assert.equal((await run({ headers: { authorization: 'Bearer ' + key }, body: hello })).code, 401);
  assert.ok(S.secret(env));
});
test('the programs: demo only, never without a stop, and no label on an order', () => {
  for (const f of ['mt5/XChartsBridge.mq5', 'mt4/XChartsBridge.mq4']) {
    const s = fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    for (const need of ['ACCOUNT_TRADE_MODE_DEMO', 'Closed: it had no stop', 'MathFloor', 'There is already a position', 'Daily loss limit', 'MAX_GAP']) assert.ok(s.includes(need), f + ' ' + need);
    assert.doesNotMatch(s, /OrderSend\([^;]*"[^"]+"[^;]*\)|\.comment\s*=\s*"[^"]+"/, f);
    assert.equal(fs.readFileSync(new URL('../out/mt/' + f.split('/')[1], import.meta.url), 'utf8'), s, 'out/ carries the same program');
  }
});
