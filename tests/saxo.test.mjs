// The Saxo simulator connection (api/saxo.js, api/_saxo.js), offline: a stand-in for Saxo and node:sqlite for D1.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';

const require = createRequire(import.meta.url);
const S = require('../api/_saxo.js');

const d1 = () => {
  const db = new DatabaseSync(':memory:');
  const st = (sql, a = []) => ({ bind: (...b) => st(sql, b),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...a).changes) } }),
    all: async () => ({ results: db.prepare(sql).all(...a) }),
    first: async () => db.prepare(sql).get(...a) || null });
  return { prepare: (sql) => st(sql) };
};
const env = { SAXO_APP_KEY: 'appkey', SAXO_APP_SECRET: 'appsecret', SAXO_TOKEN_KEY: 'k'.repeat(40) };

// a stand-in: one account in USD, gold spot, a market order fills at once and leaves its stop and target working
function saxo(o = {}) {
  const book = { orders: [], positions: [], posts: [], deletes: [], patches: [], n: 100, total: 10000 };
  const json = (body, status = 200) => ({ ok: status < 300, status, json: async () => body, text: async () => JSON.stringify(body) });
  const fetch = async (url, init = {}) => {
    const u = new URL(url), m = init.method || 'GET', path = u.pathname.replace('/sim/openapi', ''), body = init.body && String(init.body).startsWith('{') ? JSON.parse(init.body) : null;
    assert.ok(/^(gateway\.saxobank\.com|sim\.logonvalidation\.net)$/.test(u.host) && (u.host.startsWith('sim.') || u.pathname.startsWith('/sim/')), 'only the simulator: ' + url);
    if (path === '/token') return json({ access_token: 'A' + (++book.n), expires_in: 1200, refresh_token: 'R' + book.n, refresh_token_expires_in: 2400 });
    if (path === '/port/v1/accounts/me') return json({ Data: [{ AccountKey: 'AK', ClientKey: 'CK', Currency: 'USD', Active: true }] });
    if (path === '/port/v1/balances/me') return json({ TotalValue: book.total, Currency: 'USD' });
    if (path === '/ref/v1/instruments') return json({ Data: [{ Identifier: 8176, Symbol: 'XAUUSD', AssetType: 'FxSpot' }] });
    if (path === '/ref/v1/instruments/details/8176/FxSpot') return json({ CurrencyCode: 'USD', AmountDecimals: 0, MinimumTradeSize: 1, SupportedOrderTypes: o.types || ['Market', 'Limit', 'StopIfTraded'], Format: { Decimals: 2 } });
    if (path === '/trade/v1/infoprices') return json({ Quote: o.noPrice ? {} : { Bid: 1999.9, Ask: 2000.1 } });
    if (path === '/port/v1/orders/me') return json({ Data: book.orders });
    if (path === '/port/v1/positions/me') return json({ Data: book.positions.map((p) => ({ PositionId: p.id, PositionBase: { Uic: p.Uic, AssetType: 'FxSpot', Amount: p.Amount } })) });
    if (path === '/trade/v2/orders' && m === 'POST') {
      book.posts.push({ body, headers: init.headers });
      if (o.refuse) return json({ ErrorInfo: { ErrorCode: 'InsufficientMargin' } }, 400);
      if (o.lost) throw Error('socket hang up');
      const id = String(++book.n), related = (body.Orders || []).map((r) => ({ ...r, OrderId: String(++book.n) }));
      const p = book.positions.find((x) => x.Uic === body.Uic), d = (body.BuySell === 'Buy' ? 1 : -1) * body.Amount;
      if (p) p.Amount += d; else book.positions.push({ id: 'P' + id, Uic: body.Uic, Amount: d });
      book.positions = book.positions.filter((x) => x.Amount !== 0);
      if (!o.dropStop) for (const r of related) book.orders.push({ OrderId: r.OrderId, Uic: r.Uic, BuySell: r.BuySell, OpenOrderType: r.OrderType, Price: r.OrderPrice, Amount: r.Amount });
      return json({ OrderId: id, Orders: related.map((r) => ({ OrderId: r.OrderId })) });
    }
    if (path === '/trade/v2/orders' && m === 'PATCH') { book.patches.push(body); const x = book.orders.find((q) => q.OrderId === body.OrderId); x.Price = body.OrderPrice; return json({ OrderId: body.OrderId }); }
    if (path.startsWith('/trade/v2/orders/') && m === 'DELETE') { const id = path.split('/').pop(); book.deletes.push(id); book.orders = book.orders.filter((q) => q.OrderId !== id); return json({}); }
    throw Error('unexpected ' + m + ' ' + path);
  };
  return { book, fetch };
}
const ctx = async (o) => {
  const db = d1(), f = saxo(o), now = { t: Date.UTC(2027, 0, 4, 10) };
  const x = { db, env, fetch: f.fetch, now: () => now.t, wait: async () => {} };
  await S.connect(x, { code: 'c', redirect: 'https://site.test/api/saxo' });
  return { x, f, book: f.book, now };
};
const order = { market: 'xau', side: 'buy', stop: 1990, target: 2020, px: 2000, riskBps: 25, dayBps: 300 };
const ticket = 'T'.repeat(16);

test('the tokens are stored sealed and renewed before they run out', async () => {
  const { x, now } = await ctx();
  const row = await x.db.prepare('SELECT * FROM saxo_link').first();
  assert.ok(!JSON.stringify(row).includes('A101') && !JSON.stringify(row).includes('R101'));
  assert.equal(await S.token(x), 'A101');
  now.t += 17 * 60e3;
  assert.equal(await S.token(x), 'A102');
  now.t += 50 * 60e3;
  await assert.rejects(S.token(x), /Connect Saxo again/);
});

test('an order goes with its stop and target, marked as placed by hand, sized by the risk', async () => {
  const { x, book } = await ctx();
  const r = await S.place(x, order, ticket);
  assert.equal(r.status, 'open', r.note);
  const b = book.posts[0].body;
  assert.equal(b.ManualOrder, true);
  assert.equal(b.Amount, 2);                 // 25.00 at risk, 10.1 a unit
  assert.equal(b.Orders[0].OrderType, 'StopIfTraded');
  assert.equal(b.Orders[0].OrderPrice, 1990);
  assert.equal(b.Orders[0].BuySell, 'Sell');
  assert.equal(b.Orders[1].OrderType, 'Limit');
  assert.equal(book.posts[0].headers['x-request-id'], ticket);
});

test('no stop, a stop on the wrong side or an instrument that takes no stop: nothing is sent', async () => {
  for (const [o, want] of [[{ ...order, stop: null }, /stop/i], [{ ...order, stop: 2010 }, /below/]]) {
    const { x, book } = await ctx();
    const r = await S.place(x, o, ticket);
    assert.equal(r.status, 'refused'); assert.match(r.note, want); assert.equal(book.posts.length, 0);
  }
  const { x, book } = await ctx({ types: ['Market', 'Limit'] });
  assert.match((await S.place(x, order, ticket)).note, /takes no stop/);
  assert.equal(book.posts.length, 0);
});

test('a price that differs from Saxo’s by more than 0.2% is refused; no price from Saxo is said', async () => {
  const a = await ctx();
  assert.match((await S.place(a.x, { ...order, px: 1980, stop: 1970 }, ticket)).note, /differs/);
  assert.equal(a.book.posts.length, 0);
  const b = await ctx({ noPrice: true });
  assert.match((await S.place(b.x, order, ticket)).note, /price was not checked/i);
});

test('a filled order with no working stop is closed at once', async () => {
  const { x, book } = await ctx({ dropStop: true });
  const r = await S.place(x, order, ticket);
  assert.equal(r.status, 'closed'); assert.match(r.note, /no stop/i);
  assert.equal(book.positions.length, 0);
});

test('a lost answer is never sent again, and blocks the next order until the account is read', async () => {
  const { x, book } = await ctx({ lost: true });
  assert.equal((await S.place(x, order, ticket)).status, 'unconfirmed');
  assert.equal((await S.place(x, order, ticket)).status, 'refused');
  assert.match((await S.place(x, order, 'U'.repeat(16))).note, /not confirmed/);
  assert.equal(book.posts.length, 1);
});

test('one open trade a market, and the daily loss limit stops new orders', async () => {
  const a = await ctx();
  await S.place(a.x, order, ticket);
  assert.match((await S.place(a.x, order, 'U'.repeat(16))).note, /already open/);
  const b = await ctx();
  await S.place(b.x, order, ticket); await S.close(b.x, ticket);
  b.book.total = 9700;
  assert.match((await S.place(b.x, order, 'U'.repeat(16))).note, /Daily loss limit/);
});

test('the stop only moves closer, and closing takes the stop and target away', async () => {
  const { x, book } = await ctx();
  await S.place(x, order, ticket);
  await assert.rejects(S.move(x, ticket, { stop: 1985, px: 2000 }), /closer/);
  await S.move(x, ticket, { stop: 1995, px: 2000 });
  assert.equal(book.patches[0].OrderPrice, 1995);
  assert.equal(book.patches[0].Amount, 2);
  await S.close(x, ticket);
  assert.equal(book.positions.length, 0);
  assert.equal(book.orders.length, 0);
});

test('the watch closes a position whose stop is gone, and clears a target left behind', async () => {
  const a = await ctx();
  await S.place(a.x, order, ticket);
  a.book.orders = a.book.orders.filter((q) => q.OpenOrderType !== 'StopIfTraded');
  assert.equal((await S.book(a.x)).trades[0].status, 'closed');
  assert.equal(a.book.positions.length, 0);
  const b = await ctx();
  await S.place(b.x, order, ticket);
  b.book.positions = [];
  await S.book(b.x);
  assert.equal(b.book.orders.length, 0);
});

test('the endpoint answers the owner alone', async () => {
  const H = require('../api/saxo.js');
  const res = () => { const r = { code: 0, body: null, headers: {} }; r.status = (c) => (r.code = c, r); r.json = (b) => (r.body = b, r); r.setHeader = (k, v) => { r.headers[k] = v; }; r.end = () => r; return r; };
  for (const who of [null, { u: 'macro' }]) {
    const r = res();
    await H.handle({ method: 'POST', headers: { origin: 'https://site.test', host: 'site.test' }, body: { action: 'book' }, query: {} }, r, { db: d1(), env, who: async () => who });
    assert.equal(r.code, who ? 403 : 401);
  }
  const r = res();
  await H.handle({ method: 'POST', headers: { origin: 'https://site.test', host: 'site.test' }, body: { action: 'book' }, query: {} }, r, { db: d1(), env: {}, who: async () => ({ u: 'owner' }) });
  assert.equal(r.body.state, 'setup');
});

test('once Saxo took the order, a failed check is "not confirmed", never "refused"', async () => {
  const { x, f } = await ctx();
  let posted = false;
  x.fetch = async (u, i = {}) => { if (posted && u.includes('/orders/me')) return { ok: false, status: 429, json: async () => ({}) }; const r = await f.fetch(u, i); if (i.method === 'POST' && u.endsWith('/trade/v2/orders')) posted = true; return r; };
  assert.equal((await S.place(x, order, ticket)).status, 'unconfirmed');
});

test('a stop that could not be cancelled keeps the trade open until it is gone', async () => {
  const { x, f, book } = await ctx();
  await S.place(x, order, ticket);
  x.fetch = async (u, i = {}) => (i.method === 'DELETE' ? { ok: false, status: 400, json: async () => ({}) } : f.fetch(u, i));
  await assert.rejects(S.close(x, ticket), /not cancelled/);
  assert.equal((await x.db.prepare('SELECT status FROM saxo_trades').first()).status, 'open');
  x.fetch = f.fetch;
  assert.equal((await S.book(x)).trades[0].status, 'closed');
  assert.equal(book.orders.length, 0);
});

test('two closes at once send one order: a second would open a trade with no stop', async () => {
  const { x, book } = await ctx();
  assert.equal((await S.place(x, order, ticket)).status, 'open');
  const both = await Promise.allSettled([S.close(x, ticket), S.close(x, ticket)]);
  assert.equal(book.positions.length, 0);
  assert.deepEqual(both.map((q) => q.status).sort(), ['fulfilled', 'rejected']);
});
