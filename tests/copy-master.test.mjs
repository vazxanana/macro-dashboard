// node --test tests/copy-master.test.mjs: one master demo account, its hand-made trades copied to the slaves (api/_copy-master.js).
// A pretend broker with one book an account, that tells every connection of an account what happened. No network.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { kindOf } from '../council/order-kind.mjs';
const require = createRequire(import.meta.url), CT = require('../api/_chart-trade.js'), CM = require('../api/_copy-master.js'), SW = require('../api/_obsidian-original-switches.js'), T = CT.T;
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), K = (n) => String(n).padEnd(43, 'k'), ENV = { CTRADER_CLIENT_ID: 'c', CTRADER_CLIENT_SECRET: 's' };
function d1() { const q = new DatabaseSync(':memory:'); return { q, prepare(sql) { const s = q.prepare(sql), run = async (...x) => ({ meta: { changes: Number(s.run(...x).changes) } }), all = async (...x) => ({ results: s.all(...x) }), first = async (...x) => s.get(...x) || null; return { run, all, first, bind: (...x) => ({ run: () => run(...x), all: () => all(...x), first: () => first(...x) }) }; } }; }
function broker() {
  const B = { sent: [], n: 100, bid: 4000, ask: 4000.2, acc: {}, socks: new Map(), fail: new Set() };
  for (const [id, bal] of [[11, 1e6], [12, 5e6], [13, 2e6]]) B.acc[id] = { balance: bal, positions: [], orders: [], history: [], deals: [] };
  const tell = (id) => { for (const [ws, on] of B.socks) if (on.has(+id)) setTimeout(() => ws.onmessage({ data: JSON.stringify({ payloadType: T.exec, payload: { ctidTraderAccountId: +id, executionType: 3 } }) }), 0); };
  // what the owner, or a bot, does in the broker's own app
  B.hand = (id, { side = 1, type = 1, stop = 3990, target = 4020, volume = 1000, price, at = Date.now(), symbol = 41 } = {}) => { const A = B.acc[id], oid = B.n++, pid = B.n++, td = { symbolId: symbol, volume, tradeSide: side, openTimestamp: at }; A.history.push({ orderId: oid, orderType: type, tradeData: td }); A.deals.push({ orderId: oid, positionId: pid, executionTimestamp: at });
    const p = { positionId: pid, price: price ?? (side === 1 ? B.ask : B.bid), stopLoss: stop, takeProfit: target, tradeData: td }; A.positions.push(p); tell(id); return p; };
  B.shut = (id, p, part) => { const A = B.acc[id]; if (part) p.tradeData.volume -= part; else A.positions = A.positions.filter((x) => x !== p); A.deals.push({ orderId: B.n++, positionId: p.positionId, closePositionDetail: { grossProfit: 100, moneyDigits: 2 } }); tell(id); };
  B.move = (id, p, o) => { Object.assign(p, o); tell(id); };
  B.WS = class { constructor(u) { assert.equal(u, 'wss://demo.ctraderapi.com:5036'); B.socks.set(this, new Set()); setTimeout(() => this.onopen(), 0); } close() { B.socks.delete(this); }
    send(text) { const m = JSON.parse(text), p = m.payload, t = m.payloadType, id = p.ctidTraderAccountId, A = B.acc[id], f = { ctidTraderAccountId: id }; B.sent.push({ t, p });
      const out = (type, pl, own = true) => setTimeout(() => this.onmessage({ data: JSON.stringify({ ...(own ? { clientMsgId: m.clientMsgId } : {}), payloadType: type, payload: pl }) }), 0);
      if (t === T.app) return out(2101, {}); if (t === T.accounts) return out(2150, { permissionScope: 1, ctidTraderAccount: Object.keys(B.acc).map((x) => ({ ctidTraderAccountId: +x, isLive: false })) });
      if (t === T.auth) { B.socks.get(this).add(id); return out(2103, f); }
      if (t === T.trader) return out(2122, { ...f, trader: { balance: A.balance, moneyDigits: 2, depositAssetId: 1 } }); if (t === T.assets) return out(2113, { ...f, asset: [{ assetId: 1, name: 'USD' }] });
      if (t === T.symbols) return out(2115, { ...f, symbol: [{ symbolId: 41, symbolName: 'XAUUSD', quoteAssetId: 1 }, { symbolId: 42, symbolName: 'TSLA.US', quoteAssetId: 1 }] });
      if (t === T.detail) return out(2117, { ...f, symbol: [{ symbolId: 41, digits: 2, lotSize: 10000, minVolume: 100, stepVolume: 100, maxVolume: 1e7 }] });
      if (t === T.spots) { out(2128, f); return out(T.spot, { ...f, symbolId: p.symbolId[0], bid: B.bid * 1e5, ask: B.ask * 1e5 }, false); }
      if (t === T.pnl) return out(2188, { ...f, moneyDigits: 2, positionUnrealizedPnL: A.positions.map((x) => ({ positionId: x.positionId, netUnrealizedPnL: 0 })) });
      if (t === T.book) return out(2125, { ...f, position: A.positions, order: A.orders }); if (t === T.orders) return out(2176, { ...f, order: A.history }); if (t === T.deals) return out(2134, { ...f, deal: A.deals });
      if (B.fail.has(id)) return out(2132, { ...f, errorCode: 'MARKET_CLOSED' });
      if (t === T.order) { const oid = B.n++, pid = B.n++, td = { symbolId: 41, volume: p.volume, tradeSide: p.tradeSide, openTimestamp: Date.now() }; A.history.push({ orderId: oid, orderType: 2, limitPrice: p.limitPrice, tradeData: td });
        out(T.exec, { ...f, executionType: 2, order: { orderId: oid } }); if (p.timeInForce !== 1) { A.orders.push({ orderId: oid, orderType: 2, limitPrice: p.limitPrice, stopLoss: p.stopLoss, takeProfit: p.takeProfit, tradeData: td }); return; }
        A.positions.push({ positionId: pid, price: B.ask, stopLoss: p.stopLoss, takeProfit: p.takeProfit, tradeData: td }); A.deals.push({ orderId: oid, positionId: pid }); return out(T.exec, { ...f, executionType: 3, order: { orderId: oid }, position: { positionId: pid } }, false); }
      const pos = A.positions.find((x) => x.positionId === p.positionId);
      if (t === T.change) { const o = A.orders.find((x) => x.orderId === p.orderId); Object.assign(o, { limitPrice: p.limitPrice, stopLoss: p.stopLoss, takeProfit: p.takeProfit }); o.tradeData = { ...o.tradeData, volume: p.volume }; return out(T.exec, { ...f, executionType: 4 }); }
      if (t === T.cancel) { A.orders = A.orders.filter((x) => x.orderId !== p.orderId); return out(T.exec, { ...f, executionType: 5 }); }
      if (t === T.amend) { pos.stopLoss = p.stopLoss; pos.takeProfit = p.takeProfit; return out(T.exec, { ...f, executionType: 4 }); }
      if (t === T.close) { if (p.volume < pos.tradeData.volume) pos.tradeData.volume -= p.volume; else A.positions = A.positions.filter((x) => x !== pos); A.deals.push({ orderId: B.n++, positionId: p.positionId, closePositionDetail: { grossProfit: 1, moneyDigits: 2 } }); return out(T.exec, { ...f, executionType: 3 }); } } };
  B.count = (t) => B.sent.filter((m) => m.t === t).length; return B;
}
async function desk({ slaves = [12, 13], login = '5011' } = {}) { const B = broker(), db = d1(); for (const id of [11, ...slaves]) await CT.set(db, { key: K(id), accountId: String(id), on: true, riskBps: 50, dayBps: 300, now: 1 }); await CM.choose(db, { key: K(11), accountId: '11', login, now: Date.now() - 1000 });
  return { B, db, go: (ms = 500, o = {}) => CM.run({ db, env: ENV, WS: B.WS, token: async () => 'tok', ms, gap: 40, timing: { tries: 4, gap: 5 }, timeout: 300, ...o }), rows: () => db.q.prepare('SELECT * FROM chart_orders ORDER BY account_key').all() }; }
const held = (B, id) => B.acc[id].positions, until = async (f, what) => { for (let i = 0; i < 200; i++) { if (f()) return; await wait(10); } assert.fail('never: ' + what); };

test('a trade opened by hand on the master reaches every slave at once, sized by its own risk, with the master’s stop and target', async () => {
  const { B, db, go, rows } = await desk(), r = go(1500); await wait(120); const t0 = Date.now(), p = B.hand(11); await until(() => held(B, 12).length && held(B, 13).length, 'copied'); const took = Date.now() - t0;
  assert.ok(took < 300, 'the broker’s message wakes the copier: ' + took + ' ms'); assert.equal(held(B, 11).length, 1); assert.equal(held(B, 12)[0].tradeData.volume, 2200); assert.equal(held(B, 13)[0].tradeData.volume, 800);
  for (const id of [12, 13]) { assert.equal(held(B, id)[0].stopLoss, 3990); assert.equal(held(B, id)[0].takeProfit, 4020); }
  for (const m of B.sent.filter((x) => x.t === T.order)) { assert.notEqual(m.p.ctidTraderAccountId, 11); assert.equal(m.p.orderType, 2); assert.ok(!('label' in m.p) && !('comment' in m.p) && !('clientOrderId' in m.p)); }
  // the stop follows closer only, the target follows, a part closed is closed on the slaves too, then all of it
  B.move(11, p, { stopLoss: 3995 }); await until(() => [12, 13].every((id) => held(B, id)[0].stopLoss === 3995 && held(B, id)[0].takeProfit === 4020), 'stop'); B.move(11, p, { stopLoss: 3980 }); await wait(120); assert.equal(held(B, 12)[0].stopLoss, 3995); B.move(11, p, { stopLoss: undefined }); await wait(80); assert.equal(held(B, 12)[0].stopLoss, 3995);
  B.move(11, p, { stopLoss: 3995, takeProfit: 4030 }); await until(() => [12, 13].every((id) => held(B, id)[0].takeProfit === 4030 && held(B, id)[0].stopLoss === 3995), 'target');
  B.shut(11, p, 500); await until(() => held(B, 12)[0].tradeData.volume === 1100 && held(B, 13)[0].tradeData.volume === 400, 'half'); await wait(150); assert.equal(held(B, 12)[0].tradeData.volume, 1100);
  B.shut(11, p); await until(() => !held(B, 12).length && !held(B, 13).length, 'closed'); await r; assert.ok(rows().every((x) => x.status === 'closed'), JSON.stringify(rows().map((x) => x.status)));
  assert.equal((await CT.book({ db, WS: B.WS, env: ENV, token: 't' })).trades.length, 0);
});
test('a restart copies nothing twice and catches up on what happened in between', async () => {
  const { B, go } = await desk(); const p = B.hand(11); await go(300); assert.equal(B.count(T.order), 2); await go(200); assert.equal(B.count(T.order), 2);
  B.shut(11, p, 500); B.move(11, p, { stopLoss: 3994 }); await go(300); assert.equal(held(B, 12)[0].tradeData.volume, 1100); assert.equal(held(B, 12)[0].stopLoss, 3994); await go(200); assert.equal(held(B, 12)[0].tradeData.volume, 1100);
  B.shut(11, p); await go(300); assert.equal(held(B, 12).length + held(B, 13).length, 0);
});
test('two timers at once: one works, nothing is copied twice', async () => {
  const { B, go } = await desk(); B.hand(11); const r = await Promise.all([go(400), go(400)]); assert.equal(B.count(T.order), 2); assert.equal(r.filter((x) => x.busy).length, 1);
});
test('not copied: from before this master, no stop yet, too far from the entry, a market the charts lack; a stop set later is in time', async () => {
  const { B, db, go } = await desk(); B.hand(11, { at: Date.now() - 60e3 }); const late = B.hand(11, { stop: null, target: null }); B.hand(11, { price: 4005, stop: 3995 }); B.hand(11, { symbol: 42 });
  const r = go(700); await wait(250); assert.equal(B.count(T.order), 0); B.move(11, late, { stopLoss: 3990 }); await until(() => held(B, 12).length === 1, 'after its stop'); await r; assert.equal(B.count(T.order), 2);
  assert.deepEqual((await CM.left(db, Date.now())).map((x) => x.why), ['This market is not on Charts Pro']);
  assert.match(CM.late('buy', 4000, 3990, 4003), /too far/); assert.equal(CM.late('buy', 4000, 3990, 4002), null); assert.match(CM.late('sell', 4000, 3990, 4000), /losing side/);
});
test('while a bot is on at the master, its type of order is left alone; a council account copies limit orders only', async () => {
  let x = await desk(); await SW.set(x.db, { key: K(11), accountId: '11', enabled: true, now: 5 }); x.B.hand(11, { type: 1 }); x.B.hand(11, { type: 2, stop: 3991 }); await x.go(400); assert.equal(held(x.B, 12).length, 1); assert.equal(held(x.B, 12)[0].stopLoss, 3991); assert.match((await CM.left(x.db, Date.now()))[0].why, /bot is on/);
  x = await desk({ login: '10152144' }); for (const type of [1, 3, 5]) x.B.hand(11, { type }); await x.go(400); assert.equal(x.B.count(T.order), 0); assert.deepEqual([...await CM.botKinds(x.db, await CM.get(x.db))].sort(), ['market', 'range', 'stop']);
});
test('a Charts Pro ticket goes to the master first, is not copied a second time, and closes with the master', async () => {
  const { B, db, go } = await desk(), x = { db, WS: B.WS, env: ENV, token: 't', master: K(11), timing: { tries: 4, gap: 5 }, timeout: 300 }, o = { market: 'xau', side: 'buy', kind: 'now', entry: null, stop: 3990, target: 4020, px: 4000.1 }, r = go(900); await wait(80);
  assert.deepEqual((await CT.submit(x, o, 'ticketticket0001', [11, 12, 13].map(K))).map((y) => y.state), ['open', 'open', 'open']); assert.equal(B.sent.filter((m) => m.t === T.order)[0].p.ctidTraderAccountId, 11); await wait(200); assert.equal(B.count(T.order), 3);
  B.shut(11, held(B, 11)[0]); await until(() => !held(B, 12).length && !held(B, 13).length, 'closed'); await r; assert.equal(B.count(T.order), 3);
  B.fail.add(11); const z = await CT.submit(x, o, 'ticketticket0002', [11, 12, 13].map(K)); assert.deepEqual(z.map((y) => y.state), ['refused', 'skipped', 'skipped']); assert.deepEqual(await CT.submit(x, o, 'ticketticket0003', [K(12)]), []);
});
test('a waiting order: cancelled on the slaves when it goes on the master', async () => {
  const { B, db, go } = await desk(), x = { db, WS: B.WS, env: ENV, token: 't', master: K(11), timing: { tries: 4, gap: 5 }, timeout: 300 }; await CT.submit(x, { market: 'xau', side: 'buy', kind: 'limit', entry: 3995, stop: 3990, target: null, px: 4000.1 }, 'ticketticket0001', [11, 12].map(K)); assert.equal(B.acc[12].orders.length, 1);
  B.acc[11].orders = []; db.q.exec('UPDATE chart_orders SET at=at-20000 WHERE account_key LIKE \'11%\''); db.q.exec('UPDATE copy_master SET since=since-60000'); await go(1800); assert.equal(B.acc[12].orders.length, 0);
});
test('a waiting order moved on the master in the app moves on the slaves, sized again; half closed from the chart is not halved twice', async () => {
  const { B, db, go } = await desk(), x = { db, WS: B.WS, env: ENV, token: 't', master: K(11), timing: { tries: 4, gap: 5 }, timeout: 300 }, o = { market: 'xau', side: 'buy', kind: 'limit', entry: 3995, stop: 3985, target: null, px: 4000.1 }; await CT.submit(x, o, 'ticketticket0001', [11, 12].map(K));
  db.q.exec('UPDATE copy_master SET since=since-60000'); Object.assign(B.acc[11].orders[0], { limitPrice: 3990, stopLoss: 3970, takeProfit: 4030 }); await go(500); const s = B.acc[12].orders[0]; assert.deepEqual([s.limitPrice, s.stopLoss, s.takeProfit, s.tradeData.volume], [3990, 3970, 4030, 1200]); assert.equal(B.count(T.change), 1);
  await CT.submit(x, { ...o, kind: 'now', entry: null, stop: 3990, target: 4020 }, 'ticketticket0002', [11, 12].map(K)); const v = held(B, 12)[0].tradeData.volume, r = go(700); await wait(100); await CT.manage(x, { ticket: 'ticketticket0002', act: 'half' }); await CT.manage(x, { ticket: 'ticketticket0002', act: 'edit', stop: 3994, target: 4040 }); await r;
  assert.equal(held(B, 12)[0].tradeData.volume, v - Math.floor(v / 200) * 100); assert.deepEqual([11, 12].map((id) => [held(B, id)[0].stopLoss, held(B, id)[0].takeProfit]), [[3994, 4040], [3994, 4040]]);
});
test('a slave that refuses, is too small, or is switched off does not hold up the others; another master follows only what is new', async () => {
  const { B, db, go } = await desk(); B.fail.add(12); B.hand(11); await go(300); assert.equal(held(B, 12).length, 0); assert.equal(held(B, 13).length, 1); B.fail.clear(); await go(200); assert.equal(held(B, 12).length, 0, 'never tried again');
  await CT.set(db, { key: K(13), accountId: '13', on: false, riskBps: 50, dayBps: 300, now: 2 }); B.acc[12].balance = 100; B.hand(11, { stop: 3992 }); await go(300); assert.equal(held(B, 13).length, 1); assert.match((await CM.skipped(db, Date.now()))[0].why, /Too small/);
  const p = held(B, 11)[0]; await CM.choose(db, { key: K(12), accountId: '12', login: '5012', now: Date.now() }); B.shut(11, p); await go(300); assert.equal(held(B, 13).length, 1, 'the old master no longer closes it'); assert.equal(B.count(T.close), 0);
  await CM.clear(db); assert.equal(await go(100), null);
});
test('a lost connection comes back within the same minute; no approval asks for a reconnect and sends nothing', async () => {
  const { B, db, go } = await desk(), r = go(1200); await wait(100); for (const ws of [...B.socks.keys()]) ws.onclose(); await wait(60); B.hand(11); await r; assert.equal(held(B, 12).length, 1);
  assert.deepEqual(await go(100, { token: async () => null }), { off: true }); assert.match((await CM.get(db)).note, /Reconnect/);
});
test('a connection lost in the middle of a read is made again too', async () => {
  const { B, go } = await desk(), send = B.WS.prototype.send; let cut = 0; B.WS.prototype.send = function (t) { if (JSON.parse(t).payloadType === T.book && !cut++) return this.onclose(); return send.call(this, t); };
  const r = go(1200); await wait(200); assert.equal(cut > 1, true, 'it reads again'); B.hand(11); await r; assert.equal(held(B, 12).length, 1);
});
test('order types are read as the bots read them; the timer runs it; the module knows no live server', () => {
  for (const orderType of [1, 2, 3, 5, 6, 'MARKET', 'LIMIT', 'STOP', 'MARKET_RANGE', 9]) for (const slippageInPoints of [0, 5]) assert.equal(CM.kindOf({ orderType, slippageInPoints }), kindOf({ orderType, slippageInPoints }));
  assert.equal(CM.marketOf('XAUUSD'), 'xau'); assert.equal(CM.marketOf('EURUSD'), 'eurusd'); assert.equal(CM.marketOf('TSLA.US'), null);
  const w = fs.readFileSync(new URL('../cloudflare/src/worker.mjs', import.meta.url), 'utf8'); assert.match(w, /event\.cron !== EVERY_MINUTE[^\n]*copyMaster\.run/); assert.match(w, /await copying; return;/); assert.doesNotMatch(fs.readFileSync(new URL('../api/_copy-master.js', import.meta.url), 'utf8'), /live\.ctrader|wss:/);
});
