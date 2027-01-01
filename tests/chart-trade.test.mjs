// node --test tests/chart-trade.test.mjs: trading from X Charts, one ticket copied to the owner's demo accounts (api/_chart-trade.js).
// A pretend broker that keeps its own book; no network.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { kindOf } from '../council/order-kind.mjs';
const require = createRequire(import.meta.url), CT = require('../api/_chart-trade.js'), LINK = require('../api/ctrader-link.js'), SW = require('../api/_obsidian-original-switches.js'), T = CT.T;
const ENV = { CTRADER_CLIENT_ID: 'cid', CTRADER_CLIENT_SECRET: 'secret-app', CTRADER_LINK_KEY: '32-test-character-ctrader-link-key', BLOB_READ_WRITE_TOKEN: 'b' };
function d1() { const q = new DatabaseSync(':memory:'); return { q, prepare(sql) { const s = q.prepare(sql), run = (...x) => ({ meta: { changes: Number(s.run(...x).changes) } }), all = (...x) => ({ results: s.all(...x) }), first = (...x) => s.get(...x) || null; return { run, all, first, bind: (...x) => ({ run: () => run(...x), all: () => all(...x), first: () => first(...x) }) }; } }; }

// accounts: id -> { balance, ccy asset, type, live, book }
function broker(over = {}) {
  const B = { sent: [], urls: new Set(), next: 100, scope: 1, bid: 4000, ask: 4000.2, dropStop: false, fill: true, lose: false, refuse: null, dayNet: 0, floating: 0,
    acc: { 11: { balance: 1e6, asset: 1 }, 12: { balance: 5e6, asset: 2 }, 13: { balance: 2000, asset: 1 }, 99: { balance: 1e6, asset: 1, live: true } }, ...over };
  for (const a of Object.values(B.acc)) Object.assign(a, { positions: [], orders: [], deals: [], history: [], ...a });
  const price = (v) => Math.round(v * 1e5);
  B.WS = class { constructor(url) { B.urls.add(url); this.url = url; setTimeout(() => this.onopen(), 0); }
    close() {}
    send(text) { const m = JSON.parse(text), p = m.payload, type = m.payloadType, A = B.acc[p.ctidTraderAccountId]; B.sent.push({ type, p });
      const out = (t, pl, own = true) => setTimeout(() => this.onmessage({ data: JSON.stringify({ ...(own ? { clientMsgId: m.clientMsgId } : {}), payloadType: t, payload: pl }) }), 0), f = { ctidTraderAccountId: p.ctidTraderAccountId };
      if (type === T.app) return out(2101, null);
      if (type === T.accounts) return out(2150, { permissionScope: B.scope, ctidTraderAccount: Object.entries(B.acc).map(([id, a]) => ({ ctidTraderAccountId: +id, isLive: !!a.live, traderLogin: 5000 + +id })) });
      if (type === T.auth) return out(2103, f);
      if (type === T.trader) return out(2122, { ...f, trader: { balance: A.balance, moneyDigits: 2, depositAssetId: A.asset, accountType: A.type ?? 0 } });
      if (type === T.assets) return out(2113, { ...f, asset: [{ assetId: 1, name: 'USD' }, { assetId: 2, name: 'GBP' }] });
      if (type === T.symbols) return out(2115, { ...f, symbol: [{ symbolId: 41, symbolName: 'XAUUSD', quoteAssetId: 1, enabled: true }] });
      if (type === T.detail) return out(2117, { ...f, symbol: [{ symbolId: 41, digits: 2, lotSize: 10000, minVolume: 100, stepVolume: 100, maxVolume: 1e7, tradingMode: 0 }] });
      if (type === T.convert) return out(2119, { ...f, symbol: [{ symbolId: 7, baseAssetId: 2, quoteAssetId: 1 }] });   // GBP/USD, so dollars to pounds goes backwards
      if (type === T.spots) { out(2128, f); return out(T.spot, { ...f, symbolId: p.symbolId[0], ...(p.symbolId[0] === 7 ? { bid: price(1.25), ask: price(1.2501) } : { bid: price(B.bid), ask: price(B.ask) }) }, false); }
      if (type === T.pnl) return out(2188, { ...f, moneyDigits: 2, positionUnrealizedPnL: A.positions.map((x) => ({ positionId: x.positionId, netUnrealizedPnL: B.floating * 100 })) });
      if (type === T.book) return out(2125, { ...f, position: A.positions, order: A.orders });
      if (type === T.orders) return out(2176, { ...f, order: A.history });
      if (type === T.deals) return out(2134, { ...f, deal: [...A.deals, ...(B.dayNet ? [{ positionId: 1, closePositionDetail: { grossProfit: B.dayNet * 100, moneyDigits: 2 } }] : [])] });
      if (type === T.order) {
        if (B.refuse) return out(2132, { ...f, errorCode: B.refuse });
        const id = B.next++, now = B.fill && p.timeInForce === 1, o = { orderId: id, orderType: p.orderType, limitPrice: p.limitPrice, stopPrice: p.stopPrice, stopLoss: B.dropStop ? undefined : p.stopLoss, takeProfit: p.takeProfit, tradeData: { symbolId: p.symbolId, volume: p.volume, tradeSide: p.tradeSide } };
        A.history.push(o);
        if (now) { const pid = id + 1000; A.positions.push({ positionId: pid, price: B.ask, stopLoss: o.stopLoss, takeProfit: o.takeProfit, tradeData: o.tradeData }); A.deals.push({ orderId: id, positionId: pid }); } else A.orders.push(o);
        if (B.lose) return;
        out(T.exec, { ...f, executionType: 2, order: o }); if (now) out(T.exec, { ...f, executionType: 3, order: o, position: { positionId: id + 1000 } }, false); return; }
      if (type === T.cancel) { A.orders = A.orders.filter((o) => o.orderId !== p.orderId); return out(T.exec, { ...f, executionType: 5 }); }
      if (type === T.amend) { Object.assign(A.positions.find((x) => x.positionId === p.positionId), { stopLoss: p.stopLoss, takeProfit: p.takeProfit }); return out(T.exec, { ...f, executionType: 4 }); }
      if (type === T.change) { const o = A.orders.find((x) => x.orderId === p.orderId); Object.assign(o, { limitPrice: p.limitPrice, stopPrice: p.stopPrice, stopLoss: B.dropStop ? undefined : p.stopLoss, takeProfit: p.takeProfit }); o.tradeData = { ...o.tradeData, volume: p.volume }; return out(T.exec, { ...f, executionType: 4, order: o }); }
      if (type === T.close && p.volume < A.positions.find((x) => x.positionId === p.positionId)?.tradeData.volume) { const z = A.positions.find((x) => x.positionId === p.positionId); z.tradeData = { ...z.tradeData, volume: z.tradeData.volume - p.volume }; return out(T.exec, { ...f, executionType: 3 }); }
      if (type === T.close) { A.positions = A.positions.filter((x) => x.positionId !== p.positionId); A.deals.push({ orderId: B.next++, positionId: p.positionId, closePositionDetail: { grossProfit: 2500, commission: -100, moneyDigits: 2 } }); return out(T.exec, { ...f, executionType: 3 }); }
      throw Error('unexpected message ' + type); } };
  return B;
}
const K = (n) => String(n).padEnd(43, 'k'), FAST = { tries: 4, gap: 5 };
async function desk(B, ids = [11, 12], risk = {}) { const db = d1(); for (const id of ids) await CT.set(db, { key: K(id), accountId: String(id), on: true, riskBps: 50, dayBps: 300, now: 1, ...risk }); return { db, WS: B.WS, env: ENV, token: 'tok', timing: FAST, timeout: 120 }; }
const BUY = { market: 'xau', side: 'buy', kind: 'now', entry: null, stop: 3990, target: 4020, px: 4000.1 }, orders = (B) => B.sent.filter((m) => m.type === T.order).map((m) => m.p);
const TK = 'ticketticket0001';

test('one ticket is copied to every account, each sized by its own balance, currency and risk, always with the stop', async () => {
  const B = broker(), x = await desk(B), r = await CT.submit(x, BUY, TK, [K(11), K(12)]);
  assert.deepEqual(r.map((a) => a.state), ['open', 'open'], JSON.stringify(r));
  const [a, b] = [11, 12].map((id) => orders(B).find((o) => o.ctidTraderAccountId === id));
  // $10,000 at 0.5 % = $50 over at most 11.22 (the stop and a tenth of it): 4 ounces. GBP 50,000 at 0.5 % = GBP 250, a dollar is 0.8 of a pound: 27
  assert.equal(a.volume, 400); assert.equal(b.volume, 2700);
  for (const o of [a, b]) { assert.equal(o.stopLoss, 3990); assert.equal(o.takeProfit, 4020); assert.ok(o.limitPrice >= 4000.2 && o.limitPrice <= 4001.23); }
  for (const y of r) assert.ok(y.risk <= (y.key === K(11) ? 50 : 250));
  assert.deepEqual([...B.urls], ['wss://demo.ctraderapi.com:5036']);
  assert.ok(!B.sent.some((m) => m.type === T.auth && m.p.ctidTraderAccountId === 99), 'the live account is never signed in');
});
test('no label, comment or client id leaves, and the bots do not take a chart order for their own', async () => {
  const B = broker(), x = await desk(B, [11]); await CT.submit(x, BUY, TK, [K(11)]);
  assert.deepEqual(Object.keys(orders(B)[0]).sort(), ['ctidTraderAccountId', 'expirationTimestamp', 'limitPrice', 'orderType', 'stopLoss', 'symbolId', 'takeProfit', 'timeInForce', 'tradeSide', 'volume']);
  assert.equal(kindOf(B.acc[11].history[0]), 'limit');   // V3 = range, Original = market, breakouts = stop
});
test('an account is left out, never given a bigger size: too small, over its daily limit, unreadable day, one net position a market', async () => {
  let B = broker(), x = await desk(B, [13]), r = await CT.preview(x, BUY); assert.equal(r[0].ok, false); assert.match(r[0].why, /Too small/); assert.ok(r[0].need > 20);
  B = broker({ dayNet: -270 }); x = await desk(B, [11]); r = await CT.preview(x, BUY); assert.match(r[0].why, /Daily loss limit/);
  B = broker({ dayNet: -200 }); x = await desk(B, [11]); r = await CT.preview(x, BUY); assert.equal(r[0].ok, true);
  B = broker(); B.acc[11].type = 1; x = await desk(B, [11]); r = await CT.preview(x, BUY); assert.match(r[0].why, /net position/); await assert.rejects(CT.verify(x, '11'), /net position/);
  assert.equal(orders(B).length, 0);
});
test('trades already open from the chart count towards the daily limit', async () => {
  const B = broker(), x = await desk(B, [11], { dayBps: 60 }); assert.equal((await CT.submit(x, BUY, TK, [K(11)]))[0].state, 'open');
  const r = await CT.submit(x, BUY, 'ticketticket0002', [K(11)]); assert.equal(r[0].state, 'skipped'); assert.match(r[0].why, /at risk/); assert.equal(orders(B).length, 1);
});
test('wrong levels, a far price and a market the account lacks send nothing', async () => {
  const B = broker(), x = await desk(B, [11]), w = async (o) => (await CT.submit(x, { ...BUY, ...o }, TK, [K(11)]))[0].why;
  assert.match(await w({ stop: 4010 }), /stop must be below/); assert.match(await w({ target: 3995 }), /target must be above/); assert.match(await w({ side: 'sell' }), /stop must be above/);
  assert.match(await w({ stop: 4000.05 }), /inside the spread/); assert.match(await w({ px: 4100 }), /too far/); assert.match(await w({ market: 'eurusd', px: 1.1, stop: 1.09 }), /not found/);
  assert.match(await w({ kind: 'limit', entry: 4005 }), /already there/); assert.equal(orders(B).length, 0);
});
test('a ticket sent twice opens one trade an account', async () => {
  const B = broker(), x = await desk(B, [11]), r = await Promise.all([1, 2].map(() => CT.submit(x, BUY, TK, [K(11)])));
  assert.deepEqual(r.map((y) => y[0].state).sort(), ['open', 'skipped']); assert.equal(orders(B).length, 1);
});
test('a fill whose stop the broker did not keep is closed at once; a resting order without one is cancelled', async () => {
  let B = broker({ dropStop: true }), x = await desk(B, [11]), r = await CT.submit(x, BUY, TK, [K(11)]); assert.equal(r[0].state, 'closed'); assert.equal(B.acc[11].positions.length, 0);
  B = broker({ dropStop: true }); x = await desk(B, [11]); r = await CT.submit(x, { ...BUY, kind: 'limit', entry: 3995 }, TK, [K(11)]); assert.match(r[0].why, /cancelled/); assert.equal(B.acc[11].orders.length, 0);
});
test('"Now" that is not filled is taken back, and never rests longer than a minute', async () => {
  const B = broker({ fill: false }), x = await desk(B, [11]), r = await CT.submit(x, BUY, TK, [K(11)]);
  assert.equal(r[0].state, 'missed'); assert.equal(B.acc[11].orders.length, 0); assert.ok(orders(B)[0].expirationTimestamp - Date.now() <= 60e3); assert.deepEqual((await CT.book(x)).trades, []);
});
test('a refusal is told; a lost answer is never sent again and is found again by the broker’s own order list', async () => {
  let B = broker({ refuse: 'NOT_ENOUGH_MONEY' }), x = await desk(B, [11]), r = await CT.submit(x, BUY, TK, [K(11)]); assert.equal(r[0].state, 'refused'); assert.match(r[0].why, /NOT_ENOUGH_MONEY/);
  B = broker({ lose: true }); x = await desk(B, [11]); r = await CT.submit(x, BUY, TK, [K(11)]); assert.equal(r[0].state, 'unconfirmed'); assert.equal(orders(B).length, 1);
  x.db.q.exec('UPDATE chart_orders SET at=at-20000'); const b = await CT.book(x); assert.equal(b.trades[0].copies[0].state, 'open'); assert.equal(b.trades[0].copies[0].stop, 3990);
});
test('the stop moves closer only, the target stays, and closing closes every copy and nothing else', async () => {
  const B = broker(), x = await desk(B); await CT.submit(x, BUY, TK, [K(11), K(12)]);
  B.acc[11].positions.push({ positionId: 7, price: 3900, stopLoss: 3800, tradeData: { symbolId: 41, volume: 100, tradeSide: 1 } });   // a bot's own trade
  let r = await CT.manage(x, { ticket: TK, act: 'stop', price: 3980 }); assert.ok(r.every((y) => /closer/.test(y.why)));
  r = await CT.manage(x, { ticket: TK, act: 'breakeven' }); assert.ok(r.every((y) => /Not in profit/.test(y.why)));
  assert.equal(B.sent.filter((m) => m.type === T.amend).length, 0);
  r = await CT.manage(x, { ticket: TK, act: 'stop', price: 3995 }); assert.ok(r.every((y) => y.state === 'moved')); assert.equal(B.acc[12].positions[0].stopLoss, 3995); assert.equal(B.acc[12].positions[0].takeProfit, 4020);
  B.bid = 4010; B.ask = 4010.2; r = await CT.manage(x, { ticket: TK, act: 'breakeven' }); assert.ok(r.every((y) => y.stop === 4000.2));
  r = await CT.manage(x, { ticket: TK, act: 'close' }); assert.deepEqual(r.map((y) => y.state), ['closed', 'closed']); assert.deepEqual(B.acc[11].positions.map((p) => p.positionId), [7]);
  const b = await CT.book(x); assert.equal(b.trades.length, 0); assert.deepEqual(b.done.map((d) => d.net), [24, 24]);
});
test('order book completeness distinguishes a hidden submission from a resolved close', async () => {
  const B = broker(), x = await desk(B, [11]);
  assert.equal((await CT.book(x)).incomplete, false);
  await CT.submit(x, BUY, TK, [K(11)]);
  const add = x.db.q.prepare("INSERT INTO chart_orders(ticket,account_key,account_id,market,side,kind,status,at) VALUES(?,?,'11','xau','buy','now','sending',?)");
  add.run('ticketticket0002', K(11), Date.now());
  const pending = await CT.book(x);
  assert.equal(pending.trades.length, 1);
  assert.equal(pending.incomplete, true);
  x.db.q.exec("UPDATE chart_orders SET status='cancelled' WHERE status='sending'");
  assert.equal((await CT.book(x)).incomplete, false);
  await CT.manage(x, { ticket: TK, act: 'close' });
  const complete = await CT.book(x);
  assert.equal(complete.incomplete, false);
  assert.equal(complete.done.length, 1);
});
test('unread copies flag the book as incomplete even when another account responds', async () => {
  const B = broker(), x = await desk(B);
  await CT.submit(x, BUY, TK, [K(11), K(12)]);
  delete B.acc[12];
  const book = await CT.book(x);
  assert.equal(book.incomplete, true);
  assert.equal(book.bad.length, 1);
  assert.deepEqual(book.trades[0].copies.map(c => c.state).sort(), ['open','unread']);
});
test('an order book at the 200 copy cap can only be complete if no copies were omitted', async () => {
  const B = broker(), x = await desk(B, [11]);
  await CT.submit(x, BUY, TK, [K(11)]);
  const add = x.db.q.prepare('INSERT INTO chart_orders(ticket,account_key,account_id,market,side,kind,status,at,order_id,position_id,price) SELECT ?,account_key,account_id,market,side,kind,status,at,order_id,position_id,price FROM chart_orders WHERE ticket=?');
  for (let i = 2; i <= 200; i++) add.run(String(i).padStart(16,'0'), TK);
  assert.equal((await CT.book(x)).incomplete, false);
  add.run('ticketticket0201', TK);
  const clipped = await CT.book(x);
  assert.equal(clipped.trades.length, 200);
  assert.equal(clipped.incomplete, true);
});
test('a resting order is cancelled on every account; once filled it is followed', async () => {
  const B = broker(), x = await desk(B), o = { ...BUY, kind: 'limit', entry: 3995 }; let r = await CT.submit(x, o, TK, [K(11), K(12)]); assert.deepEqual(r.map((y) => y.state), ['resting', 'resting']); assert.equal(orders(B)[0].limitPrice, 3995);
  const w = B.acc[11].orders.pop(); B.acc[11].positions.push({ positionId: 555, price: 3995, stopLoss: 3990, tradeData: w.tradeData }); B.acc[11].deals.push({ orderId: w.orderId, positionId: 555 });
  const b = await CT.book(x); assert.deepEqual(b.trades[0].copies.map((c) => c.state).sort(), ['open', 'resting']);
  r = await CT.manage(x, { ticket: TK, act: 'cancel' }); assert.deepEqual(r.map((y) => y.state).sort(), ['cancelled', 'open']); assert.equal(B.acc[12].orders.length, 0); assert.equal(B.acc[11].positions.length, 1);
});
test('position-only close refuses waiting orders and cancel refuses filled copies after a price change', async () => {
  const B = broker(), x = await desk(B);
  await CT.submit(x, { ...BUY, kind: 'limit', entry: 3995 }, TK, [K(11), K(12)]);
  const manage = (act, key) => CT.manage(x, { ticket: TK, act, key });
  const blocked = await manage('close-open');
  assert.equal(blocked.length, 2);
  assert.ok(blocked.every(r => r.state === 'resting' && r.why));
  const w = B.acc[11].orders.pop();
  B.acc[11].positions.push({ positionId: 555, price: 3995, stopLoss: 3990, tradeData: w.tradeData });
  B.acc[11].deals.push({ orderId: w.orderId, positionId: 555 });
  const [filled] = await manage('cancel', K(11));
  assert.equal(filled.state, 'open'); assert.ok(filled.why);
  assert.equal(B.sent.some(m => m.type === T.close || m.type === T.cancel), false);
  const mixed = await manage('close-open');
  assert.deepEqual(mixed.map(r => r.state).sort(), ['closed', 'resting']);
  assert.equal(B.acc[11].positions.length, 0);
  assert.equal(B.acc[12].orders.length, 1);
  assert.equal(B.sent.filter(m => m.type === T.cancel).length, 0);
  assert.equal(B.sent.filter(m => m.type === T.close).length, 1);
  assert.equal((await manage('close', K(12)))[0].state, 'cancelled');
});
test('chart-manage position-only close is owner-only, same-origin and respects the requested account', async () => {
  const B = broker(), x = await desk(B);
  await CT.submit(x, BUY, TK, [K(11), K(12)]);
  const close = (body = {}, opts) => ask(B, x.db, { action: 'chart-manage', trade: TK, act: 'close-open', account: K(12), ...body }, opts);
  assert.equal((await close({}, { u: 'fred' })).code, 403);
  assert.equal((await close({}, { origin: 'https://evil.test' })).code, 403);
  assert.equal((await close({ account: 'invalid' })).code, 400);
  assert.equal((await close({ trade: 'invalid' })).code, 400);
  assert.equal(B.sent.some(m => m.type === T.close || m.type === T.cancel), false);
  const r = await close();
  assert.equal(r.code, 200);
  assert.deepEqual(r.body.results.map(x => x.state), ['closed']);
  assert.equal(B.acc[11].positions.length, 1);
  assert.equal(B.acc[12].positions.length, 0);
});
test('reviewed ticket requests reject invalid copy lists before the broker and bind the exact current set', async () => {
  const B = broker(), x = await desk(B), keys = [K(11), K(12)];
  await CT.submit(x, BUY, TK, keys);
  const count = B.sent.length;
  const go = (expectedKeys, extra = {}) => ask(B, x.db, { action: 'chart-manage', trade: TK, act: 'close-open', expectedKeys, ...extra });
  for (const bad of [[], null, 'bad', {}, [K(11), K(11)], ['invalid'], [null], Array.from({length:13}, (_,i) => K(i+1))])
    assert.equal((await go(bad)).code, 400);
  for (const extra of [{ account: K(11) }, { account: null }, { act: 'half' }, { act: 'edit', stop: 3991 }])
    assert.equal((await go(keys, extra)).code, 400);
  for (const changed of [[K(11)], [K(11), K(13)], [...keys, K(13)]]) {
    const r = await go(changed);
    assert.equal(r.code, 409); assert.match(r.body.error, /review/i);
  }
  assert.equal((await go(keys, { act: 'cancel' })).code, 409);
  assert.equal((await go(keys, { trade: 'ticketticket2222' })).code, 409);
  assert.equal(B.sent.length, count);
  assert.deepEqual((await go([...keys].reverse())).body.results.map(r => r.state), ['closed', 'closed']);
});
test('reviewed cancel and position close both reject mixed copied states, while flatten deliberately handles both', async () => {
  const B = broker(), x = await desk(B), keys = [K(11), K(12)];
  await CT.submit(x, { ...BUY, kind: 'limit', entry: 3995 }, TK, keys);
  const go = act => ask(B, x.db, { action: 'chart-manage', trade: TK, act, expectedKeys: keys });
  assert.equal((await go('close-open')).code, 409);
  const w = B.acc[11].orders.pop();
  B.acc[11].positions.push({ positionId: 555, price: 3995, stopLoss: 3990, tradeData: w.tradeData });
  B.acc[11].deals.push({ orderId: w.orderId, positionId: 555 });
  await CT.book(x);
  const count = B.sent.length;
  for (const act of ['close-open', 'cancel']) assert.equal((await go(act)).code, 409);
  assert.equal(B.sent.length, count);
  assert.deepEqual((await go('close')).body.results.map(r => r.state).sort(), ['cancelled', 'closed']);
});
test('reviewed cancel accepts all matching waiting copies', async () => {
  const B = broker(), x = await desk(B), keys = [K(11), K(12)];
  await CT.submit(x, { ...BUY, kind: 'limit', entry: 3995 }, TK, keys);
  const r = await ask(B, x.db, { action: 'chart-manage', trade: TK, act: 'cancel', expectedKeys: keys });
  assert.deepEqual(r.body.results.map(y => y.state), ['cancelled', 'cancelled']);
});
// Exercise the reviewed position controls against the demo endpoint with the fake broker above.
async function positionReview(act, ids = [11,12]) {
  const B = broker(), x = await desk(B, ids), expectedKeys = ids.map(K);
  await CT.submit(x, BUY, TK, expectedKeys);
  const snapshot = await CT.book(x);
  assert.equal(snapshot.checkedHalfRemainders,true);
  const copies = snapshot.trades[0].copies;
  const expectedLots = Object.fromEntries(copies.map(c => [c.key, c.lots]));
  const go = (extra = {}) => ask(B, x.db, { action:'chart-manage', trade:TK, act, expectedKeys, expectedLots, ...extra });
  B.bid = 4005; B.ask = 4005.2;
  return { B, x, go, expectedLots, writes: () => B.sent.filter(m => [T.amend,T.close].includes(m.type)) };
}
test('verified half-close remainders can protect the same copies only at the new size', async () => {
  const {go,writes,x}=await positionReview('half');
  const result=await go();
  assert.equal(result.code,200);
  const expectedLots=Object.fromEntries(result.body.results.map(r=>[r.key,r.remainingLots]));
  assert.equal((await go({act:'breakeven'})).code,409);
  assert.equal(writes().length,2);
  const fresh=await CT.book(x);
  assert.deepEqual(Object.fromEntries(fresh.trades[0].copies.map(c=>[c.key,c.lots])),expectedLots);
  const moved=await go({act:'breakeven',expectedLots});
  assert.equal(moved.code,200);
  assert.deepEqual(moved.body.results.map(r=>[r.state,r.stop]),[['moved',4000.2],['moved',4000.2]]);
  assert.deepEqual(writes().map(w=>w.type),[T.close,T.close,T.amend,T.amend]);
});
for (const act of ['half','breakeven']) {
  test('guarded '+act+' rejects stale or missing lots across the entire set', async () => {
    const {B,go,expectedLots,writes} = await positionReview(act);
    const sent = B.sent.length;
    for (const bad of [undefined,null,{}, {...expectedLots,[K(11)]:'1'}])
      assert.equal((await go({expectedLots:bad})).code,400);
    assert.equal(B.sent.length,sent);
    B.acc[12].positions[0].tradeData.volume -= 100;
    assert.equal((await go()).code,409);
    B.acc[12].positions = [];
    assert.equal((await go()).code,409);
    assert.equal(writes().length,0);
  });
  test('guarded '+act+' verifies the remaining demo positions and prevents a repeated change', async () => {
    const {B,x,go,writes} = await positionReview(act);
    const r = await go();
    assert.equal(r.code,200);
    assert.equal(r.body.results.length,2);
    for (const v of r.body.results) {
      assert.equal(v.state,act==='half'?'part':'moved');
      if (act==='breakeven') assert.equal(v.stop,4000.2);
      else assert.equal(v.remainingLots,(await CT.book(x)).trades[0].copies.find(c=>c.key===v.key).lots);
    }
    await go();
    assert.equal(writes().length,2);
    for (const id of [11,12]) assert.ok(B.acc[id].positions[0].tradeData.volume>0);
  });
}
test('simultaneous guarded half requests cannot both execute in one worker', async () => {
  const {go,writes} = await positionReview('half',[11]);
  const responses = await Promise.all([go(),go()]);
  assert.deepEqual(responses.map(r => r.code).sort(),[200,409]);
  assert.equal(writes().length,1);
});
for (const [act,problem] of [['half','gone'],['half','overfilled'],['breakeven','gone'],['breakeven','no stop'],['breakeven','invalid stop']]) {
  test('guarded '+act+' does not claim success after '+problem, async () => {
    const {B,go,writes} = await positionReview(act,[11]);
    const send = B.WS.prototype.send;
    B.WS.prototype.send = function(text) {
      send.call(this,text);
      if (![T.close,T.amend].includes(JSON.parse(text).payloadType)) return;
      const list = B.acc[11].positions;
      if (problem==='gone') list.pop();
      else if (problem==='overfilled') list[0].tradeData.volume -= 100;
      else list[0].stopLoss = problem==='no stop' ? undefined : 'unknown';
    };
    const r = await go();
    assert.equal(writes().length,1);
    assert.ok(r.body.results[0].why);
    assert.equal(r.body.results[0].state,undefined);
  });
}
test('an account switched off, or an approval for viewing only, sends nothing', async () => {
  const B = broker(), x = await desk(B, [11]); await CT.set(x.db, { key: K(11), accountId: '11', on: false, riskBps: 50, dayBps: 300, now: 2 }); assert.deepEqual(await CT.submit(x, BUY, TK, [K(11)]), []);
  B.scope = 0; const y = await desk(B, [11]); await assert.rejects(CT.submit(y, BUY, TK, [K(11)]), /trading access/);
  const z = await desk(broker(), [99]); assert.match((await CT.submit(z, BUY, TK, [K(99)]))[0].why, /no longer connected/); assert.equal(orders(B).length, 0);
});
test('V3 learns that the account is shared', async () => { const db = d1(); assert.equal(await SW.otherOn(db, K(11)), false); await CT.set(db, { key: K(11), accountId: '11', on: true, riskBps: 25, dayBps: 300, now: 1 }); assert.equal(await SW.otherOn(db, K(11)), true); });

// the endpoint
const reply = () => { const r = { headers: {} }; r.setHeader = (k, v) => { r.headers[k] = v; }; r.status = (n) => { r.code = n; return r; }; r.json = (b) => { r.body = b; return r; }; return r; };
async function ask(B, db, body, { u = 'owner', origin = 'https://x.test', scope = 'trade' } = {}) {
  const r = reply(), box = LINK._t.seal(ENV, { accessToken: 'tok-private', refreshToken: 'ref-private', exp: Date.now() + 1e7, scope }), get = async (k) => (k === 'obsidian-owner-execution-link-v1' + (u === 'macro' ? ':macro' : '') && scope === 'trade' ? { box } : null);
  const accounts = Object.entries(B.acc).map(([id, a]) => ({ id, login: 'x' + (5000 + +id), live: !!a.live, demoEligible: !a.live }));
  await LINK.handle({ method: 'POST', headers: { host: 'x.test', ...(origin ? { origin } : {}) }, body }, r, { env: ENV, WS: B.WS, demoDb: db, deps: { who: async () => (u ? { u } : null), store: { get, set: async () => {} }, readAccounts: async () => accounts, chartTiming: FAST } });
  return r;
}
test('only the owner, from the site itself; settings are kept to their limits and a live account cannot be switched on', async () => {
  const B = broker(), db = d1();
  for (const a of ['chart-accounts', 'chart-set', 'chart-preview', 'chart-send', 'chart-book', 'chart-manage', 'chart-master']) { assert.equal((await ask(B, db, { action: a }, { u: 'fred' })).code, 403); assert.equal((await ask(B, db, { action: a }, { u: null })).code, 401); assert.equal((await ask(B, db, { action: a }, { origin: 'https://evil.test' })).code, 403); assert.equal((await ask(B, db, { action: a }, { origin: null })).code, 403); }
  const l = (await ask(B, db, { action: 'chart-accounts' })).body.accounts; assert.equal(l.length, 4); assert.ok(l.every((a) => !a.on && !('id' in a)));
  const demo = l.find((a) => a.tail === '5011'), live = l.find((a) => a.kind === 'live'), on = (a, o) => ask(B, db, { action: 'chart-set', account: a.key, on: true, riskBps: 50, dayBps: 300, ...o });
  assert.equal((await on(live)).code, 403); assert.equal((await on(demo, { riskBps: 101 })).code, 400); assert.equal((await on(demo, { dayBps: 5000 })).code, 400);
  assert.equal((await on(demo)).body.accounts.find((a) => a.key === demo.key).on, true);
  assert.equal((await ask(B, db, { action: 'chart-book' }, { scope: 'view' })).body.state, 'reconnect');
  const { stop, ...bare } = BUY; assert.equal((await ask(B, db, { action: 'chart-preview', ...bare })).code, 400);
  const p = await ask(B, db, { action: 'chart-preview', ...BUY }); assert.equal(p.body.plans[0].ok, true); assert.ok(p.body.ticket); assert.equal(orders(B).length, 0, 'a check sends nothing');
  assert.match(p.body.reviewId, /^[A-Za-z0-9_-]{16}$/);
  assert.equal((await ask(B, db, { action: 'chart-send', ticket: p.body.reviewId })).code, 400);
  assert.equal(orders(B).length, 0);
  assert.equal((await ask(B, db, { action: 'chart-send', ticket: p.body.ticket.slice(0, -2) + 'xx' })).code, 400);
  const s = await ask(B, db, { action: 'chart-send', ticket: p.body.ticket }); assert.equal(s.body.results[0].state, 'open', JSON.stringify(s.body));
  assert.equal((await ask(B, db, { action: 'chart-send', ticket: p.body.ticket })).body.results[0].state, 'skipped');
  const b = await ask(B, db, { action: 'chart-book' }); assert.equal(b.body.trades.length, 1); assert.doesNotMatch(JSON.stringify([p.body, s.body, b.body]), /tok-private|ref-private|secret-app/);
  assert.equal(b.body.trades[0].ticket, p.body.reviewId);
  assert.equal(JSON.stringify(b.body).includes(p.body.ticket), false);
  assert.equal((await ask(B, db, { action: 'chart-manage', trade: b.body.trades[0].ticket, act: 'close' })).body.results[0].state, 'closed');
});
test('reviewed demo settings reject stale limits, enabled copies and master roles without side effects', async () => {
  const B = broker(), db = d1(), call = body => ask(B, db, body);
  const read = async () => (await call({ action: 'chart-accounts' })).body;
  const start = await read(), [a,b] = ['5011','5012'].map(t => start.accounts.find(x => x.tail === t).key);
  assert.match(start.settingsVersion, /^[A-Za-z0-9_-]{22}$/);
  assert.equal((await read()).settingsVersion, start.settingsVersion);
  const set = (expectedSettings, patch = {}) => call({ action:'chart-set', account:a, on:false, riskBps:50, dayBps:300, expectedSettings, ...patch });
  const pick = (account, expectedSettings) => call({ action:'chart-master', account, expectedSettings });
  const first = await set(start.settingsVersion);
  assert.equal(first.code, 200);
  assert.notEqual(first.body.settingsVersion, start.settingsVersion);
  assert.equal((await set(start.settingsVersion,{ account:b, on:true })).code, 409);
  assert.equal((await pick(b,start.settingsVersion)).code, 409);
  assert.deepEqual(await read(),first.body);
  const next = await set(first.body.settingsVersion,{ dayBps:400 });
  assert.equal(next.code, 200);
  assert.notEqual(next.body.settingsVersion,first.body.settingsVersion);
  const enabled = await set(next.body.settingsVersion,{dayBps:400, on:true});
  assert.equal(enabled.code, 200);
  assert.notEqual(enabled.body.settingsVersion,next.body.settingsVersion);
  const master = await pick(a,enabled.body.settingsVersion);
  assert.equal(master.code, 200);
  assert.notEqual(master.body.settingsVersion,enabled.body.settingsVersion);
  assert.equal((await pick(null,enabled.body.settingsVersion)).code, 409);
  assert.equal((await set(enabled.body.settingsVersion)).code, 409);
  assert.equal((await read()).master.key,a);
  const cleared = await pick(null,master.body.settingsVersion);
  assert.equal(cleared.code,200);
  assert.equal(cleared.body.master,null);
  assert.equal(cleared.body.settingsVersion,enabled.body.settingsVersion);
  assert.equal(orders(B).length,0);
});
test('malformed and cross-member settings versions cannot update demo settings', async () => {
  const B = broker(), db = d1(), read = async u => (await ask(B,db,{action:'chart-accounts'},{u})).body;
  const own = await read('owner'), other = await read('macro'), a = own.accounts.find(x=>x.kind==='demo').key;
  for (const body of [{action:'chart-master',account:a},{action:'chart-set',account:a,on:true,riskBps:20,dayBps:400}]) {
    for (const expectedSettings of [null, true, {}, [], '', 'x'.repeat(23), '!'.repeat(22)])
      assert.equal((await ask(B,db,{...body,expectedSettings})).code,400);
    assert.equal((await ask(B,db,{...body,expectedSettings:other.settingsVersion})).code,409);
  }
  assert.deepEqual(await read('owner'),own);
  delete B.acc[11];
  const missing = own.accounts.find(x=>x.tail==='5011').key;
  assert.equal((await ask(B,db,{action:'chart-set',account:missing,on:false,riskBps:20,dayBps:400,expectedSettings:own.settingsVersion})).code,409);
});
test('a demo preview cannot change its master or silently apply typed lots to other accounts', async () => {
  const B = broker(), db = d1(), call = body => ask(B, db, body);
  const accounts = (await call({ action: 'chart-accounts' })).body.accounts;
  const [a, b] = ['5011', '5012'].map(t => accounts.find(r => r.tail === t).key);
  for (const account of [a, b]) assert.equal((await call({ action: 'chart-set', account, on: true, riskBps: 50, dayBps: 300 })).code, 200);
  const pick = account => call({ action: 'chart-master', account });
  for (const [before, after] of [[a, null], [a, b], [null, b]]) {
    assert.equal((await pick(before)).code, 200);
    const { ticket, plans } = (await call({ action: 'chart-preview', ...BUY, lots: 0.01 })).body;
    assert.ok(ticket); assert.equal(plans.filter(p => p.ok).length, 2);
    assert.equal((await pick(after)).code, 200);
    const response = await call({ action: 'chart-send', ticket });
    assert.equal(response.code, 409); assert.match(response.body.error, /size again/);
    assert.equal(orders(B).length, 0);
  }
});
test('a changed risk, daily limit or enabled copy requires a new preview before any order is sent', async () => {
  const B = broker(), db = d1(), call = body => ask(B, db, body);
  const accounts = (await call({ action: 'chart-accounts' })).body.accounts;
  const [a, b] = ['5011', '5012'].map(t => accounts.find(r => r.tail === t).key);
  const set = (account, patch = {}) => call({ action: 'chart-set', account, on: true, riskBps: 50, dayBps: 300, ...patch });
  await set(a);
  for (const patch of [{ riskBps: 55 }, { dayBps: 400 }, { on: false }]) {
    assert.equal((await set(b)).code, 200);
    const { ticket, plans } = (await call({ action: 'chart-preview', ...BUY })).body;
    assert.ok(ticket); assert.equal(plans.filter(p => p.ok).length, 2);
    assert.equal((await set(b, patch)).code, 200);
    const response = await call({ action: 'chart-send', ticket });
    assert.equal(response.code, 409); assert.match(response.body.error, /size again/);
    assert.equal(orders(B).length, 0);
  }
  const { ticket } = (await call({ action: 'chart-preview', ...BUY })).body;
  assert.equal((await call({ action: 'chart-send', ticket })).body.results[0].state, 'open');
  assert.equal(orders(B).length, 1);
});
test('the owner chooses a master: a demo account, switched on with it; without room on the master no ticket is given; off ends it', async () => {
  const B = broker(), db = d1(), l = (await ask(B, db, { action: 'chart-accounts' })).body, by = (t) => l.accounts.find((a) => a.tail === t).key, pick = (account) => ask(B, db, { action: 'chart-master', account }); assert.equal(l.master, null);
  assert.equal((await pick(l.accounts.find((a) => a.kind === 'live').key)).code, 403); assert.equal((await pick('x')).code, 400); assert.equal((await pick(K(1))).code, 404); assert.equal((await ask(B, db, { action: 'chart-master' })).code, 400);
  let r = (await pick(by('5011'))).body; assert.equal(r.master.key, by('5011')); assert.equal(r.accounts.find((a) => a.tail === '5011').on, true); assert.ok(r.accounts.every((a) => !('id' in a) && !('login' in a)));
  await ask(B, db, { action: 'chart-set', account: by('5012'), on: true, riskBps: 50, dayBps: 300 }); assert.ok((await ask(B, db, { action: 'chart-preview', ...BUY })).body.ticket);
  B.acc[11].balance = 100; r = (await ask(B, db, { action: 'chart-preview', ...BUY })).body; assert.equal(r.ticket, undefined); assert.equal(Object.hasOwn(r,'reviewId'), false); assert.equal(r.plans.filter((p) => p.ok).length, 1); assert.deepEqual((await ask(B, db, { action: 'chart-book' })).body.missed, []);
  r = (await ask(B, db, { action: 'chart-set', account: by('5011'), on: false, riskBps: 25, dayBps: 300 })).body; assert.equal(r.master, null);
});
test('an open trade is changed on every copy at once: stop closer, target moved or taken off; a looser stop changes nothing', async () => {
  const B = broker(), x = await desk(B); await CT.submit(x, BUY, TK, [K(11), K(12)]); const go = (o) => CT.manage(x, { ticket: TK, act: 'edit', ...o }), at = (id) => B.acc[id].positions[0];
  assert.deepEqual((await go({ stop: 3995, target: 4030 })).map((r) => r.state), ['moved', 'moved']); for (const id of [11, 12]) { assert.equal(at(id).stopLoss, 3995); assert.equal(at(id).takeProfit, 4030); } assert.equal(B.sent.filter((m) => m.type === T.amend).length, 2);
  assert.ok((await go({ stop: 3985, target: 4050 })).every((r) => /only be moved closer/.test(r.why))); assert.ok((await go({ target: 3999 })).every((r) => /above/.test(r.why))); assert.ok((await go({ entry: 3990 })).every((r) => /Already filled/.test(r.why))); assert.equal(at(11).takeProfit, 4030);
  await go({ target: null }); assert.equal(at(11).takeProfit, undefined); assert.equal(at(11).stopLoss, 3995); assert.equal((await CT.book(x)).trades[0].copies[0].target, null);
  assert.deepEqual((await CT.manage(x, { ticket: TK, act: 'half' })).map((r) => r.state), ['part', 'part']); assert.equal(at(11).tradeData.volume, 200); assert.equal(at(12).tradeData.volume, 1400); { const h = (await CT.book(x)).trades[0].copies.find((y) => y.key === K(11)); assert.equal(h.lots, 0.02, 'the size shown is what is still open'); assert.ok(h.risk <= 25); }
  await CT.manage(x, { ticket: TK, act: 'half' }); assert.ok(/Too small/.test((await CT.manage(x, { ticket: TK, act: 'half' }))[0].why)); assert.equal(at(11).tradeData.volume, 100);
});
test('a waiting order is moved and sized again, so its risk stays the account’s own; it never loses its stop', async () => {
  const B = broker(), x = await desk(B), o = { ...BUY, kind: 'limit', entry: 3995, stop: 3985 }; await CT.submit(x, o, TK, [K(11), K(12)]); const at = (id) => B.acc[id].orders[0], go = (v) => CT.manage(x, { ticket: TK, act: 'edit', ...v }); assert.equal(at(11).tradeData.volume, 500);
  const r = await go({ entry: 3990, stop: 3970, target: 4040 }); assert.deepEqual(r.map((y) => y.state), ['moved', 'moved'], JSON.stringify(r)); assert.equal(at(11).tradeData.volume, 200); assert.equal(at(11).limitPrice, 3990); assert.equal(at(11).stopLoss, 3970); assert.equal(at(12).takeProfit, 4040); assert.ok(r[0].risk <= 50);
  const c = (await CT.book(x)).trades[0].copies.find((y) => y.key === K(11)); assert.deepEqual([c.lots, c.price, c.stop, c.target, c.risk], [0.02, 3990, 3970, 4040, 40]);
  assert.ok((await go({ entry: 4005 })).every((y) => /already at that entry/.test(y.why))); assert.ok((await go({ stop: 3991 })).every((y) => /below the entry/.test(y.why))); assert.equal(at(11).limitPrice, 3990);
  Object.assign(at(11), { limitPrice: 3988, takeProfit: 4035 }); const d = (await CT.book(x)).trades[0].copies.find((y) => y.key === K(11)); assert.deepEqual([d.price, d.target, d.risk], [3988, 4035, 36], 'moved in the broker’s own app');
  B.dropStop = true; await go({ stop: 3971 }); assert.equal(B.acc[11].orders.length + B.acc[12].orders.length, 0);
});
test('a stop order waits beyond the price, keeps its type when moved, and always has its stop', async () => {
  const B = broker(), x = await desk(B), o = { ...BUY, kind: 'stop', entry: 4010, stop: 4000, target: 4040 }; assert.equal(CT.wordsOk(o), true); assert.deepEqual((await CT.submit(x, o, TK, [K(11), K(12)])).map((r) => r.state), ['resting', 'resting']);
  for (const q of orders(B)) { assert.equal(q.orderType, 3); assert.equal(q.stopPrice, 4010); assert.equal(q.limitPrice, undefined); assert.equal(q.stopLoss, 4000); assert.equal(q.timeInForce, 2); assert.ok(!('label' in q || 'comment' in q || 'clientOrderId' in q)); }
  assert.equal((await CT.book(x)).trades[0].copies[0].price, 4010); const go = (v) => CT.manage(x, { ticket: TK, act: 'edit', ...v }); assert.ok((await go({ entry: 4020 })).every((r) => r.state === 'moved')); const m = B.sent.filter((y) => y.type === T.change).pop().p; assert.equal(m.stopPrice, 4020); assert.equal(m.limitPrice, undefined); assert.equal(B.acc[11].orders[0].tradeData.volume, 200);
  assert.ok((await go({ entry: 3999, stop: 3990 })).every((r) => /already at that entry/.test(r.why)));
  const w = await CT.submit(x, { ...o, entry: 3995, stop: 3985 }, 'ticketticket0002', [K(11)]); assert.match(w[0].why, /already there/);
});
test('a size typed by hand is used as it is, up to one per cent of the balance, and stays when the order is moved', async () => {
  const B = broker(), x = await desk(B), o = { ...BUY, kind: 'limit', entry: 3995, stop: 3985, lots: 0.03 }; assert.equal(CT.wordsOk(o), true); for (const lots of [0, -1, '1', 1e9]) assert.equal(CT.wordsOk({ ...o, lots }), false);
  await CT.submit(x, o, TK, [K(11), K(12)]); assert.deepEqual(orders(B).map((q) => q.volume), [300, 300]);
  await CT.manage(x, { ticket: TK, act: 'edit', stop: 3975 }); assert.equal(B.acc[11].orders[0].tradeData.volume, 300); const c = (await CT.book(x)).trades[0].copies.find((y) => y.key === K(11)); assert.deepEqual([c.lots, c.risk, c.typed], [0.03, 60, true]);
  assert.match((await CT.manage(x, { ticket: TK, act: 'edit', stop: 3950, key: K(11) }))[0].why, /over 1% of the balance/); assert.equal(B.acc[11].orders[0].stopLoss, 3975);
  const n = orders(B).length, p = await CT.preview(x, { ...o, lots: 0.2 }); assert.match(p[0].why, /The most here is 0.1 lots/); assert.match((await CT.preview(x, { ...o, lots: 0.005 }))[0].why, /steps of 0.01/); assert.equal(orders(B).length, n);
  const h = await CT.preview({ ...x, master: K(11) }, o); assert.equal(h.find((y) => y.key === K(11)).lots, 0.03); assert.equal(h.find((y) => y.key === K(12)).lots, 0.31, 'a slave keeps its own risk');
});
test('a change is asked for in plain prices, and a stop is never taken off', async () => {
  const B = broker(), db = d1(), go = (v) => ask(B, db, { action: 'chart-manage', trade: TK, act: 'edit', ...v }); for (const v of [{}, { stop: null }, { stop: 0 }, { stop: '3990' }, { entry: -1 }, { target: 'x' }, { stop: 3990, target: 0 }]) assert.equal((await go(v)).code, 400, JSON.stringify(v));
  assert.equal((await go({ target: null })).code, 200); assert.equal(CT.editOk({ stop: 3990 }), true); assert.equal(B.sent.filter((m) => [T.amend, T.change].includes(m.type)).length, 0);
});
test('the module knows the demo server only', () => { const s = fs.readFileSync(new URL('../api/_chart-trade.js', import.meta.url), 'utf8'); assert.doesNotMatch(s, /live\.ctraderapi/); assert.doesNotMatch(s, /\b(label|comment|clientOrderId)\s*:/); });
test('full access: macro trades its own demo accounts; neither sees or moves the other\'s accounts, trades or master', async () => {
  const B = broker(), db = d1(), as = (u) => (body) => ask(B, db, body, { u }), own = as('owner'), mac = as('macro'), acc = async (f) => (await f({ action: 'chart-accounts' })).body.accounts.find((a) => a.tail === '5011');
  const o = await acc(own), m = await acc(mac); assert.notEqual(o.key, m.key);
  await mac({ action: 'chart-set', account: m.key, on: true, riskBps: 50, dayBps: 300 }); assert.equal((await acc(mac)).on, true); assert.equal((await acc(own)).on, false);
  assert.equal((await own({ action: 'chart-set', account: m.key, on: true, riskBps: 50, dayBps: 300 })).code, 404);
  const p = await mac({ action: 'chart-preview', ...BUY }); assert.ok(p.body.ticket); assert.equal((await own({ action: 'chart-send', ticket: p.body.ticket })).code, 400, 'a check belongs to who made it');
  assert.equal((await mac({ action: 'chart-send', ticket: p.body.ticket })).body.results[0].state, 'open'); assert.equal((await mac({ action: 'chart-book' })).body.trades.length, 1); assert.equal((await own({ action: 'chart-book' })).body.trades.length, 0);
  await mac({ action: 'chart-master', account: m.key }); assert.ok((await mac({ action: 'chart-accounts' })).body.master); assert.equal((await own({ action: 'chart-accounts' })).body.master, null);
});

test('85% guard covers actual losses, remaining stop risk and the proposed size', () => {
  const room = extra => CT.dayRoom({balance:10000, closed:0, floating:-80, atRisk:2, risk:3, dayBps:100,...extra});
  assert.equal(room({}),null);
  assert.match(room({risk:3.01}),/85%/);
  assert.match(room({floating:-85,atRisk:0,risk:0}),/85%/);
  assert.match(room({floating:NaN}),/could not/);
});
test('external orders and missing stops block a fresh submission after preview', async () => {
  const B=broker(), x=await desk(B,[11],{dayBps:100});
  assert.ok((await CT.preview(x,BUY))[0].ok);
  const order={orderId:523,limitPrice:3980,stopLoss:3920,tradeData:{symbolId:41,volume:100,tradeSide:1}};
  B.acc[11].orders.push(order);
  assert.match((await CT.submit(x,BUY,TK,[K(11)]))[0].why,/85%/);
  delete order.stopLoss;
  assert.match((await CT.preview(x,BUY))[0].why,/stops/);
  assert.equal(orders(B).length,0);
});

test('simultaneous tickets cannot spend the same daily budget', async () => {
  const B=broker(), x=await desk(B,[11],{dayBps:60});
  const outcomes=await Promise.all([TK,'ticketticket0002'].map(ticket=>CT.submit(x,BUY,ticket,[K(11)])));
  assert.deepEqual(outcomes.map(r=>r[0].state).sort(),['open','skipped']);
  assert.equal(orders(B).length,1);
});

test('shared labels and limits stay per member and never switch on orders',async()=>{
  const B=broker(),db=d1();
  db.batch=async writes=>writes.map(w=>w.run());
  const get=(opt)=>ask(B,db,{action:'account-prefs'},opt);
  const a=(await ask(B,db,{action:'chart-accounts'})).body.accounts.find(a=>a.kind==='demo');
  const save=(o={},opt)=>ask(B,db,{action:'account-prefs',account:a.key,label:'London',...o},opt);
  assert.equal((await get({u:null})).code,401);
  assert.equal((await save({},{origin:''})).code,403);
  assert.equal((await save({},{u:'macro'})).code,404);
  assert.equal((await save({dayBps:1001})).code,400);
  assert.equal((await save({label:'X'.repeat(37)})).code,400);
  assert.equal((await save({dayBps:125,floor:9500})).code,200);
  assert.deepEqual((await get()).body.accounts,[{key:a.key,label:'London',day:1.25,floor:9500,on:false}]);
  assert.deepEqual((await get({u:'macro'})).body.accounts,[]);
  const read=async()=> (await ask(B,db,{action:'chart-accounts'})).body.accounts.find(r=>r.key===a.key);
  assert.equal((await read()).dayBps,125);
  await ask(B,db,{action:'chart-set',account:a.key,on:true,riskBps:50,dayBps:200});
  assert.equal((await get()).body.accounts[0].day,2);
  await save({label:''});
  assert.equal((await get()).body.accounts[0].floor,9500);
  await save({dayBps:75});
  const after=await read();
  assert.equal(after.on,true);assert.equal(after.riskBps,50);assert.equal(after.dayBps,75);
});

// Load an independent manager and D1 wrapper for each request. Both instances
// share only the injected SQLite store and fake broker, bypassing LINK's Set.
function independentManage(x, request) {
  const path = require.resolve('../api/_chart-trade.js'), previous = require.cache[path];
  let worker;
  delete require.cache[path];
  try { worker = require(path); } finally { require.cache[path] = previous; }
  return worker.manage({ ...x, db: { prepare: sql => x.db.prepare(sql) } }, structuredClone(request));
}
async function reviewedTicket(act) {
  const B = broker(), x = await desk(B, [11]), expectedKeys = [K(11)];
  const order = act === 'cancel' ? { ...BUY, kind: 'limit', entry: 3995 } : BUY;
  const [result] = await CT.submit(x, order, TK, expectedKeys);
  assert.equal(result.state, act === 'cancel' ? 'resting' : 'open');
  B.bid = 4005; B.ask = 4005.2;
  const request = { ticket: TK, act, expectedKeys };
  if (act === 'half' || act === 'breakeven') request.expectedLots = { [K(11)]: 0.04 };
  const writes = () => B.sent.filter(m => [T.close, T.cancel, T.amend].includes(m.type));
  return { B, x, request, writes };
}
function denied(result) {
  if (result.status === 'rejected') assert.equal(result.reason.chartConflict, true, result.reason.stack);
  else {
    assert.equal(result.value.length, 1);
    assert.ok(result.value[0].why, JSON.stringify(result.value));
  }
}
for (const [act, state] of [['half','part'],['breakeven','moved'],['cancel','cancelled'],['close-open','closed']]) {
  test('independent managers cannot both submit a reviewed '+act+' on a shared ticket', async () => {
    const { x, request, writes } = await reviewedTicket(act);
    const results = await Promise.allSettled([independentManage(x, request), independentManage(x, request)]);
    assert.equal(writes().length, 1);
    const success = results.filter(r => r.status === 'fulfilled' && r.value[0]?.state === state && !r.value[0].why);
    assert.equal(success.length, 1, JSON.stringify(results));
    denied(results.find(r => r !== success[0]));
  });
}
test('a lost half-close acknowledgement cannot repeat a write against an unchanged broker snapshot', async () => {
  const { B, x, request, writes } = await reviewedTicket('half');
  const send = B.WS.prototype.send;
  B.WS.prototype.send = function(text) {
    const m = JSON.parse(text);
    if (m.payloadType === T.close) {
      B.sent.push({ type: T.close, p: m.payload });
      return; // Delivery unknown, broker still shows the pre-request size.
    }
    return send.call(this, text);
  };
  const [first] = await independentManage(x, request);
  assert.ok(first.why);
  assert.equal(writes().length, 1);
  B.WS.prototype.send = send;
  const [retry] = await Promise.allSettled([independentManage(x, request)]);
  denied(retry);
  assert.equal(writes().length, 1);
});
test('another reviewed half-close is possible only at the new smaller size', async () => {
  const { B, x, request, writes } = await reviewedTicket('half');
  assert.equal((await independentManage(x, request))[0].state, 'part');
  const position = B.acc[11].positions[0];
  assert.equal(position.tradeData.volume, 200);
  position.tradeData.volume = 400; // Simulate an out-of-date broker replica.
  const [replay] = await Promise.allSettled([independentManage(x, request)]);
  denied(replay);
  assert.equal(writes().length, 1);
  position.tradeData.volume = 200;
  const copy = (await CT.book(x)).trades[0].copies[0];
  assert.equal(copy.lots, 0.02);
  const next = { ...request, expectedLots: { [copy.key]: copy.lots } };
  assert.equal((await independentManage(x, next))[0].state, 'part');
  assert.equal(position.tradeData.volume, 100);
  assert.deepEqual(writes().map(m => m.p.volume), [200, 100]);
});

test('a reviewed full close and a half-close cannot race on the same position', async () => {
  const { x, request, writes } = await reviewedTicket('half');
  const close = { ticket: TK, act: 'close-open', expectedKeys: request.expectedKeys };
  const results = await Promise.allSettled([independentManage(x, request), independentManage(x, close)]);
  assert.equal(writes().length, 1);
  const success = results.filter(r => r.status === 'fulfilled' && ['part','closed'].includes(r.value[0]?.state));
  assert.equal(success.length, 1);
  denied(results.find(r => r !== success[0]));
});
test('distinct ticket confirmations can execute concurrently within one demo account', async () => {
  const { x, request, writes } = await reviewedTicket('half');
  const ticket = 'ticketticket0002';
  const other = { ticket, act: 'cancel', expectedKeys: request.expectedKeys };
  const order = { ...BUY, kind: 'limit', entry: 3995, px: 4005.1 };
  assert.equal((await CT.submit(x, order, ticket, request.expectedKeys))[0].state, 'resting');
  const [half, cancel] = await Promise.all([independentManage(x, request), independentManage(x, other)]);
  assert.equal(half[0].state, 'part');
  assert.equal(cancel[0].state, 'cancelled');
  assert.equal(writes().length, 2);
});

test('a paused manager cannot write through a replacement lease or delete it on exit', async () => {
  const { x, request, writes } = await reviewedTicket('breakeven');
  const q = x.db.q, prepare = x.db.prepare;
  let replace = true;
  x.db.prepare = sql => {
    if (replace && sql.startsWith('UPDATE chart_review_locks')) {
      replace = false;
      q.prepare("UPDATE chart_review_locks SET holder='replacement' WHERE ticket=?").run(TK);
    }
    return prepare(sql);
  };
  const [first] = await Promise.allSettled([independentManage(x,request)]);
  denied(first);
  assert.equal(q.prepare('SELECT holder FROM chart_review_locks WHERE ticket=?').get(TK).holder,'replacement');
  await assert.rejects(independentManage(x,request),{chartConflict:true});
  assert.equal(writes().length,0);
  q.prepare('UPDATE chart_review_locks SET expires=unixepoch()-1 WHERE ticket=?').run(TK);
  assert.equal((await independentManage(x,request))[0].state,'moved');
  assert.equal(writes().length,1);
  assert.equal(q.prepare('SELECT count(*) AS n FROM chart_review_locks').get().n,0);
});

test('storage failures before the half-close reservation leave the position untouched', async () => {
  const { x, request, writes } = await reviewedTicket('half');
  const prepare=x.db.prepare;
  x.db.prepare = sql => {
    if (sql.startsWith('INSERT INTO chart_half_claims')) throw Error('store offline');
    return prepare(sql);
  };
  denied((await Promise.allSettled([independentManage(x,request)]))[0]);
  assert.equal(writes().length,0);
  x.db.prepare=prepare;
  assert.equal((await independentManage(x,request))[0].state,'part');
  assert.equal(writes().length,1);
});

async function reviewedEdit(kind='now',ids=[11,12]) {
  const B=broker(), x=await desk(B,ids), expectedKeys=ids.map(K);
  const order=kind==='now'?BUY:kind==='limit'?{...BUY,kind,entry:3995,stop:3985}:{...BUY,kind,entry:4010,stop:4000,target:4040};
  await CT.submit(x,order,TK,expectedKeys);
  const copies=(await CT.book(x)).trades[0].copies;
  assert.equal(copies.length,ids.length);
  const expectedEdit=Object.fromEntries(copies.map(({key,state,lots,price,stop,target})=>[key,{state,lots,price,stop,target}]));
  const go=extra=>ask(B,x.db,{action:'chart-manage',trade:TK,act:'edit',expectedKeys,expectedEdit,...extra});
  const writes=()=>B.sent.filter(m=>[T.amend,T.change,T.cancel,T.close].includes(m.type));
  const at=id=>(kind==='now'?B.acc[id].positions:B.acc[id].orders)[0];
  return {B,go,expectedEdit,at,writes};
}

test('reviewed edit rejects malformed snapshots and open entry changes before broker contact',async()=>{
  const {B,go,expectedEdit}=await reviewedEdit();
  const n=B.sent.length;
  for(const extra of [{entry:4001},{account:K(11)},{expectedKeys:undefined},{expectedEdit:undefined},
      {expectedEdit:{[K(11)]:expectedEdit[K(11)]}},{expectedLots:{[K(11)]:1,[K(12)]:2}}]){
    const r=await go({stop:3995,...extra});
    assert.equal(r.code,400,JSON.stringify(extra));
  }
  assert.equal(B.sent.length,n);
});

test('reviewed edit tightens both open stops and removes targets, leaving manual control available',async()=>{
  const {go,at,writes}=await reviewedEdit();
  const r=await go({stop:3995,target:null});
  assert.equal(r.code,200,JSON.stringify(r.body));
  assert.equal(r.body.results.length,2);
  for(const item of r.body.results)assert.deepEqual([item.state,item.stop,item.target],['moved',3995,null]);
  for(const id of [11,12])assert.deepEqual([at(id).stopLoss,at(id).takeProfit],[3995,undefined]);
  assert.equal((await go({stop:3996})).code,409);
  assert.equal(writes().length,2);
  const manual=await go({expectedKeys:undefined,expectedEdit:undefined,account:K(11),target:4040});
  assert.equal(manual.body.results[0].state,'moved');
  assert.equal(at(11).takeProfit,4040);
  assert.equal(at(12).takeProfit,undefined);
});

for(const kind of ['limit','stop'])test('reviewed edit preserves '+kind+' type and verifies the new price, levels and account size',async()=>{
  const {go,at}=await reviewedEdit(kind);
  const entry=kind==='stop'?4020:3990, stop=entry-20;
  const r=await go({entry,stop,target:4050});
  assert.equal(r.code,200,JSON.stringify(r.body));
  assert.equal(r.body.results.length,2);
  for(const id of [11,12]){
    const v=r.body.results.find(item=>item.key===K(id)), o=at(id);
    assert.deepEqual([v.state,v.price,v.stop,v.target,v.lots],['moved',entry,stop,4050,o.tradeData.volume/10000]);
    assert.equal(o[kind+'Price'],entry);
    assert.equal(o.orderType,kind==='stop'?3:2);
  }
  assert.equal(at(11).tradeData.volume,200);
});

for(const kind of ['now','limit']){
  test('reviewed edit blocks the entire '+kind+' set if one copy has changed',async()=>{
    const {go,at,writes}=await reviewedEdit(kind);
    for(const [obj,key] of [[at(12),'stopLoss'],[at(12),'takeProfit'],[at(12),kind==='now'?'price':'limitPrice'],[at(12).tradeData,'volume']]){
      const original=obj[key];
      obj[key]+=key==='volume'?100:1;
      const r=await go({target:4050});
      assert.equal(r.code,409,key+' '+JSON.stringify(r.body));
      assert.equal(writes().length,0);
      obj[key]=original;
    }
  });

  test('reviewed edit does not claim a successful '+kind+' change on an unverified copy',async()=>{
    const {B,go,at,writes}=await reviewedEdit(kind);
    const send=B.WS.prototype.send;
    B.WS.prototype.send=function(text){
      send.call(this,text);
      const m=JSON.parse(text);
      if([T.amend,T.change].includes(m.payloadType)&&m.payload.ctidTraderAccountId===12)at(12).stopLoss=undefined;
    };
    const r=await go({target:4050});
    assert.equal(r.code,200,JSON.stringify(r.body));
    assert.equal(r.body.results.find(v=>v.key===K(11)).state,'moved');
    const failed=r.body.results.find(v=>v.key===K(12));
    assert.ok(failed.why,JSON.stringify(failed));
    assert.notEqual(failed.state,'moved');
    assert.equal(writes().filter(m=>[T.amend,T.change].includes(m.type)).length,2);
  });
}

test('reviewed edit of a filled order cannot switch to editing the new position',async()=>{
  const {B,go,writes}=await reviewedEdit('limit');
  const a=B.acc[12],o=a.orders.pop();
  a.positions.push({positionId:991,price:o.limitPrice,stopLoss:o.stopLoss,takeProfit:o.takeProfit,tradeData:o.tradeData});
  a.deals.push({orderId:o.orderId,positionId:991});
  assert.equal((await go({target:4050})).code,409);
  assert.equal(writes().length,0);
});

for(const kind of ['now','limit'])test('reviewed edit rechecks '+kind+' levels after the quote and before writing',async()=>{
  const {B,go,at,writes}=await reviewedEdit(kind,[11]);
  const send=B.WS.prototype.send;
  let changed=false;
  B.WS.prototype.send=function(text){
    send.call(this,text);
    if(JSON.parse(text).payloadType===T.spots){
      at(11).takeProfit=4030;
      changed=true;
    }
  };
  const r=await go({target:4050});
  assert.equal(changed,true);
  assert.equal(r.code,200);
  assert.ok(r.body.results[0].why);
  assert.equal(at(11).takeProfit,4030);
  assert.equal(writes().length,0);
});

test('reviewed edit refuses to loosen a single open stop or silently round a proposed level',async()=>{
  const {go,expectedEdit,at,writes}=await reviewedEdit();
  expectedEdit[K(12)].stop=at(12).stopLoss=3997;
  for(const extra of [{stop:3995},{target:4020.345}]){
    assert.equal((await go(extra)).code,409);
    assert.equal(writes().length,0);
  }
});

for(const kind of ['now','limit'])test('reviewed edit preserves the size of a matching '+kind+' copy while editing its sibling',async()=>{
  const {go,expectedEdit,at,writes}=await reviewedEdit(kind);
  const original={...expectedEdit[K(11)]};
  if(kind==='limit') {
    at(11).tradeData.volume=100;
    original.lots=expectedEdit[K(11)].lots=0.01;
  }
  expectedEdit[K(12)].target=at(12).takeProfit=4030;
  const r=await go({target:4020});
  assert.equal(r.code,200);
  const same=r.body.results.find(c=>c.key===K(11));
  const moved=r.body.results.find(c=>c.key===K(12));
  assert.deepEqual(same,{key:K(11),...original,state:'same'});
  assert.equal(at(11).tradeData.volume,original.lots*10000);
  assert.equal(writes().length,1);
  assert.equal(writes()[0].p.ctidTraderAccountId,12);
  assert.deepEqual([moved.state,moved.price,moved.lots,moved.stop,moved.target],
    ['moved',expectedEdit[K(12)].price,at(12).tradeData.volume/10000,expectedEdit[K(12)].stop,4020]);
});
