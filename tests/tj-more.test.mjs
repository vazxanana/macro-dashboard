// The Journal's import and "What costs you money" (assets/tj-more.js, 24 Dec 2026). Made-up trades only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const M = createRequire(import.meta.url)('../assets/tj-more.js');
const run = (text, opt) => { const rows = M.csv(text), t = M.findTable(rows); return { t, ...M.trades(rows, t, opt) }; };

test('numbers: comma or point is the file\'s own', () => {
  assert.equal(M.num('1 234,56', true), 1234.56); assert.equal(M.num('-1,234.50', false), -1234.5); assert.equal(M.num('(25.40)', false), -25.4); assert.equal(M.num('\u221212.5 USD', false), -12.5);
  assert.equal(M.num('0.10 Lots', false), 0.1); assert.equal(M.num('', false), null); assert.equal(M.num('n/a', false), null);
  assert.ok(M.commaFile(['1.234,50', '12,5'])); assert.ok(!M.commaFile(['1,234.50', '12.5']));
});
test('dates: order from the file, zones, an Excel day number', () => {
  assert.equal(M.dayFirst(['03/04/2026', '25/04/2026']), true); assert.equal(M.dayFirst(['03/04/2026', '04/25/2026']), false); assert.equal(M.dayFirst(['03/04/2026']), null);
  assert.equal(M.toIso(M.when('2026.03.05 10:15:30'), 0), '2026-03-05T10:15:30.000Z'); assert.equal(M.toIso(M.when('03/04/2026 2:05 PM', false), 0), '2026-03-04T14:05:00.000Z');
  assert.equal(M.toIso(M.when('2026-03-05T10:15:30+02:00'), 0), '2026-03-05T08:15:30.000Z'); assert.equal(M.toIso(M.when('5 Mar 2026 10:15'), 120), '2026-03-05T08:15:00.000Z');
  assert.equal(M.toIso(M.when('2026.01.15 12:00'), 'ny7'), '2026-01-15T10:00:00.000Z'); assert.equal(M.toIso(M.when('2026.07.15 12:00'), 'ny7'), '2026-07-15T09:00:00.000Z');
  assert.equal(M.toIso(M.when(46086.5), 0), '2026-03-05T12:00:00.000Z'); assert.equal(M.when('31/02/2026'), null); assert.equal(M.when('hello'), null);
});
test('MetaTrader 5: two Times and two Prices, costs added, balance rows and the next section left out', () => {
  const r = run('Trade History Report\nPositions\nTime\tPosition\tSymbol\tType\tVolume\tPrice\tS / L\tT / P\tTime\tPrice\tCommission\tSwap\tProfit\n2026.03.02 09:00:00\t11\tXAUUSD\tbuy\t0.10\t2000.00\t1990.00\t\t2026.03.02 11:00:00\t2010.00\t-0.70\t-0.30\t100.00\n2026.03.03 09:00:00\t12\tEURUSD\tsell\t1\t1.10000\t\t\t2026.03.03 10:00:00\t1.10100\t-7\t0\t-100.00\n2026.03.03 09:00:00\t13\t\tbalance\t\t\t\t\t2026.03.03 10:00:00\t\t\t\t500.00\nOrders\nOpen Time\tOrder\tSymbol\tType\tVolume\tPrice\n2026.03.03 09:00:00\t14\tEURUSD\tbuy\t1\t1.1\n', { zone: 'ny7', ccy: 'USD' });
  assert.equal(r.trades.length, 2); assert.equal(r.skipped.notTrades, 1);
  const [e, g] = r.trades; assert.deepEqual([g.symbol, g.side, g.lots, g.entry, g.exit, g.stop, g.net, g.ccy, g.closedAt], ['XAUUSD', 'buy', 0.1, 2000, 2010, 1990, 99, 'USD', '2026-03-02T09:00:00.000Z']);
  assert.equal(e.net, -107); assert.equal(g.openedAt, '2026-03-02T07:00:00.000Z');
});
test('cTrader: the header names the zone and the currency', () => {
  const r = run('Symbol,Opening direction,Closing time (UTC+0),Entry price,Closing price,Closing Quantity,Net USD,Balance USD\nXAUUSD,Buy,05/03/2026 10:15:00.120,2000.5,1990.5,0.10 Lots,-100.70,900\nXAUUSD,Sell,25/03/2026 10:15:00.120,2000.5,1990.5,0.10 Lots,"1,099.30",1999.30', { zone: 'local' });
  assert.equal(r.zoneKnown, true); assert.equal(r.ccy, 'USD'); assert.deepEqual(r.trades.map((t) => [t.side, t.net, t.lots, t.closedAt]), [['sell', 1099.3, 0.1, '2026-03-25T10:15:00.000Z'], ['buy', -100.7, 0.1, '2026-03-05T10:15:00.000Z']]);
});
test('a European file: semicolons and decimal commas; an unknown file asks for its columns', () => {
  const r = run('Instrument;Side;Close time;Entry price;Exit price;Lots;Net profit\nGBPUSD;Long;13.03.2026 10:00;1,25000;1,25500;0,5;250,00', { zone: 60 });
  assert.deepEqual([r.trades[0].entry, r.trades[0].net, r.trades[0].lots, r.trades[0].closedAt], [1.25, 250, 0.5, '2026-03-13T09:00:00.000Z']);
  const t = M.findTable(M.csv('Name,Symbol,Side,Foo\na,b,c,d')); assert.equal(t.sure, false); assert.equal(M.findTable(M.csv('hello\nworld')), null);
});
test('the same file twice adds nothing; twins in one file both stay; a linked cTrader trade is not doubled', () => {
  const f = 'Symbol,Side,Close time,Entry price,Exit price,Lots,Net\nXAUUSD,buy,2026-03-05 10:00:00,1,2,1,10\nXAUUSD,buy,2026-03-05 10:00:00,1,2,1,10\nXAUUSD,sell,2026-03-06 10:00:00,1,2,1,-5';
  const a = run(f, { zone: 0 }).trades, b = run(f, { zone: 0 }).trades; assert.equal(new Set(a.map((x) => x.ref)).size, 3); assert.deepEqual(a.map((x) => x.ref), b.map((x) => x.ref));
  assert.deepEqual(M.fresh(b, a).dup, { before: 3, linked: 0 });
  const r = M.fresh(a, [{ src: 'ct', symbol: 'XAUUSD', side: 'sell', net: -5, closedAt: '2026-03-06T10:00:30.000Z' }]); assert.equal(r.list.length, 2); assert.equal(r.dup.linked, 1);
});
test('what costs money: losing groups first, counted, few trades said, one currency', () => {
  const t = (o) => ({ symbol: 'XAUUSD', side: 'buy', ccy: 'USD', closedAt: '2026-03-02T10:30:00.000Z', ...o });
  const rows = [...Array(12)].map((_, i) => t({ net: i % 2 ? 10 : -20, setup: 'A', tags: i < 3 ? ['moved my stop', 'london'] : [] })).concat([t({ symbol: 'EURUSD', net: 90 }), t({ net: 500, ccy: 'EUR' }), t({ net: null })]);
  const c = M.costs(rows, 'USD'); assert.equal(c.n, 13);
  const gold = c.losing.find((g) => g.dim === 'Market'); assert.deepEqual([gold.k, gold.n, gold.net, gold.exp, gold.few], ['XAUUSD', 12, -60, -5, false]);
  const m = c.losing.find((g) => g.dim === 'Mistake'); assert.deepEqual([m.k, m.n, m.net, m.few], ['moved my stop', 3, -30, true]);
  assert.ok(!c.losing.some((g) => g.k === 'EURUSD' || g.k === 'Long')); assert.ok(c.losing.every((g, i) => !i || c.losing[i - 1].few < g.few || (c.losing[i - 1].few === g.few && c.losing[i - 1].net <= g.net)));
});
