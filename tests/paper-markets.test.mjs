// node --test tests/paper-markets.test.mjs: the paper account on X Charts knows every market of the page (23 Dec 2026): decimals and size.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), C = req('../assets/cp-core.js'), O = fs.readFileSync(new URL('../api/_oanda.js', import.meta.url), 'utf8'), pro = fs.readFileSync(new URL('../assets/charts-pro.js', import.meta.url), 'utf8');
const rates = { eurusd: 1.1, gbpusd: 1.3, audusd: 0.65, nzdusd: 0.6, usdjpy: 155, usdchf: 0.8, usdcad: 1.4, xag: 50, usdcnh: 7, usdhkd: 7.8, usdsgd: 1.3 };
const window = { msQuoteUsd: (I) => (I && I.quote && rates[I.quote[0]] ? (I.quote[1] > 0 ? rates[I.quote[0]] : 1 / rates[I.quote[0]]) : null) }, m = { exports: {} };
vm.runInNewContext(fs.readFileSync(new URL('../assets/ms-paper.js', import.meta.url), 'utf8'), { module: m, window, Math, Number, JSON, Date, Object, Array, String, Infinity, NaN, isFinite });
const size = m.exports.sizeText || window.MSPaper.sizeText;
test('every market has its own decimals and a size that can be said', () => {
  for (const x of C.MARKETS) { const I = C.instOf(x.k); assert.equal(I.dec, x.dec, x.k); assert.equal(I.label, x.label); if (I.quote) assert.ok(C.BY[I.quote[0]], x.k + ' is converted through a market the page has'); assert.doesNotMatch(size(I, 1000, 1), /once the rate|undefined|NaN/, x.k); }
});
test('the quote currency is the one of the candle service', () => {
  const Q = Object.fromEntries([...O.matchAll(/\['([a-z0-9]+)', '[A-Z0-9]+_([A-Z]{3})'/g)].map((x) => [x[1], x[2]])); assert.ok(Object.keys(Q).length > 50);
  for (const [k, q] of Object.entries(Q)) if (C.BY[k]) assert.equal(C.quoteOf(k), q, k);
});
test('sizes risk the money asked for', () => {
  // 100 dollars over 0.0020 of EUR/NZD: 50,000 dollars a price unit; one lot moves 100,000 NZD = 60,000 dollars
  assert.equal(size(C.instOf('eurnzd'), 50000, 1.95), '0.83 lot'); assert.equal(size(C.instOf('de40'), 11, 24000), '10 units'); assert.equal(size(C.instOf('natgas'), 1000, 3.2), '1000 MMBtu'); assert.equal(size(C.instOf('usdmxn'), 1000, 18), '0.18 lot');
  // 100 dollars over 20 points of the Nasdaq: 5 dollars a point = 2.5 MNQ or a quarter of an NQ
  assert.equal(size(C.instOf('mnq'), 5, 28000), '2.5 MNQ'); assert.equal(size(C.instOf('nq'), 5, 28000), '0.25 NQ'); assert.equal(size(C.instOf('mgc'), 20, 3650), '2 MGC');
  const keep = rates.nzdusd; delete rates.nzdusd; assert.equal(size(C.instOf('eurnzd'), 50000, 1.95), 'size once the rate loads'); rates.nzdusd = keep;
});
test('X Charts hands the account every market and a dollar rate', () => { assert.match(pro, /window\.msQuoteUsd = \(I\) =>/); assert.match(pro, /\(window\.MS_INST \|\| \{\}\)\[m\.k\] \|\| C\.instOf\(m\.k\)/); });
