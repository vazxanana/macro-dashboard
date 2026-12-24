// tradelocker/AureumTradeLockerBridge.mjs against a stand-in for TradeLocker's API with a small simulated broker.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
import { Bridge, TEMPLATE, wrong, dayOf, weekend, parseFeed } from '../tradelocker/AureumTradeLockerBridge.mjs';
const E = createRequire(import.meta.url)('../api/_eqx-bridge.js'), URLF = 'https://aureumdesk.co.uk/api/eqx-bridge?key=owner.x&feed=obsidian', NOW = Date.UTC(2027, 0, 12, 15);
const cfg = (x = {}) => ({ ...TEMPLATE, email: 'e', password: 'p', server: 'S', feedUrl: URLF, accounts: { 1: 95000 }, dryRun: false, ...x });
const row = (id, market, side, entry, stop, target, state = 'open') => ({ id, desk: 'g1', market, side, entry, stop, target, filled: 1, state });
const BUY = row('b1', 'xau', 'buy', 4000, 3990, 4030), SELL = row('s1', 'xau', 'sell', 4000, 4010, 3970), NAS = row('n1', 'nas100', 'buy', 25000, 24960, 25100);
const COL = { positionsConfig: ['id', 'tradableInstrumentId', 'routeId', 'side', 'qty', 'avgPrice', 'stopLossId', 'takeProfitId', 'openDate', 'unrealizedPl', 'strategyId'], ordersConfig: ['id', 'type', 'stopPrice', 'positionId'], ordersHistoryConfig: ['id', 'status', 'positionId'], accountDetailsConfig: ['balance', 'projectedBalance', 'openNetPnL'] };
function world(c = cfg(), n = 1) {
  const w = { now: NOW, rows: [], px: { 11: 4000, 12: 25000 }, bal: 100000, pl: 0, pos: [], ord: [], hist: [], sent: [], urls: [], log: [], seq: 100, mode: '', no: () => false, file: path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tl-')), 's.json') };
  const ok = (d) => ({ status: 200, text: JSON.stringify({ s: 'ok', d }) }), arr = (k, list) => list.map((o) => COL[k].map((x) => (o[x] == null ? null : String(o[x]))));
  w.http = async (m, url, h, b) => {
    if (url === URLF) return { status: 200, text: E.csv(w.rows, Math.floor(w.now / 1000)) }; w.urls.push(url); if (w.no(m, url, b)) return { status: 500, text: '' };
    const u = new URL(url), p = u.pathname.replace('/backend-api', ''); if (p === '/auth/jwt/token') return { status: 201, text: JSON.stringify({ accessToken: 't', refreshToken: 'r' }) }; assert.equal(h.Authorization, 'Bearer t');
    if (p === '/auth/jwt/all-accounts') return { status: 200, text: JSON.stringify({ accounts: Array.from({ length: n }, (_, i) => ({ id: String(i + 1), name: 'ACC' + (i + 1), currency: 'USD', accNum: String(i + 1), accountBalance: '100000' })) }) };
    if (p === '/trade/config') return ok(Object.fromEntries(Object.entries(COL).map(([k, v]) => [k, { columns: v.map((id) => ({ id })) }])));
    if (p.startsWith('/trade/instruments/')) return ok({ lotSize: p.endsWith('11') ? 100 : 1, lotStep: 0.01, minLot: 0.01, maxLot: 50, quotingCurrency: 'USD', baseCurrency: 'XAU' }); if (p === '/trade/quotes') { const v = w.px[u.searchParams.get('tradableInstrumentId')]; return ok({ ap: v, bp: v }); }
    if (m === 'DELETE') { const id = p.split('/').pop(); assert.deepEqual(b, { qty: '0' }); w.pos = w.pos.filter((x) => String(x.id) !== id); return ok(null); }
    const [, , , a, what] = p.split('/'); assert.equal(h.accNum, a);
    if (what === 'instruments') return ok({ instruments: [['XAUUSD', 11], ['NAS100', 12]].map(([name, id]) => ({ name, tradableInstrumentId: id, routes: [{ id: 5, type: 'TRADE' }, { id: 6, type: 'INFO' }] })) });
    if (what === 'state') return ok({ accountDetailsData: [w.bal, w.bal, w.pl] }); if (what === 'positions') return ok({ positions: arr('positionsConfig', w.pos.filter((x) => x.acc === a)) });
    if (what === 'orders' && m === 'GET') return ok({ orders: arr('ordersConfig', w.ord) }); if (what === 'ordersHistory') return ok({ ordersHistory: arr('ordersHistoryConfig', w.hist) });
    if (what === 'orders') { w.sent.push({ a, ...b }); if (w.mode === 'refuse') return { status: 200, text: JSON.stringify({ s: 'error', errmsg: 'no' }) }; const id = w.seq++, sl = w.mode === 'nostop' ? null : w.seq++, o = w.seq++; if (sl) w.ord.push({ id: sl, type: 'stop', stopPrice: b.stopLoss, positionId: id }); w.pos.push({ acc: a, id, tradableInstrumentId: b.tradableInstrumentId, side: b.side, qty: b.qty, stopLossId: sl, openDate: w.now }); if (w.mode === 'lost') return { status: 504, text: '' }; w.hist.push({ id: o, status: 'Filled', positionId: id }); return ok({ orderId: String(o) }); }
    throw new Error('unknown call ' + p);
  };
  w.go = async (cc = c) => { w.b = new Bridge(cc, { now: () => w.now, sleep: async (ms) => { w.now += ms; }, http: w.http, file: w.file, say: (t) => w.log.push(t) }); await w.b.start(); return w; };
  w.run = async (k = 2) => { for (let i = 0; i < k; i++) { w.now += 8e3; await w.b.round(); } return w; }; w.feed = (...r) => { w.rows = r; return w.run(); }; w.said = (t) => w.log.some((x) => x.includes(t)); return w;
}
test('opens in every named account at the set risk, stop and target in the order, no tag, demo server only', async () => {
  const w = await world(cfg({ accounts: { 1: 95000, ACC2: 95000 } }), 2).go(); await w.feed(BUY, NAS); assert.equal(w.sent.length, 4); const o = w.sent[0]; assert.deepEqual([o.side, o.qty, o.type, o.stopLoss, o.stopLossType, o.takeProfit, o.routeId, o.validity], ['buy', '0.5', 'market', 3990, 'absolute', 4030, '5', 'IOC']);
  assert.ok(w.sent.every((x) => !('strategyId' in x))); assert.ok(w.urls.every((u) => u.startsWith('https://demo.tradelocker.com/'))); await w.run(5); assert.equal(w.sent.length, 4); assert.equal(w.pos.length, 4);
});
test('the desk closes it; never a second time; the broker closes it', async () => { const w = await world().go(); await w.feed(BUY); await w.feed({ ...BUY, state: 'closed' }); assert.equal(w.pos.length, 0); await w.feed(BUY); assert.equal(w.sent.length, 1); await w.feed(NAS); w.pos = []; await w.run(3); assert.deepEqual(w.b.st.acc[1].open, {}); });
test('no stop, a removed stop, a loosened stop: closed; a tighter stop stays', async () => {
  let w = world(); w.mode = 'nostop'; await w.go(); await w.feed(BUY); assert.equal(w.sent.length, 1); assert.equal(w.pos.length, 0);
  for (const [f, left] of [[(x) => { x.pos[0].stopLossId = null; }, 0], [(x) => { x.ord[0].stopPrice = 3980; }, 0], [(x) => { x.ord[0].stopPrice = 3999; }, 1]]) { w = await world().go(); await w.feed(BUY); f(w); await w.run(1); assert.equal(w.pos.length, left); }
});
test('a lost answer is found again; a refused order is not repeated; a refused close is', async () => {
  let w = world(); w.mode = 'lost'; await w.go(); await w.feed(BUY); await w.run(20); assert.equal(w.sent.length, 1); assert.equal(w.pos.length, 1); await w.feed({ ...BUY, state: 'closed' }); assert.equal(w.pos.length, 0);
  w = world(); w.mode = 'refuse'; await w.go(); await w.feed(BUY); await w.run(20); assert.equal(w.sent.length, 1); assert.deepEqual(w.b.st.acc[1].open, {});
  w = await world().go(); await w.feed(BUY); w.no = (m) => m === 'DELETE'; await w.feed({ ...BUY, state: 'closed' }); assert.equal(w.pos.length, 1); w.no = () => false; await w.run(1); assert.equal(w.pos.length, 0);
});
test('restart keeps the trade; dry run sends nothing', async () => { let w = await world().go(); await w.feed(BUY); await w.go(); await w.run(5); assert.equal(w.sent.length, 1); w.pos[0].stopLossId = null; await w.run(1); assert.equal(w.pos.length, 0); w = await world(cfg({ dryRun: true })).go(); await w.feed(BUY); assert.equal(w.sent.length, 0); assert.ok(w.said('dry run, nothing sent')); assert.equal(TEMPLATE.dryRun, true); });
test('never opposite ways, never with an unreadable account, never a trade that is not its own', async () => {
  let w = await world(cfg(), 2).go(); w.pos.push({ acc: '2', id: 9, tradableInstrumentId: 11, side: 'buy', qty: '1', openDate: 1 }); await w.feed(SELL); assert.equal(w.sent.length, 0); assert.equal(w.pos.length, 1);
  w = await world(cfg(), 2).go(); w.no = (m, u) => u.includes('/accounts/2/positions'); await w.feed(BUY); assert.equal(w.sent.length, 0);
});
test('floor and daily loss close and block; size never risks past the floor', async () => {
  let w = await world().go(); await w.feed(BUY); w.pl = -5001; await w.run(1); assert.equal(w.pos.length, 0); w.pl = 0; w.now += 2 * 864e5; await w.feed(NAS); assert.equal(w.sent.length, 1);
  w = await world().go(); await w.feed(BUY); w.pl = -3001; await w.run(1); assert.equal(w.pos.length, 0); w.bal = 97000; w.pl = 0; await w.feed(NAS); assert.equal(w.sent.length, 1); w.now = NOW + 8 * 36e5; await w.run(1); assert.equal(w.sent.length, 2);
  w = await world(cfg({ accounts: { 1: 99900 } })).go(); await w.feed(BUY); assert.equal(w.sent[0].qty, '0.1');
});
test('unknown contract size or another currency: not traded', async () => { for (const d of [{ quotingCurrency: 'USD' }, { lotSize: 100, lotStep: 0.01, quotingCurrency: 'JPY', baseCurrency: 'XAU' }]) { const w = world(), h = w.http; w.http = async (m, u, ...r) => (u.includes('/trade/instruments/') ? { status: 200, text: JSON.stringify({ s: 'ok', d }) } : h(m, u, ...r)); await w.go(); await w.feed(BUY); assert.equal(w.sent.length, 0); assert.ok(w.said('is not traded')); } });
test('weekend, days, settings, feed', async () => {
  const w = await world(cfg({ closeBeforeWeekend: true })).go(); await w.feed(BUY); w.now = Date.UTC(2027, 0, 15, 21); await w.run(1); assert.equal(w.pos.length, 0); assert.ok(weekend(Date.UTC(2027, 0, 17, 22))); assert.ok(!weekend(Date.UTC(2027, 0, 17, 23, 10)));
  assert.notEqual(dayOf(Date.UTC(2027, 0, 12, 21, 59), '17:00'), dayOf(Date.UTC(2027, 0, 12, 22), '17:00')); assert.equal(wrong(cfg()), null);
  for (const x of [{ feedUrl: 'https://evil.example/api/eqx-bridge?feed=obsidian' }, { password: '' }, { accounts: { A: 0 } }, { symbols: { eur: 'EURUSD' } }, { riskPercent: 5 }, { dailyLossPercent: 0.1 }, { dayStartsAt: '5pm' }, { dryRun: 'no' }]) assert.ok(wrong(cfg(x)), JSON.stringify(x));
  assert.equal(parseFeed(E.csv([BUY, row('x', 'xau', 'buy', 1, 2, 3)], 1000), 1e6).length, 1); assert.throws(() => parseFeed(E.csv([], 1000), 2e6));
});
