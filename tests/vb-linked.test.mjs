// node --test tests/vb-linked.test.mjs: the breakouts on the owner's linked demo accounts (owner, 22 Dec 2026: "Add the breakouts")
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { step, EXIT_S } from '../council/vb-demo.mjs';
import { fetchOriginal } from '../council/live.mjs';
import { kindOf, openersOf, isNetted } from '../council/order-kind.mjs';
import { PT } from '../council/ctrader-mirror.mjs';
const T0 = Date.UTC(2026, 10, 24) / 1000, REF = 'breakout-0123456789ab';
const rows = (upto, base, w) => { const out = []; for (let t = T0 - 8 * 86400; t <= upto; t += 300) { const d = new Date(t * 1000).getUTCDay(); if (d === 6 || d === 0) continue; const k = Math.floor((t % 86400) / 300) % 2 ? w : 0; out.push([t, base, base + k + w / 9, base - w / 9, base]); } return out; };
const bars = (upto) => async (s) => (s === 'xau' ? rows(upto, 4000, 20) : rows(upto, 155, 0.5));
function broker(o = {}) { const b = { sent: [], positions: [], orders: [], deals: [], next: 500, conns: 0, ...o };
  b.fill = (side, sym) => { const x = b.orders.find((y) => y.tradeData.tradeSide === side && y.tradeData.symbolId === sym); b.orders = b.orders.filter((y) => y !== x); b.deals.push({ orderId: x.orderId, positionId: 9000 + x.orderId }); b.positions.push({ positionId: 9000 + x.orderId, price: x.stopPrice, stopLoss: x.stopLoss, tradeData: { ...x.tradeData } }); return 9000 + x.orderId; };
  b.connect = async () => { b.conns++; if (b.refuse) throw new Error(b.refuse); return { ctid: 77, s: { close() {}, async send(t, p) { b.sent.push({ t, p }); switch (t) {
    case PT.RECONCILE_REQ: return { position: b.positions.map((x) => ({ ...x })), order: b.orders.map((x) => ({ ...x })) };
    case PT.TRADER_REQ: return { trader: { balance: (b.balance || 50000) * 100, moneyDigits: 2, ...(b.netted ? { accountType: 'NETTED' } : {}) } };
    case PT.SYMBOLS_LIST_REQ: return { symbol: [{ symbolId: 41, symbolName: 'XAUUSD' }, { symbolId: 4, symbolName: 'USDJPY' }] };
    case PT.SYMBOL_BY_ID_REQ: return { symbol: [p.symbolId[0] === 41 ? { symbolId: 41, digits: 2, stepVolume: 100, minVolume: 100, maxVolume: 1e7 } : { symbolId: 4, digits: 3, stepVolume: 100000, minVolume: 100000, maxVolume: 1e10 }] };
    case PT.NEW_ORDER_REQ: { const x = { orderId: b.next++, orderType: 3, stopPrice: p.stopPrice, stopLoss: p.stopLoss, tradeData: { symbolId: p.symbolId, volume: p.volume, tradeSide: p.tradeSide } }; b.orders.push(x); return { executionType: 2, order: x }; }
    case PT.CANCEL_ORDER_REQ: b.orders = b.orders.filter((x) => x.orderId !== p.orderId); return {};
    case PT.DEAL_LIST_REQ: if (b.noDeals) throw new Error('timeout'); return { deal: b.deals };
    case PT.CLOSE_POSITION_REQ: b.positions = b.positions.filter((x) => x.positionId !== p.positionId); return { deal: { executionPrice: 4003 } };
    default: throw new Error('unexpected ' + t); } } } }; };
  return b; }
const dirOf = () => fs.mkdtempSync(path.join(os.tmpdir(), 'vbl-'));
const go = (dir, b, t, o = {}) => step({ env: { CTRADER_CLIENT_ID: 'i', CTRADER_CLIENT_SECRET: 's' }, dir, clock: () => t * 1000, bars: bars(t), log: () => {}, pause: async () => {}, linked: { ref: REF, id: '77', on: true, at: T0 - 86400, connect: b.connect, ...o } });
const J = (dir) => JSON.parse(fs.readFileSync(path.join(dir, 'live', REF, 'vb.json'), 'utf8')), news = (b) => b.sent.filter((x) => x.t === PT.NEW_ORDER_REQ).map((x) => x.p);

test('a day: own files, own risk, every order with its stop and no mark; other bots’ trades untouched; out at 21:00', async () => {
  const dir = dirOf(), b = broker(), other = { positionId: 3, price: 4000, stopLoss: 3990, tradeData: { symbolId: 41, tradeSide: 1, volume: 100, openTimestamp: T0 * 1000 } }; b.positions.push(other);
  await go(dir, b, T0 + 60, { risk: 0.001 }); assert.equal(news(b).length, 4); for (const o of news(b)) { assert.ok(o.stopLoss > 0); for (const k of ['label', 'comment', 'clientOrderId']) assert.ok(!(k in o)); }
  const small = news(b)[0].volume, big = broker(); await go(dirOf(), big, T0 + 60, { risk: 0.004 }); assert.ok(news(big)[0].volume >= small * 3, 'the size follows the chosen risk');
  const txt = JSON.stringify(J(dir)); assert.ok(!/balance|"77"|"id":77/.test(txt), 'no account number or balance in a public file'); assert.ok(!fs.existsSync(path.join(dir, 'vb')));
  await go(dir, b, T0 + 120); assert.equal(news(b).length, 4, 'never twice');
  const pid = b.fill(1, 41); await go(dir, b, T0 + 7200); const g = J(dir).trades.find((x) => x.market === 'xau'); assert.equal(g.status, 'open'); assert.equal(g.positionId, String(pid)); assert.ok(!b.orders.some((o) => o.tradeData.symbolId === 41), 'the other side is cancelled');
  await go(dir, b, T0 + EXIT_S + 5); assert.deepEqual(J(dir).trades.map((x) => x.status).sort(), ['closed', 'nofill']); assert.deepEqual(b.positions, [other]);
});
test('switched off: resting orders go and are not called losses; an open trade keeps its stop and its 21:00 exit', async () => {
  const dir = dirOf(), b = broker(); await go(dir, b, T0 + 60); const pid = b.fill(1, 41); await go(dir, b, T0 + 3600, { on: false });
  assert.equal(b.orders.length, 0); await go(dir, b, T0 + 3610, { on: false }); const by = Object.fromEntries(J(dir).trades.map((x) => [x.market, x])); assert.equal(by.xau.status, 'open'); assert.equal(by.usdjpy.status, 'nofill'); assert.equal(by.usdjpy.R, undefined); assert.ok(b.positions[0].stopLoss > 0);
  await go(dir, b, T0 + EXIT_S + 5, { on: false }); assert.equal(b.positions.length, 0); assert.ok(b.sent.some((x) => x.t === PT.CLOSE_POSITION_REQ && x.p.positionId === pid));
  const idle = broker(); await go(dirOf(), idle, T0 + 60, { on: false }); assert.equal(idle.conns, 0, 'off with nothing open: no connection');
  // a fill in the moment of switching off is still found
  const d2 = dirOf(), c = broker(); await go(d2, c, T0 + 60); await go(d2, c, T0 + 90, { on: false }); const rec = J(d2).trades.find((x) => x.market === 'xau'); c.deals.push({ orderId: +rec.orders.buy, positionId: 77001 }); c.positions.push({ positionId: 77001, price: rec.buyAt, stopLoss: rec.stop, tradeData: { symbolId: 41, tradeSide: 1, volume: 100 } });
  await go(d2, c, T0 + 100, { on: false }); assert.equal(J(d2).trades.find((x) => x.market === 'xau').status, 'open');
});
test('a deal list that does not answer never books a trade as over', async () => {
  const dir = dirOf(), b = broker(); await go(dir, b, T0 + 60); b.fill(1, 41); b.noDeals = true; for (const t of [T0 + 3600, T0 + EXIT_S + 5]) { await go(dir, b, t); assert.equal(J(dir).trades.find((x) => x.market === 'xau').status, 'placed'); }
  b.noDeals = false; await go(dir, b, T0 + EXIT_S + 20); assert.equal(J(dir).trades.find((x) => x.market === 'xau').status, 'closed'); assert.equal(b.positions.length, 0);
});
test('turned on during the day: nothing until tomorrow and no "missed"; a net account shared with another bot is refused; a failed connection is noted', async () => {
  const dir = dirOf(), b = broker(); await go(dir, b, T0 + 7200, { at: T0 + 7000 }); assert.equal(b.conns, 0); assert.ok(!fs.existsSync(path.join(dir, 'live')));
  const n = broker({ netted: true }), d = dirOf(); await go(d, n, T0 + 60, { shared: true }); assert.equal(news(n).length, 0); assert.match(J(d).trades[0].why, /hedged/); const solo = broker({ netted: true }); await go(dirOf(), solo, T0 + 60); assert.equal(news(solo).length, 4);
  const x = broker({ refuse: 'no trading approval' }), e = dirOf(); await go(e, x, T0 + 60); assert.match(J(e).lastError.why, /approval/); assert.equal(J(e).trades.length, 0, 'tried again while the window is open');
});
test('the list, the kinds of order, and the loop', async () => {
  const a = { ref: REF, id: '77', on: true, at: 1797800000000, risk: 0.002, shared: true }, get = async () => ({ ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => ({ accounts: [{ ...a, ref: 'original-0123456789ab' }], breakouts: [a, { ...a, id: '78', ref: 'original-0123456789ab' }] }) });
  const L = await fetchOriginal({ CTRADER_CLIENT_SECRET: 's' }, get, 'breakouts'); assert.deepEqual(L.map((x) => [x.ref, x.id, x.risk, x.shared]), [[REF, '77', 0.002, true]]);
  assert.deepEqual([1, 'MARKET', 5, 'MARKET_RANGE', 3, 'LIMIT', undefined].map((orderType) => kindOf({ orderType })), ['market', 'market', 'range', 'range', 'stop', 'limit', null]); assert.equal(kindOf({ orderType: 1, slippageInPoints: 40 }), 'range');
  assert.deepEqual([...openersOf([{ positionId: 1, orderType: 1 }, { positionId: 1, orderType: 5, closingOrder: true }])], [['1', 'market']]); assert.ok(isNetted({ accountType: 1 }) && !isNetted({ accountType: 0 }) && !isNetted({}));
  assert.match(fs.readFileSync(new URL('../.github/workflows/council.yml', import.meta.url), 'utf8'), /timeout 60 node council\/vb-demo\.mjs data --linked/);
});

test('past the daily loss limit: resting orders go, nothing new is placed, an open trade keeps its stop', async () => {
  const dir = dirOf(), b = broker(); await go(dir, b, T0 + 60); b.fill(1, 41); await go(dir, b, T0 + 3600, { held: true }); assert.equal(b.orders.length, 0); assert.equal(b.positions.length, 1); assert.ok(b.positions[0].stopLoss > 0);
  await go(dir, b, T0 + 3610, { held: true }); assert.match(J(dir).trades.find((x) => x.market === 'usdjpy').how, /daily loss limit/);
  const c = broker(); await go(dirOf(), c, T0 + 60, { held: true }); assert.equal(news(c).length, 0);
});
