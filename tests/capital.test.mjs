// The Capital.com demo connection (api/capital.js, api/_capital.js), offline: a stand-in for Capital.com and node:sqlite for D1.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';

const require = createRequire(import.meta.url);
const C = require('../api/_capital.js');
const api = require('../api/capital.js');

const d1 = () => {
  const db = new DatabaseSync(':memory:');
  const st = (sql, a = []) => ({ bind: (...b) => st(sql, b),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...a).changes) } }),
    all: async () => ({ results: db.prepare(sql).all(...a) }),
    first: async () => db.prepare(sql).get(...a) || null });
  return { prepare: (sql) => st(sql) };
};
let seq = 0;
function capital(o = {}) {
  const book = { open: [], posts: [], puts: [], closes: [], sessions: 0, now: 0, expired: false };
  const res = (body, status = 200) => ({ ok: status < 300, status, json: async () => body, headers: new Headers({ cst: 'c', 'x-security-token': 's' }) });
  const fetch = async (url, init = {}) => {
    const u = new URL(url), m = init.method || 'GET', path = u.pathname.replace('/api/v1', ''), body = init.body ? JSON.parse(init.body) : null;
    assert.equal(u.host, 'demo-api-capital.backend-capital.com', 'only the demo server');
    if (path === '/session') { book.sessions++; book.expired = false; return o.badKey ? res({ errorCode: 'error.invalid.api.key' }, 401) : res({ currentAccountId: 'A1' }); }
    if (book.expired) return res({ errorCode: 'error.invalid.session.token' }, 401);
    if (path === '/accounts') return res({ accounts: [{ accountId: 'A1', currency: 'GBP', balance: { balance: 100000 } }] });
    if (path === '/markets/GOLD') return res({ instrument: { currency: 'USD', lotSize: 1 }, dealingRules: { minDealSize: { value: 0.01 }, minSizeIncrement: { value: 0.01 } }, snapshot: { marketStatus: o.shut ? 'CLOSED' : 'TRADEABLE', bid: 1999.9, offer: 2000.1, decimalPlacesFactor: 2 } });
    if (path === '/markets/GBPUSD') return res({ instrument: {}, snapshot: { bid: 1.25, offer: 1.2502 } });
    if (path.startsWith('/markets/')) return res({ errorCode: 'error.not-found.epic' }, 404);
    if (path === '/positions' && m === 'GET') return res({ positions: book.open.map(({ epic, ...p }) => ({ position: p, market: { epic } })) });
    if (path === '/positions' && m === 'POST') {
      book.posts.push(body);
      if (o.refuse) return res({ errorCode: 'error.insufficient.funds' }, 400);
      if (!o.reject) book.open.push({ dealId: 'D1', epic: body.epic, direction: body.direction, size: body.size, level: o.fill || 2000.1, createdDateUTC: new Date(book.now).toISOString().slice(0, -1), ...(o.dropStop ? {} : { stopLevel: body.stopLevel }), profitLevel: body.profitLevel });
      if (o.lost) throw Error('socket hang up');
      return res({ dealReference: 'o_1' });
    }
    if (path === '/confirms/o_1') return res(o.reject ? { dealStatus: 'REJECTED' } : { dealStatus: 'ACCEPTED', dealId: 'X', affectedDeals: [{ dealId: 'D1' }] });
    const one = path.match(/^\/positions\/(\w+)$/);
    if (one && m === 'DELETE') { book.closes.push(one[1]); if (!o.noClose) book.open = book.open.filter((p) => p.dealId !== one[1]); return res({ dealReference: 'p_1' }); }
    if (one && m === 'PUT') { book.puts.push(body); const p = book.open.find((q) => q.dealId === one[1]); if (!o.noMove) Object.assign(p, body); return res({ dealReference: 'p_2' }); }
    throw Error('unexpected ' + m + ' ' + path);
  };
  return { book, fetch };
}
const ctx = (o) => {
  const f = capital(o), now = { t: Date.UTC(2027, 0, 4, 15) };
  f.book.now = now.t;
  const env = { CAPITAL_API_KEY: 'k' + (++seq), CAPITAL_IDENTIFIER: 'i', CAPITAL_PASSWORD: 'p' };
  return { x: { db: d1(), env, fetch: f.fetch, now: () => now.t, wait: async () => {} }, book: f.book, now };
};
const order = { market: 'xau', side: 'buy', stop: 1990, target: 2020, px: 2000, riskBps: 25, dayBps: 300 };
const T = 'T'.repeat(16), U = 'U'.repeat(16);
const row = async (c) => (await C.book(c.x)).trades[0];
const opened = async (o) => { const c = ctx(o); c.r = await C.place(c.x, order, T); return c; };

test('the order goes to the demo server with its stop and target, sized in the account money and never rounded up', async () => {
  const c = await opened();
  assert.equal(c.r.status, 'open', c.r.note);
  // 0.25% of 100000 GBP = 250 GBP; 10.1 USD a unit / 1.25 = 8.08 GBP; 30.94 units
  assert.deepEqual(c.book.posts, [{ epic: 'GOLD', direction: 'BUY', size: 30.94, stopLevel: 1990, profitLevel: 2020 }]);
});
test('no stop, a wrong stop, a shut market, a far price or an unknown market sends nothing', async () => {
  for (const [o, extra] of [[{}, { stop: null }], [{}, { stop: 2010 }], [{ shut: true }, {}], [{}, { px: 1900, stop: 1890 }], [{}, { market: 'nas100' }]]) {
    const c = ctx(o);
    assert.equal((await C.place(c.x, { ...order, ...extra }, T)).status, 'refused', JSON.stringify([o, extra]));
    assert.equal(c.book.posts.length, 0);
  }
});
test('a position whose stop cannot be seen is closed at once, and so is a fill far from the plan', async () => {
  for (const o of [{ dropStop: true }, { fill: 2010 }]) {
    const c = await opened(o);
    assert.equal(c.r.status, 'closed', c.r.note);
    assert.equal(c.book.open.length, 0);
  }
});
test('a stop that disappears later closes the trade; one gone at the broker is marked closed', async () => {
  const c = await opened(); delete c.book.open[0].stopLevel;
  assert.equal((await row(c)).status, 'closed');
  assert.deepEqual(c.book.closes, ['D1']);
  const d = await opened(); d.book.open = [];
  assert.equal((await row(d)).status, 'closed');
});
test('refused or rejected leaves nothing; a lost answer is not sent again and is found a minute later', async () => {
  for (const o of [{ refuse: true }, { reject: true }]) assert.equal((await opened(o)).r.status, 'refused');
  const c = await opened({ lost: true });
  assert.equal(c.r.status, 'unconfirmed', c.r.note);
  assert.equal((await C.place(c.x, order, U)).status, 'refused');
  c.now.t += 61e3;
  assert.equal((await row(c)).status, 'open');
  assert.equal(c.book.posts.length, 1);
});
test('a stop only moves closer, and both levels are sent', async () => {
  const c = await opened();
  await assert.rejects(C.move(c.x, T, { stop: 1980 }), /only move closer/);
  await C.move(c.x, T, { stop: 1995 });
  assert.deepEqual(c.book.puts, [{ stopLevel: 1995, profitLevel: 2020 }]);
  const d = await opened({ noMove: true });
  await assert.rejects(C.move(d.x, T, { stop: 1995 }), /did not confirm/);
});
test('close by the position id; an unconfirmed close leaves the trade open here', async () => {
  const c = await opened(); await C.close(c.x, T);
  assert.equal((await row(c)).status, 'closed');
  const d = await opened({ noClose: true });
  await assert.rejects(C.close(d.x, T), /not confirmed/);
  assert.equal((await row(d)).status, 'open');
});
test('an ended session is started again once, and a session is reused', async () => {
  const c = await opened();
  assert.equal(c.book.sessions, 1);
  c.book.expired = true;
  assert.equal((await row(c)).status, 'open');
  assert.equal(c.book.sessions, 2);
});
test('the route is the owner’s only, and says what is missing', async () => {
  const run = async (who, env = {}) => { let out = {}; const res = { setHeader() {}, status(s) { out.s = s; return this; }, json(b) { out.b = b; return this; } }; await api.handle({ method: 'POST', headers: { origin: 'https://a', host: 'a' }, query: {}, body: { action: 'book' } }, res, { env, db: d1(), who: async () => who }); return out; };
  assert.equal((await run(null)).s, 401);
  assert.equal((await run({ u: 'macro' })).s, 403);
  assert.equal((await run({ u: 'owner' })).b.state, 'setup');
});
