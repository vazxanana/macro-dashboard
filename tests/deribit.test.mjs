// The Deribit test-site connection (api/deribit.js, api/_deribit.js), offline: a stand-in for Deribit and node:sqlite for D1.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';

const require = createRequire(import.meta.url);
const D = require('../api/_deribit.js');
const api = require('../api/deribit.js');

const d1 = () => {
  const db = new DatabaseSync(':memory:');
  const st = (sql, a = []) => ({ bind: (...b) => st(sql, b),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...a).changes) } }),
    all: async () => ({ results: db.prepare(sql).all(...a) }),
    first: async () => db.prepare(sql).get(...a) || null });
  return { prepare: (sql) => st(sql) };
};
function deribit(o = {}) {
  const book = { pos: null, orders: [], sent: [], closes: 0, auths: 0, expired: false };
  const ok = (result) => ({ ok: true, status: 200, json: async () => ({ result }) });
  const no = (code, message, status = 400) => ({ ok: false, status, json: async () => ({ error: { code, message } }) });
  const fetch = async (url, init) => {
    const u = new URL(url), { method, params } = JSON.parse(init.body);
    assert.equal(u.host, 'test.deribit.com', 'only the test site');
    if (method === 'public/auth') { book.auths++; book.expired = false; return o.badKey ? no(13004, 'invalid_credentials') : ok({ access_token: 't', expires_in: 900 }); }
    assert.equal(init.headers.authorization, 'Bearer t');
    if (book.expired) return no(13009, 'unauthorized');
    if (method === 'private/get_account_summary') return ok({ equity: 10000 });
    if (method === 'public/get_instrument') return params.instrument_name === 'XRP_USDC-PERPETUAL' ? no(-32602, 'Invalid params') : ok({ tick_size: 0.5, min_trade_amount: 0.001, is_active: true });
    if (method === 'public/ticker') return ok({ best_bid_price: 99999.5, best_ask_price: 100000, mark_price: o.mark || 100000, state: 'open' });
    if (method === 'private/get_position') return ok(book.pos ? { ...book.pos, size: book.pos.size_currency * 100000 } : { size: 0, size_currency: 0, direction: 'zero' });
    if (method === 'private/get_open_orders_by_instrument') return ok(book.orders.map((q) => ({ ...q })));
    if (method === 'private/buy' || method === 'private/sell') {
      book.sent.push({ method, ...params });
      if (o.refuse) return no(10009, 'not_enough_funds');
      if (!o.reject) {
        book.pos = { direction: method === 'private/buy' ? 'buy' : 'sell', size_currency: params.amount, average_price: o.fill || 100000 };
        book.orders = params.otoco_config.map((q, i) => ({ order_id: 'o' + i, order_type: q.type, direction: q.direction, reduce_only: q.reduce_only, amount: q.amount, trigger_price: q.trigger_price, price: q.price, order_state: q.type === 'stop_market' ? 'untriggered' : 'open' })).filter((q) => !(o.dropStop && q.order_type === 'stop_market'));
      }
      if (o.lost) throw Error('socket hang up');
      return ok({ order: { order_state: o.reject ? 'rejected' : 'filled' }, trades: o.reject ? [] : [{}] });
    }
    if (method === 'private/close_position') { book.closes++; if (!o.noClose) book.pos = null; return ok({ order: {}, trades: [] }); }
    if (method === 'private/cancel_all_by_instrument') { const n = book.orders.length; book.orders = []; return ok(n); }
    if (method === 'private/edit') { if (!o.noMove) Object.assign(book.orders.find((q) => q.order_id === params.order_id), params.trigger_price ? { trigger_price: params.trigger_price } : { price: params.price }); return ok({ order: {}, trades: [] }); }
    throw Error('unexpected ' + method);
  };
  return { book, fetch };
}
const ctx = (o) => {
  const f = deribit(o), now = { t: Date.UTC(2027, 0, 4, 15) };
  return { x: { db: d1(), env: { DERIBIT_CLIENT_ID: 'i', DERIBIT_CLIENT_SECRET: 's' }, fetch: f.fetch, now: () => now.t, wait: async () => {} }, book: f.book, now };
};
const order = { market: 'btc', side: 'buy', stop: 99000, target: 102000, px: 100000, riskBps: 25, dayBps: 300 };
const T = 'T'.repeat(16), U = 'U'.repeat(16);
const row = async (c) => (await D.book(c.x)).trades[0];
const opened = async (o, extra) => { const c = ctx(o); c.r = await D.place(c.x, { ...order, ...extra }, T); return c; };

test('the order carries its stop and target, reduce-only, and is never rounded up', async () => {
  const c = await opened();
  assert.equal(c.r.status, 'open', c.r.note);
  const s = c.book.sent[0];   // 0.25% of 10000 = 25 USDC; 1000 a coin; 0.025
  assert.deepEqual([s.method, s.instrument_name, s.amount, s.linked_order_type, 'label' in s], ['private/buy', 'BTC_USDC-PERPETUAL', 0.025, 'one_triggers_one_cancels_other', false]);
  assert.deepEqual(s.otoco_config, [{ amount: 0.025, direction: 'sell', type: 'stop_market', trigger_price: 99000, trigger: 'mark_price', reduce_only: true }, { amount: 0.025, direction: 'sell', type: 'limit', price: 102000, reduce_only: true }]);
  const d = await opened({}, { target: null });
  assert.equal(d.book.sent[0].linked_order_type, 'one_triggers_other');
  assert.equal(d.r.status, 'open', d.r.note);
});
test('no stop, a wrong stop, a price far from the chart or an unknown market sends nothing', async () => {
  for (const [o, extra] of [[{}, { stop: null }], [{}, { stop: 101000 }], [{ mark: 101000 }, {}], [{}, { market: 'xrp' }], [{}, { market: 'xau' }], [{}, { stop: 1 }]]) {
    const c = await opened(o, extra);
    assert.equal(c.r.status, 'refused', JSON.stringify([o, extra]));
    assert.equal(c.book.sent.length, 0);
  }
});
test('no working stop, or a fill far from the plan, closes the position and removes what is left', async () => {
  for (const o of [{ dropStop: true }, { fill: 101000 }]) {
    const c = await opened(o);
    assert.equal(c.r.status, 'closed', c.r.note);
    assert.deepEqual([c.book.pos, c.book.orders.length, c.book.closes], [null, 0, 1]);
  }
});
test('a stop that disappears later closes the trade; a flat account marks it closed', async () => {
  const c = await opened(); c.book.orders = c.book.orders.filter((q) => q.order_type !== 'stop_market');
  assert.equal((await row(c)).status, 'closed');
  assert.equal(c.book.pos, null);
  const d = await opened(); d.book.pos = null;
  assert.equal((await row(d)).status, 'closed');
  assert.deepEqual([d.book.orders.length, d.book.closes], [0, 0]);
});
test('refused or rejected leaves nothing; a lost answer is not sent again and is found a minute later', async () => {
  for (const o of [{ refuse: true }, { reject: true }]) assert.equal((await opened(o)).r.status, 'refused');
  const c = await opened({ lost: true });
  assert.equal(c.r.status, 'unconfirmed', c.r.note);
  assert.equal((await D.place(c.x, order, U)).status, 'refused');
  c.now.t += 61e3;
  assert.equal((await row(c)).status, 'open');
  assert.equal(c.book.sent.length, 1);
});
test('a stop only moves closer, and the change is read back', async () => {
  const c = await opened();
  await assert.rejects(D.move(c.x, T, { stop: 98000 }), /only move closer/);
  await D.move(c.x, T, { stop: 99500, target: 103000 });
  assert.deepEqual(c.book.orders.map((q) => q.trigger_price || q.price), [99500, 103000]);
  const d = await opened({ noMove: true });
  await assert.rejects(D.move(d.x, T, { stop: 99500 }), /did not confirm/);
});
test('close; an unconfirmed close leaves the stop in place', async () => {
  const c = await opened(); await D.close(c.x, T);
  assert.equal((await row(c)).status, 'closed');
  const d = await opened({ noClose: true });
  await assert.rejects(D.close(d.x, T), /not confirmed/);
  assert.equal(d.book.orders.length, 2);
});
test('an ended token is renewed once', async () => {
  const c = await opened();
  c.book.expired = true;
  assert.equal((await row(c)).status, 'open');
  assert.equal(c.book.auths, 2);
});
test('the route is the owner’s only, and says what is missing', async () => {
  const run = async (who) => { let o = {}; const res = { setHeader() {}, status(s) { o.s = s; return this; }, json(b) { o.b = b; return this; } }; await api.handle({ method: 'POST', headers: { origin: 'https://a', host: 'a' }, query: {}, body: { action: 'book' } }, res, { env: {}, db: d1(), who: async () => who }); return o; };
  assert.equal((await run(null)).s, 401);
  assert.equal((await run({ u: 'macro' })).s, 403);
  assert.equal((await run({ u: 'owner' })).b.state, 'setup');
});
