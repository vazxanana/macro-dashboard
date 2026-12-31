// 23 Dec 2026: a week with more than 500 deals is read whole, in halves; what stays cut is said
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { _t } = createRequire(import.meta.url)('../api/ctrader-link.js');
const NOW = 1794600000000, P = _t.PT;
function broker(times) {   // the newest 500 deals of the window asked, as cTrader's own limit
  const asked = [];
  class WS { constructor() { setTimeout(() => this.onopen && this.onopen(), 0); } close() {}
    send(text) { const m = JSON.parse(text), p = m.payload, r = (t, pl) => setTimeout(() => this.onmessage({ data: JSON.stringify({ clientMsgId: m.clientMsgId, payloadType: t, payload: pl }) }), 0);
      switch (m.payloadType) {
        case P.APP_AUTH_REQ: return r(P.APP_AUTH_RES, {});
        case P.ACCOUNT_AUTH_REQ: return r(P.ACCOUNT_AUTH_RES, {});
        case P.TRADER_REQ: return r(P.TRADER_RES, { trader: { balance: 100000, moneyDigits: 2, depositAssetId: 9 } });
        case P.ASSET_LIST_REQ: return r(P.ASSET_LIST_RES, { asset: [{ assetId: 9, name: 'USD' }] });
        case P.SYMBOLS_LIST_REQ: return r(P.SYMBOLS_LIST_RES, { symbol: [{ symbolId: 1, symbolName: 'EURUSD' }] });
        case P.RECONCILE_REQ: return r(P.RECONCILE_RES, {});
        case P.UNREALIZED_PNL_REQ: return r(P.UNREALIZED_PNL_RES, { moneyDigits: 2 });
        case P.SYMBOL_BY_ID_REQ: return r(P.SYMBOL_BY_ID_RES, { symbol: [{ symbolId: 1, lotSize: 10000000, digits: 5 }] });
        case P.DEAL_LIST_REQ: { asked.push(p); const all = times.map((t, i) => ({ t, i })).filter((x) => x.t >= p.fromTimestamp && x.t <= p.toTimestamp).sort((a, b) => b.t - a.t);
          return r(P.DEAL_LIST_RES, { hasMore: all.length > 500, deal: all.slice(0, 500).map((x) => ({ dealId: x.i + 1, positionId: x.i + 1, symbolId: 1, tradeSide: 2, filledVolume: 100000, executionPrice: 1.1, executionTimestamp: x.t,
            closePositionDetail: { entryPrice: 1.1, grossProfit: 100, swap: 0, commission: 0, closedVolume: 100000, moneyDigits: 2 } })) }); }
        default: throw new Error('unexpected ' + m.payloadType);
      } } }
  return { WS, asked };
}
const read = (b, days) => _t.readAccount({ CTRADER_CLIENT_ID: 'i', CTRADER_CLIENT_SECRET: 's' }, b.WS, 'tok', { id: '77', live: false }, { days, now: NOW, reportCoverage: true });
test('1,200 closed trades in one week all count, once each', async () => {
  const b = broker(Array.from({ length: 1200 }, (_, i) => NOW - 1000 - i * 480e3)), r = await read(b, 7);
  assert.equal(r.history.length, 1200); assert.equal(new Set(r.history.map((h) => h.id)).size, 1200);
  assert.equal(r.historyComplete, true); assert.equal(r.history.reduce((a, h) => a + h.net, 0), 1200);
  assert.ok(b.asked.every((p) => p.toTimestamp >= p.fromTimestamp && p.toTimestamp - p.fromTimestamp <= 7 * 86400e3));
});
test('a quiet week takes one request; deals too close together to split are said to be cut', async () => {
  const q = broker([NOW - 5e3]); assert.equal((await read(q, 7)).historyComplete, true); assert.equal(q.asked.length, 1);
  const b = broker(Array.from({ length: 700 }, (_, i) => NOW - 1000 - i)), r = await read(b, 7);
  assert.equal(r.historyComplete, false); assert.ok(b.asked.length <= 17);
});
test('the bots never ask for more than a week of deals in one request, however long a trade or an order was open', async () => {
  const { bookNets } = await import('../council/live-obsidian.mjs'), { dealLinks } = await import('../council/ctrader-mirror.mjs');
  const now = NOW / 1000, WEEK = 7 * 86400e3, asked = [];
  const s = { send: async (t, p) => { if (p.toTimestamp - p.fromTimestamp > WEEK) throw new Error('INCORRECT_BOUNDARIES'); asked.push(p);
    return { deal: [{ positionId: 5, orderId: 8, executionTimestamp: NOW - 3600e3, closePositionDetail: { grossProfit: 1500, swap: -100, commission: -50, moneyDigits: 2, closedVolume: 100 } }].filter((d) => d.executionTimestamp >= p.fromTimestamp && d.executionTimestamp <= p.toTimestamp) }; } };
  const t = { positionId: '5', status: 'closed', openedAt: new Date(NOW - 10 * 86400e3).toISOString(), closedAt: new Date(NOW - 3600e3).toISOString(), riskUsd: 10, volume: 100 };
  assert.equal(await bookNets(s, 1, [t], now), 1); assert.equal(t.net, 13.5); assert.equal(t.R, 1.35);
  asked.length = 0; const L = await dealLinks(s, 1, NOW - 10 * 86400e3, NOW + 60e3); assert.equal(L.get('8'), '5'); assert.equal(asked.length, 2);
});
test('the Live page and the Journal get every closed trade the total counts', async () => {
  const { handle } = createRequire(import.meta.url)('../api/ctrader-link.js');
  const history = Array.from({ length: 1500 }, (_, i) => ({ id: String(i), positionId: String(i + 1), symbol: 'EURUSD', side: 'buy', closedAt: new Date(NOW - i * 60e3).toISOString(), net: 1 }));
  const opts = { env: { CTRADER_CLIENT_ID: 'i', CTRADER_CLIENT_SECRET: 's', CTRADER_LINK_KEY: 'k'.repeat(32), BLOB_READ_WRITE_TOKEN: 't' }, deps: { who: async () => ({ u: 'owner' }),
    store: { get: async (k) => (k === 'owner' ? { accessToken: 'a', exp: Date.now() + 1e6 } : null), set: async () => {}, del: async () => {} },
    readAccounts: async () => [{ id: '77', login: '10001234', live: false, demoEligible: true }],
    readAccount: async () => ({ account: { currency: 'USD' }, balance: 1, floating: 0, equity: 1, open: [], orders: [], history, historyComplete: true, days: 30, at: new Date(NOW).toISOString() }) } };
  const hit = async (action, account) => { const r = { setHeader() {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } }; await handle({ method: 'POST', headers: { host: 'x.test', origin: 'https://x.test' }, body: { action, account } }, r, opts); return r.body; };
  const key = (await hit('obsidian-v3-check')).accounts[0].key, a = await hit('obsidian-v3-account', key), j = await hit('obsidian-v3-journal', key);
  assert.equal(a.closes.length, 1500); assert.equal(a.closes.reduce((s, h) => s + h.net, 0), a.netClosed); assert.equal(j.history.length, 1500); assert.equal(j.historyComplete, true);
});
test('a week the broker did not answer for is filled from the live snapshot before', async () => {
  const { keepClosed } = await import('../council/live-account.mjs'), at = new Date(NOW).toISOString(), c = (id, days) => ({ positionId: id, closedAt: new Date(NOW - days * 86400e3).toISOString(), net: 1 });
  const prev = { account: '…321', closed: [c('new', 1), c('gone', 3), c('mid', 10), c('old', 40)] }, out = { account: '…321', at, closed: [c('new', 1)], closedFrom: new Date(NOW - 7 * 86400e3).toISOString() };
  assert.deepEqual(keepClosed(out, prev, []).closed.map((x) => x.positionId), ['new', 'mid']);
  assert.deepEqual(keepClosed({ ...out, closedFrom: undefined }, prev, []).closed.map((x) => x.positionId), ['new']);
  assert.deepEqual(keepClosed({ ...out, account: '…999' }, prev, []).closed.map((x) => x.positionId), ['new']);
});
test('the demo check says whether demo routing is on for the account it checked', async () => {
  const page = (await import('node:fs')).readFileSync(new URL('../live.html', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /routing is still off/); assert.match(page, /x\.key === key; \}\) \? 'Demo routing is on for this account\.' : 'Demo routing is off for this account\.'/);
});
