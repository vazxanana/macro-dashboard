// Home's broker warning and open risk (24 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const G = createRequire(import.meta.url)('../assets/desk-guard.js');
const now = Date.parse('2026-12-24T01:12:00Z'), H = (markets, at = '2026-12-24T01:10:00Z') => ({ at, feeds: { files: { markets } } });
const bad = { status: 'bad', ageMin: 1629, issues: [{ detail: 'not updated for 27.1 h' }, { detail: 'status: not configured: CTRADER_CLIENT_ID, CTRADER_CLIENT_SECRET, CTRADER_ACCESS_TOKEN, CTRADER_REFRESH_TOKE' }] };

test('the broker warning says since when, why and which keys', () => {
  const b = G.broker({ health: H({ 'ctrader/mirror.json': bad, 'ctrader/account.json': { status: 'bad', ageMin: 1529, issues: [] } }), live: { at: '2026-12-22T22:01:59Z' }, now });
  assert.equal(b.demo, true); assert.equal(b.live, true); assert.equal(b.why, 'keys'); assert.equal(b.keys.length, 4); assert.equal(new Date(b.since).toISOString(), '2026-12-22T22:01:00.000Z');
});
test('no warning when all is well, when the report itself is old, on a weekend or for a live job switched off', () => {
  const ok = H({ 'ctrader/mirror.json': { status: 'ok' }, 'macro/cot.json': { status: 'bad', issues: [] } }), old = { at: '2026-12-22T22:00:00Z' };
  assert.equal(G.broker({ health: ok, now }), null);
  assert.equal(G.broker({ health: H({ 'ctrader/mirror.json': bad }, '2026-12-23T20:00:00Z'), now }), null);
  assert.equal(G.broker({ health: ok, live: old, liveOn: false, now }), null);
  assert.ok(G.broker({ health: ok, live: old, liveOn: true, now }).live);
  const sat = Date.parse('2026-12-26T12:00:00Z'); assert.equal(G.broker({ health: { ...ok, at: '2026-12-26T11:59:00Z' }, live: old, now: sat }), null);
  assert.equal(G.broker({ health: null, now }), null);
});
test('legs: what a trade is for and against', () => {
  assert.deepEqual(G.legs('EURUSD', 'buy'), [['EUR', 1], ['USD', -1]]); assert.deepEqual(G.legs('USD/JPY', 'sell'), [['USD', -1], ['JPY', 1]]);
  assert.deepEqual(G.legs('XAUUSD', 'buy'), [['metals', 1], ['USD', -1]]); assert.deepEqual(G.legs('XAUUSD.r', 'sell'), [['metals', -1], ['USD', 1]]);
  for (const s of ['NAS100', 'US100.cash', 'US30', 'SPX500', 'GER40', 'USTEC']) assert.equal(G.legs(s, 'buy')[0]?.[0], 'shares', s);
  assert.deepEqual(G.legs('BTCUSD', 'buy'), [['crypto', 1]]); assert.deepEqual(G.legs(null, 'buy'), []); assert.deepEqual(G.legs('EURUSD', ''), []);
});
const p = (symbol, side, atStop, sl = 1, pnl = 0) => ({ symbol, side, atStop, sl, pnl });
test('one bet: gold, silver and the euro bought are all against the dollar, said once', () => {
  const b = G.bets([p('XAUUSD', 'buy', -100), p('XAGUSD', 'buy', -50), p('EURUSD', 'buy', -25)]);
  assert.equal(b.length, 1); assert.equal(b[0].text, 'against the dollar'); assert.equal(b[0].loss, -175);
  assert.equal(G.bets([p('XAUUSD', 'buy', -1), p('XAUUSD', 'buy', -1)]).length, 0, 'one market twice is not two markets');
  assert.equal(G.bets([p('EURUSD', 'buy', -1), p('USDJPY', 'buy', -1)]).length, 0, 'opposite sides of the dollar');
  assert.equal(G.bets([p('XAUUSD', 'buy', null), p('XAGUSD', 'buy', -5)])[0].loss, null, 'an unknown loss is not counted as zero');
});
test('risk: live and demo apart, missing stops and unknown figures said', () => {
  const r = G.risk([{ live: false, currency: 'USD', balance: 1000, positions: [p('XAUUSD', 'buy', -10), p('EURUSD', 'sell', null, null)] }, { live: false, currency: 'USD', balance: 1000, positions: [p('GBPUSD', 'buy', null)] },
    { live: true, currency: 'USD', balance: 500, positions: [p('XAUUSD', 'buy', -5, 1, 2)] }, { live: false, currency: 'GBP', balance: 9, positions: [] }, { error: 'x' }, { open: 2, live: true }]);
  assert.equal(r.list.length, 2); assert.equal(r.list[0].live, true); assert.equal(r.list[0].pct, -1); assert.equal(r.list[0].floating, 2);
  const d = r.list[1]; assert.equal(d.atStop, -10); assert.equal(d.pct, -0.5); assert.equal(d.bare.length, 1); assert.equal(d.unknown, 1); assert.equal(r.lost.length, 2); assert.equal(r.trades, 4);
});
