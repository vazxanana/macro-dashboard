// The tastytrade sandbox connection (api/tasty.js, api/_tasty.js), offline: a stand-in for tastytrade and node:sqlite for D1.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';

const require = createRequire(import.meta.url);
const T = require('../api/_tasty.js');
const api = require('../api/tasty.js');

const d1 = () => {
  const db = new DatabaseSync(':memory:');
  const st = (sql, a = []) => ({ bind: (...b) => st(sql, b),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...a).changes) } }),
    all: async () => ({ results: db.prepare(sql).all(...a) }),
    first: async () => db.prepare(sql).get(...a) || null });
  return { prepare: (sql) => st(sql) };
};
const env = { TASTY_CLIENT_SECRET: 'secret', TASTY_REFRESH_TOKEN: 'refresh' };
const DEAD = new Set(['Filled', 'Cancelled', 'Rejected', 'Expired', 'Removed', 'Partially Removed']);

// a stand-in: one account, a market trigger fills at once and leaves its children working
function tasty(o = {}) {
  const book = { orders: [], positions: [], posts: [], deletes: [], puts: [], n: 100, total: 50000 };
  const json = (body, status = 200) => ({ ok: status < 300, status, json: async () => ({ data: body }) });
  const move = (symbol, d) => { const p = book.positions.find((x) => x.symbol === symbol); if (p) p.q += d; else book.positions.push({ symbol, q: d }); book.positions = book.positions.filter((x) => x.q); };
  const add = (body, status, more) => { const row = { id: ++book.n, status, 'order-type': body['order-type'], 'stop-trigger': body['stop-trigger'] == null ? undefined : String(body['stop-trigger']), price: body.price == null ? undefined : String(body.price), 'external-identifier': body['external-identifier'], legs: body.legs.map((l) => ({ ...l, fills: [] })), ...more }; book.orders.push(row); return row; };
  const fetch = async (url, init = {}) => {
    const u = new URL(url), m = init.method || 'GET', path = u.pathname, body = init.body ? JSON.parse(init.body) : null;
    assert.equal(u.host, 'api.cert.tastyworks.com', 'only the sandbox');
    assert.ok(init.headers['user-agent'], 'a User-Agent is required');
    if (path === '/oauth/token') return o.badKey ? json({}, 401) : { ok: true, status: 200, json: async () => ({ access_token: 'A', expires_in: 900 }) };
    if (path === '/customers/me/accounts') return json({ items: [{ account: { 'account-number': '5WX1' } }] });
    if (path === '/accounts/5WX1/balances') return json({ 'net-liquidating-value': String(book.total) });
    if (path === '/instruments/futures') return json({ items: [{ symbol: '/MGCG7', 'product-code': 'MGC', 'active-month': true, active: true }, { symbol: '/MGCJ7', 'product-code': 'MGC', 'active-month': false, active: true }] });
    if (path === '/accounts/5WX1/positions') return json({ items: book.positions.map((p) => ({ symbol: p.symbol, 'instrument-type': 'Future', quantity: Math.abs(p.q), 'quantity-direction': p.q > 0 ? 'Long' : 'Short' })) });
    if (path === '/accounts/5WX1/orders/live') return json({ items: book.orders });
    if (path === '/accounts/5WX1/complex-orders' && m === 'POST') {
      book.posts.push(body);
      if (o.refuse) return { ok: false, status: 422, json: async () => ({ error: { code: 'margin_check_failed' } }) };
      const cid = ++book.n, t = body['trigger-order'], leg = t.legs[0], filled = !o.shut;
      const first = add(t, filled ? 'Filled' : 'Routed', { 'complex-order-id': cid });
      if (filled) { first.legs[0].fills.push({ 'fill-price': String(o.fill ?? 2000), quantity: leg.quantity }); move(leg.symbol, leg.action === 'Buy' ? leg.quantity : -leg.quantity); }
      for (const c of body.orders) add(c, o.dropStop ? 'Rejected' : filled ? 'Live' : 'Contingent', { 'complex-order-id': cid });
      if (o.lost) throw Error('socket hang up');
      return json({ 'complex-order': { id: cid } }, 201);
    }
    if (path.startsWith('/accounts/5WX1/complex-orders/') && m === 'DELETE') { const cid = +path.split('/').pop(); book.deletes.push(cid); for (const r of book.orders) if (r['complex-order-id'] === cid && !DEAD.has(r.status)) r.status = 'Cancelled'; return json({}); }
    if (path === '/accounts/5WX1/orders' && m === 'POST') { const leg = body.legs[0]; add(body, 'Filled'); move(leg.symbol, leg.action === 'Buy' ? leg.quantity : -leg.quantity); return json({ order: { id: book.n } }, 201); }
    const one = path.match(/^\/accounts\/5WX1\/orders\/(\d+)$/);
    if (one) {
      const row = book.orders.find((r) => r.id === +one[1]);
      if (m === 'DELETE') { book.deletes.push(row.id); row.status = 'Cancelled'; return json({}); }
      if (m === 'PUT') { book.puts.push(body); if (o.noMove) return { ok: false, status: 422, json: async () => ({ error: { code: 'order_not_editable' } }) }; row.status = 'Cancelled'; return json(add(body, 'Live', { 'complex-order-id': row['complex-order-id'] })); }
    }
    throw Error('unexpected ' + m + ' ' + path);
  };
  return { book, fetch };
}
const ctx = (o) => {
  const f = tasty(o), now = { t: Date.UTC(2027, 0, 4, 15) };
  return { x: { db: d1(), env, fetch: f.fetch, now: () => now.t, wait: async () => {} }, book: f.book, now };
};
const order = { market: 'mgc', side: 'buy', stop: 1990, target: 2020, px: 2000, riskBps: 25, dayBps: 300 };
const ticket = 'T'.repeat(16);
const stops = (book) => book.orders.filter((r) => r['order-type'] === 'Stop' && !DEAD.has(r.status));
const open = async (o, extra = {}) => { const c = ctx(o); c.r = await T.place(c.x, { ...order, ...extra }, ticket); return c; };

test('a buy goes with its stop and target in one request, sized by risk', async () => {
  const { r, book } = await open();
  assert.equal(r.status, 'open', r.note);
  const p = book.posts[0];
  assert.equal(p.type, 'OTOCO');
  assert.deepEqual(p['trigger-order'].legs, [{ 'instrument-type': 'Future', symbol: '/MGCG7', quantity: 1, action: 'Buy' }]);   // 125 at risk, 100 a contract
  assert.equal(p['trigger-order']['external-identifier'], ticket);
  assert.deepEqual(p.orders.map((q) => [q['order-type'], q['stop-trigger'] ?? q.price, q['price-effect'], q['time-in-force'], q.legs[0].action]),
    [['Limit', 2020, 'Credit', 'GTC', 'Sell'], ['Stop', 1990, undefined, 'GTC', 'Sell']]);
});
test('without a target the stop still goes with the order', async () => {
  const { r, book } = await open({}, { target: null });
  assert.equal(r.status, 'open', r.note);
  assert.equal(book.posts[0].type, 'OTO');
  assert.equal(stops(book).length, 1);
});
test('no stop, a stop on the wrong side, or a size under one contract sends nothing', async () => {
  for (const extra of [{ stop: null }, { stop: 2010 }, { stop: 1900 }, { market: 'xau' }]) {
    const { r, book } = await open({}, extra);
    assert.equal(r.status, 'refused', JSON.stringify(extra));
    assert.equal(book.posts.length, 0);
  }
});
test('tastytrade refusing the bracket leaves nothing open', async () => {
  const { r, book } = await open({ refuse: true });
  assert.equal(r.status, 'refused');
  assert.match(r.note, /margin_check_failed/);
  assert.equal(book.positions.length, 0);
});
test('filled with no working stop: closed at once', async () => {
  const { r, book } = await open({ dropStop: true });
  assert.equal(r.status, 'closed', r.note);
  assert.equal(book.positions.length, 0);
});
test('a fill that risks far more than planned is closed at once', async () => {
  const { r, book } = await open({ fill: 2010 });
  assert.equal(r.status, 'closed', r.note);
  assert.equal(book.positions.length, 0);
  assert.equal(stops(book).length, 0);
});
test('not filled: the whole bracket is cancelled', async () => {
  const { r, book } = await open({ shut: true });
  assert.equal(r.status, 'refused', r.note);
  assert.equal(book.orders.filter((q) => !DEAD.has(q.status)).length, 0);
});
test('an answer that never came is not sent again, and is settled from the account', async () => {
  const c = await open({ lost: true });
  assert.equal(c.r.status, 'unconfirmed');
  assert.equal((await T.place(c.x, order, 'U'.repeat(16))).status, 'refused');
  c.now.t += 61e3;
  assert.equal((await T.book(c.x)).trades[0].status, 'open');
  assert.equal(c.book.posts.length, 1);
});
test('the same ticket is never sent twice', async () => {
  const c = await open();
  assert.match((await T.place(c.x, order, ticket)).note, /already/);
  assert.equal(c.book.posts.length, 1);
});
test('a stop moves only closer, and a refused move leaves the old stop', async () => {
  const c = await open();
  await assert.rejects(T.move(c.x, ticket, { stop: 1980, px: 2000 }), /closer/);
  await T.move(c.x, ticket, { stop: 1995, px: 2000 });
  assert.deepEqual(stops(c.book).map((q) => q['stop-trigger']), ['1995']);
  await T.move(c.x, ticket, { stop: 1996, px: 2000 });
  assert.deepEqual(stops(c.book).map((q) => q['stop-trigger']), ['1996']);
  const n = await open({ noMove: true });
  await assert.rejects(T.move(n.x, ticket, { stop: 1995, px: 2000 }), /order_not_editable/);
  assert.deepEqual(stops(n.book).map((q) => q['stop-trigger']), ['1990']);
});
test('close: the position goes, then the stop and target', async () => {
  const c = await open();
  await T.close(c.x, ticket);
  assert.equal(c.book.positions.length, 0);
  assert.equal(c.book.orders.filter((q) => !DEAD.has(q.status)).length, 0);
  assert.equal((await T.book(c.x)).trades[0].status, 'closed');
});
test('a stop that later disappears closes the trade', async () => {
  const c = await open();
  stops(c.book)[0].status = 'Cancelled';
  assert.equal((await T.book(c.x)).trades[0].status, 'closed');
  assert.equal(c.book.positions.length, 0);
});
test('the daily loss limit stops new orders', async () => {
  const c = await open();
  await T.close(c.x, ticket);
  c.book.total = 48600;
  const r = await T.place(c.x, order, 'U'.repeat(16));
  assert.equal(r.status, 'refused');
  assert.match(r.note, /Daily loss limit/);
});
test('the endpoint answers the owner only, from this site only', async () => {
  const run = async (who, req = {}) => {
    const res = { code: 0, body: null, setHeader() {}, status(c) { res.code = c; return res; }, json(b) { res.body = b; return res; } };
    const f = tasty({ badKey: req.badKey });
    await api.handle({ method: 'POST', query: {}, headers: { host: 'site.test', origin: 'https://site.test', ...req.headers }, body: { action: 'book' } }, res,
      { env: req.env || env, db: d1(), fetch: f.fetch, who: async () => who });
    return res;
  };
  assert.equal((await run(null)).code, 401);
  assert.equal((await run({ u: 'macro' })).code, 403);
  assert.equal((await run({ u: 'owner' }, { headers: { origin: 'https://evil.test' } })).code, 403);
  assert.equal((await run({ u: 'owner' }, { env: {} })).body.state, 'setup');
  assert.equal((await run({ u: 'owner' }, { badKey: true, env: { ...env, TASTY_REFRESH_TOKEN: 'wrong' } })).body.state, 'connect');
  assert.equal((await run({ u: 'owner' })).body.state, 'ok');
});

test('two closes at once send one order: a second would open a trade with no stop', async () => {
  const { x, book, r } = await open();
  assert.equal(r.status, 'open');
  const both = await Promise.allSettled([T.close(x, ticket), T.close(x, ticket)]);
  assert.equal(book.positions.length, 0);
  assert.deepEqual(both.map((q) => q.status).sort(), ['fulfilled', 'rejected']);
});

test('a stop moved while the account is being checked does not close the trade', async () => {
  const { x, book, r } = await open();
  assert.equal(r.status, 'open', r.note);
  let moved = false;   // the move lands after the check has read its rows and before it reads the orders
  const during = { ...x, fetch: async (url, init) => { if (!moved && String(url).includes('/orders/live')) { moved = true; await T.move(x, ticket, { stop: 1995, px: 2000 }); } return x.fetch(url, init); } };
  const b = await T.book(during);
  assert.deepEqual([b.trades[0].status, b.trades[0].stop, book.positions.length, stops(book).length], ['open', 1995, 1, 1]);
});
test('nor does a check that lands before the new stop’s number is saved; a stop further away does not count', async () => {
  const { x, book } = await open();
  let seen;
  const during = { ...x, fetch: async (url, init) => { const res = await x.fetch(url, init); if (init.method === 'PUT') seen = (await T.book(x)).trades[0].status; return res; } };
  await T.move(during, ticket, { stop: 1995, px: 2000 });
  assert.deepEqual([seen, book.positions.length, stops(book).length], ['open', 1, 1]);
  stops(book)[0]['stop-trigger'] = '1900'; stops(book)[0].id += 1000;   // ours gone, only a wider one is there
  assert.equal((await T.book(x)).trades[0].status, 'closed');
  assert.equal(book.positions.length, 0);
});
