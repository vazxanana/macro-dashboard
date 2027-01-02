// The OANDA practice connection (api/oanda.js, api/_oanda-practice.js), offline: a stand-in for OANDA and node:sqlite for D1.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';

const require = createRequire(import.meta.url);
const O = require('../api/_oanda-practice.js');
const api = require('../api/oanda.js');

const d1 = () => {
  const db = new DatabaseSync(':memory:');
  const st = (sql, a = []) => ({ bind: (...b) => st(sql, b),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...a).changes) } }),
    all: async () => ({ results: db.prepare(sql).all(...a) }),
    first: async () => db.prepare(sql).get(...a) || null });
  return { prepare: (sql) => st(sql) };
};
const env = { OANDA_PRACTICE_TOKEN: 'practice-token' };

function oanda(o = {}) {
  const book = { trades: [], posts: [], puts: [], closes: [], n: 100, nav: 100000, now: 0 };
  const res = (body, status = 200) => ({ ok: status < 300, status, json: async () => body });
  const fetch = async (url, init = {}) => {
    const u = new URL(url), m = init.method || 'GET', path = u.pathname, body = init.body ? JSON.parse(init.body) : null;
    assert.equal(u.host, 'api-fxpractice.oanda.com', 'only the practice server');
    if (o.badKey) return res({ errorMessage: 'Insufficient authorization' }, 401);
    if (path === '/v3/accounts') return res({ accounts: [{ id: '101-1' }] });
    if (path === '/v3/accounts/101-1/summary') return res({ account: { NAV: String(book.nav), currency: 'GBP' } });
    if (path === '/v3/accounts/101-1/instruments') return res({ instruments: [{ name: 'XAU_USD', displayPrecision: 3, tradeUnitsPrecision: 0, minimumTradeSize: '1' }] });
    if (path === '/v3/accounts/101-1/pricing') return res({ prices: [{ instrument: 'XAU_USD', tradeable: !o.shut, bids: [{ price: '1999.900' }], asks: [{ price: '2000.100' }] }], homeConversions: [{ currency: 'USD', accountLoss: '0.8', accountGain: '0.8' }] });
    if (path === '/v3/accounts/101-1/openTrades') return res({ trades: book.trades });
    if (path === '/v3/accounts/101-1/orders' && m === 'POST') {
      book.posts.push(body.order);
      if (o.refuse) return res({ orderRejectTransaction: { rejectReason: 'INSUFFICIENT_MARGIN' }, errorCode: 'INSUFFICIENT_MARGIN', errorMessage: 'no' }, 400);
      if (o.cancel) return res({ orderCancelTransaction: { reason: 'BOUNDS_VIOLATION' } }, 201);
      const r = body.order, id = String(++book.n);
      book.trades.push({ id, instrument: r.instrument, currentUnits: r.units, openTime: new Date(book.now).toISOString(), stopLossOrder: o.dropStop ? undefined : { price: r.stopLossOnFill.price }, takeProfitOrder: r.takeProfitOnFill && { price: r.takeProfitOnFill.price } });
      if (o.lost) throw Error('socket hang up');
      return res({ orderFillTransaction: { price: '2000.100', tradeOpened: { tradeID: id } } }, 201);
    }
    const one = path.match(/^\/v3\/accounts\/101-1\/trades\/(\d+)\/(orders|close)$/);
    if (one && m === 'PUT') {
      const t = book.trades.find((q) => q.id === one[1]);
      if (one[2] === 'close') { book.closes.push(body); book.trades = book.trades.filter((q) => q !== t); return res({ orderFillTransaction: {} }); }
      book.puts.push(body);
      if (o.noMove) return res({ errorCode: 'STOP_LOSS_ORDER_REJECT', errorMessage: 'no' }, 400);
      if (body.stopLoss) t.stopLossOrder = { price: body.stopLoss.price };
      if (body.takeProfit) t.takeProfitOrder = { price: body.takeProfit.price };
      return res({});
    }
    throw Error('unexpected ' + m + ' ' + path);
  };
  return { book, fetch };
}
const ctx = (o) => {
  const f = oanda(o), now = { t: Date.UTC(2027, 0, 4, 15) };
  f.book.now = now.t;
  return { x: { db: d1(), env, fetch: f.fetch, now: () => now.t, wait: async () => {} }, book: f.book, now };
};
const order = { market: 'xau', side: 'buy', stop: 1990, target: 2020, px: 2000, riskBps: 25, dayBps: 300 };
const ticket = 'T'.repeat(16);
const open = async (o, extra = {}) => { const c = ctx(o); c.r = await O.place(c.x, { ...order, ...extra }, ticket); return c; };

test('a buy goes with its stop and target in the same order, sized in the account’s money, with no label', async () => {
  const { r, book } = await open();
  assert.equal(r.status, 'open', r.note);
  assert.deepEqual(book.posts[0], { type: 'MARKET', instrument: 'XAU_USD', units: '30', timeInForce: 'FOK', positionFill: 'OPEN_ONLY', priceBound: '2004.100',
    stopLossOnFill: { price: '1990.000', timeInForce: 'GTC' }, takeProfitOnFill: { price: '2020.000', timeInForce: 'GTC' } });   // 250 GBP / (10.1 USD × 0.8)
});
test('a sell is a negative size', async () => {
  const { r, book } = await open({}, { side: 'sell', stop: 2010, target: 1980 });
  assert.equal(r.status, 'open', r.note);
  assert.equal(book.posts[0].units, '-30');
});
test('no stop, a wrong stop, an unknown market, a price far from the chart or a shut market sends nothing', async () => {
  for (const [o, extra] of [[{}, { stop: null }], [{}, { stop: 2010 }], [{}, { market: 'mgc' }], [{}, { px: 2100, stop: 2090, target: null }], [{ shut: true }, {}]]) {
    const { r, book } = await open(o, extra);
    assert.equal(r.status, 'refused', JSON.stringify(extra));
    assert.equal(book.posts.length, 0);
  }
});
test('refused or cancelled by OANDA: nothing is open', async () => {
  for (const [o, why] of [[{ refuse: true }, /INSUFFICIENT_MARGIN/], [{ cancel: true }, /BOUNDS_VIOLATION/]]) {
    const { r, book } = await open(o);
    assert.equal(r.status, 'refused');
    assert.match(r.note, why);
    assert.equal(book.trades.length, 0);
  }
});
test('filled with no stop: closed at once', async () => {
  const { r, book } = await open({ dropStop: true });
  assert.equal(r.status, 'closed', r.note);
  assert.equal(book.trades.length, 0);
});
test('an answer that never came is not sent again, and is settled from the account', async () => {
  const c = await open({ lost: true });
  assert.equal(c.r.status, 'unconfirmed');
  assert.equal((await O.place(c.x, order, 'U'.repeat(16))).status, 'refused');
  c.now.t += 61e3;
  assert.equal((await O.book(c.x)).trades[0].status, 'open');
  assert.equal(c.book.posts.length, 1);
});
test('the same ticket is never sent twice', async () => {
  const c = await open();
  assert.match((await O.place(c.x, order, ticket)).note, /already/);
  assert.equal(c.book.posts.length, 1);
});
test('a stop moves only closer, and a refused move leaves the old stop', async () => {
  const c = await open();
  await assert.rejects(O.move(c.x, ticket, { stop: 1980 }), /closer/);
  await O.move(c.x, ticket, { stop: 1995 });
  assert.deepEqual(c.book.puts, [{ stopLoss: { price: '1995.000', timeInForce: 'GTC' } }]);
  const n = await open({ noMove: true });
  await assert.rejects(O.move(n.x, ticket, { stop: 1995 }), /STOP_LOSS_ORDER_REJECT/);
  assert.equal(n.book.trades[0].stopLossOrder.price, '1990.000');
});
test('close, and a trade closed at OANDA', async () => {
  const c = await open();
  await O.close(c.x, ticket);
  assert.deepEqual(c.book.closes, [{ units: 'ALL' }]);
  assert.equal((await O.book(c.x)).trades[0].status, 'closed');
  const d = await open();
  d.book.trades = [];
  assert.equal((await O.book(d.x)).trades[0].status, 'closed');
});
test('a stop that later disappears closes the trade', async () => {
  const c = await open();
  delete c.book.trades[0].stopLossOrder;
  assert.equal((await O.book(c.x)).trades[0].status, 'closed');
  assert.equal(c.book.trades.length, 0);
});
test('the daily loss limit stops new orders', async () => {
  const c = await open();
  await O.close(c.x, ticket);
  c.book.nav = 97200;
  const r = await O.place(c.x, order, 'U'.repeat(16));
  assert.equal(r.status, 'refused');
  assert.match(r.note, /Daily loss limit/);
});
test('the endpoint answers the owner only, from this site only', async () => {
  const run = async (who, req = {}) => {
    const res = { code: 0, body: null, setHeader() {}, status(c) { res.code = c; return res; }, json(b) { res.body = b; return res; } };
    const f = oanda({ badKey: req.badKey });
    await api.handle({ method: 'POST', query: {}, headers: { host: 'site.test', origin: 'https://site.test', ...req.headers }, body: { action: 'book' } }, res,
      { env: req.env || env, db: d1(), fetch: f.fetch, who: async () => who });
    return res;
  };
  assert.equal((await run(null)).code, 401);
  assert.equal((await run({ u: 'macro' })).code, 403);
  assert.equal((await run({ u: 'owner' }, { headers: { origin: 'https://evil.test' } })).code, 403);
  assert.equal((await run({ u: 'owner' }, { env: { OANDA_TOKEN: 'the market data key is not used for orders' } })).body.state, 'setup');
  assert.equal((await run({ u: 'owner' }, { badKey: true })).body.state, 'connect');
  assert.equal((await run({ u: 'owner' })).body.state, 'ok');
});
