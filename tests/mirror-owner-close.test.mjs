// node --test tests/mirror-owner-close.test.mjs: a demo copy named in council/ctrader-close.json is closed at the broker while its
// council trade stays open (owner, 6 Dec 2026: "close the usdcad demo copy"); other copies are untouched
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mirrorRound, PT, ownerCloses, ownerCloseFor } from '../council/ctrader-mirror.mjs';

const ENV = { CTRADER_CLIENT_ID: 'fake-client-id', CTRADER_CLIENT_SECRET: 'fake-client-secret', CTRADER_ACCESS_TOKEN: 'fake-access',
  CTRADER_REFRESH_TOKEN: 'fake-refresh', CTRADER_ACCOUNT_ID: '4242', CTRADER_ENV: 'demo', CTRADER_MIRROR: 'on' };
const NOW = 1794000000;
const INFO = { symbolId: 1, digits: 5, lotSize: 10000000, minVolume: 100000, stepVolume: 100000 };

// a minimal fake demo server holding two open positions; a close fills, or is refused while `shut`
function broker({ shut = false } = {}) {
  const sent = [], positions = new Map([['501', { positionId: 501, positionStatus: 1, price: 1.4121, stopLoss: 1.4471, tradeData: { symbolId: 1, volume: 100000, tradeSide: 2 } }],
    ['502', { positionId: 502, positionStatus: 1, price: 1.1, stopLoss: 1.098, tradeData: { symbolId: 1, volume: 100000, tradeSide: 1 } }]]);
  class WS {
    constructor() { setTimeout(() => this.onopen && this.onopen(), 0); }
    send(text) {
      const m = JSON.parse(text); sent.push(m); if (m.payloadType === PT.HEARTBEAT) return;
      const r = (payloadType, payload, d = 0) => setTimeout(() => this.onmessage({ data: JSON.stringify({ clientMsgId: m.clientMsgId, payloadType, payload }) }), d), p = m.payload;
      switch (m.payloadType) {
        case PT.APP_AUTH_REQ: return r(PT.APP_AUTH_RES, {});
        case PT.ACCOUNTS_BY_TOKEN_REQ: return r(PT.ACCOUNTS_BY_TOKEN_RES, { ctidTraderAccount: [{ ctidTraderAccountId: 4242, traderLogin: 77, isLive: false, brokerTitleShort: 'Demo' }] });
        case PT.ACCOUNT_AUTH_REQ: return r(PT.ACCOUNT_AUTH_RES, {});
        case PT.TRADER_REQ: return r(PT.TRADER_RES, { trader: { balance: 100000000, moneyDigits: 2, depositAssetId: 1 } });
        case PT.SYMBOLS_LIST_REQ: return r(PT.SYMBOLS_LIST_RES, { symbol: [{ symbolId: 1, symbolName: 'USDCAD' }] });
        case PT.SYMBOL_BY_ID_REQ: return r(PT.SYMBOL_BY_ID_RES, { symbol: [INFO] });
        case PT.RECONCILE_REQ: return r(PT.RECONCILE_RES, { position: [...positions.values()], order: [] });
        case PT.CLOSE_POSITION_REQ:
          if (shut) return r(PT.ORDER_ERROR_EVENT, { errorCode: 'MARKET_CLOSED', description: 'closed' });
          r(PT.EXECUTION_EVENT, { executionType: 2, position: { positionId: p.positionId } });
          positions.delete(String(p.positionId)); return r(PT.EXECUTION_EVENT, { executionType: 3, position: { positionId: p.positionId, positionStatus: 2 }, deal: { executionPrice: 1.3801 } }, 5);
        default: return r(PT.ERROR_RES, { errorCode: 'UNEXPECTED' });
      }
    }
    close() {}
  }
  return { WS, sent, positions };
}
const open = (positionId, side, sym = 'USDCAD') => ({ positionId, symbol: sym, side, volume: 100000, lots: 0.01, digits: 5, status: 'open', openedAt: '2026-11-08T22:03:09.000Z', stop: side === 'sell' ? 1.4495 : 1.098, stopSetAt: 'x', shadow: true });
const trades = [{ id: 'usdcad-scalp-1', market: 'usdcad', k: 'scalp', side: 'sell', entry: 1.3973, stop: 1.4495, t1: 1.292, status: 'open', shadow: true, opened: NOW - 9e5 },
  { id: 'eurusd-x', market: 'eurusd', k: 'scalp', side: 'buy', entry: 1.1, stop: 1.098, t1: 1.105, status: 'open', shadow: true, opened: NOW - 9e5 }];
const state = () => ({ startedAt: '2026-11-01T00:00:00Z', catchUpAt: 'done', map: { 'usdcad-scalp-1': open('501', 'sell'), 'eurusd-x': open('502', 'buy', 'EURUSD') } });
const LIST = { positions: [{ account: '4242', positionId: '501', trade: 'usdcad-scalp-1', why: 'owner request' }] };

test('ownerCloses / ownerCloseFor read the list by position and by account', () => {
  assert.equal(ownerCloses(LIST, 501), 'owner request');
  assert.equal(ownerCloses(LIST, '502'), null);
  assert.equal(ownerCloses(null, '501'), null);
  assert.deepEqual(ownerCloseFor(LIST, '9999').positions, []);
  assert.equal(ownerCloseFor(LIST, 4242).positions.length, 1);
});

test('the named copy is closed while its council trade stays open; the other copy is untouched', async () => {
  const b = broker();
  const r = await mirrorRound({ env: ENV, trades, state: state(), WS: b.WS, now: NOW, openBooks: [], ownerClose: ownerCloseFor(LIST, '4242') });
  const closes = b.sent.filter((m) => m.payloadType === PT.CLOSE_POSITION_REQ);
  assert.equal(closes.length, 1); assert.equal(closes[0].payload.positionId, 501);
  assert.equal(r.state.map['usdcad-scalp-1'].status, 'closed by owner');
  assert.equal(r.state.map['usdcad-scalp-1'].exitPrice, 1.3801);
  assert.equal(r.state.map['eurusd-x'].status, 'open');
  assert.ok(b.positions.has('502'));
  assert.equal(b.sent.filter((m) => m.payloadType === PT.NEW_ORDER_REQ).length, 0, 'nothing is opened');
});

test('a shut market: the close is tried each round, but logged and alerted once', async () => {
  const b = broker({ shut: true });
  let r = await mirrorRound({ env: ENV, trades, state: state(), WS: b.WS, now: NOW, openBooks: [], ownerClose: ownerCloseFor(LIST, '4242') });
  const n1 = r.log.filter((l) => /owner close/.test(l.msg)).length, a1 = r.alerts.filter((a) => a.kind === 'closefail').length;
  r = await mirrorRound({ env: ENV, trades, state: r.state, WS: b.WS, now: NOW + 60, openBooks: [], ownerClose: ownerCloseFor(LIST, '4242') });
  assert.equal(n1, 1); assert.equal(a1, 1);
  assert.equal(r.log.filter((l) => /owner close/.test(l.msg)).length, 0, 'the same answer again is not logged');
  assert.equal(r.alerts.filter((a) => a.kind === 'closefail').length, 0);
  assert.equal(b.sent.filter((m) => m.payloadType === PT.CLOSE_POSITION_REQ).length, 2);
  assert.equal(r.state.map['usdcad-scalp-1'].status, 'open');
});

test('the committed close list names the USD/CAD copy on the draining account', () => {
  const L = JSON.parse(fs.readFileSync(new URL('../council/ctrader-close.json', import.meta.url), 'utf8'));
  assert.deepEqual(L.positions.map((x) => [x.account, x.positionId, x.trade]), [['10152145', '47373486', 'usdcad-scalp-1793689919']]);
});
