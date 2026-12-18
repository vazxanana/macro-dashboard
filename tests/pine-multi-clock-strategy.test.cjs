'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const MS = require('../assets/ms-script');
const HTF = require('../assets/astraea-htf');

// Fixed, synthetic fixture shaped like a confirmed M15/M5 filter with M1 execution.
// It does not encode the owner's complete setup or assert native TradingView parity.
const source = `//@version=6
strategy("Confirmed 15/5/1", commission_type=strategy.commission.cash_per_order, commission_value=1)
m15 = request.security(syminfo.tickerid, "15", close[1], lookahead=barmerge.lookahead_on)
m5 = request.security(syminfo.tickerid, "5", close[1], lookahead=barmerge.lookahead_on)
if m15 > 105 and m5 >= 114 and m5[1] < 114
    strategy.entry("M1", strategy.long, qty=2)
if bar_index == 40
    strategy.close("M1")
plot(m15)
plot(m5)
`;
const candles = Array.from({length: 90}, (_, i) => {
  const close = 80 + i;
  return {time: i * 60, open: close, high: close + 1, low: close - 1, close};
});
function run(bars) {
  const p = HTF.prepare(source, bars, MS, 60);
  return MS.run('pine', p.source, p.bars, {baseSec: 60, pointValue: 1, scriptFirst: true, externalSeries: p.externalSeries});
}

test('M1 execution waits for both confirmed M15 and M5 filters, then fills on the next open', () => {
  const r = run(candles);
  const [m15, m5] = r.plots.map(plot => plot.v);
  assert.deepEqual([m15[14], m15[15], m15[29], m15[30], m15[34], m15[35]], [null,94,94,109,109,109]);
  assert.deepEqual([m5[4], m5[5], m5[29], m5[30], m5[34], m5[35]], [null,84,104,109,109,114]);
  assert.deepEqual(r.strategy.trades.map(t => [t.i,t.j,t.entry,t.exit,t.qty,t.fees,t.pnl]), [[36,41,116,121,2,2,8]]);
});

test('changing all later M1 prices cannot change the confirmed M15/M5 decision or its fill', () => {
  const changed = candles.map((row, i) => i <= 36 ? row : {
    time: row.time, open: row.open + 500, high: row.high + 500, low: row.low + 500, close: row.close + 500
  });
  const a = run(candles), b = run(changed);
  assert.deepEqual(a.plots.map(p => p.v.slice(0,37)), b.plots.map(p => p.v.slice(0,37)));
  const entry = r => r.strategy.trades.map(t => [t.i,t.t0,t.entry]);
  assert.deepEqual(entry(a), [[36,2160,116]]);
  assert.deepEqual(entry(a), entry(b));
});
