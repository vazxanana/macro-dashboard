// Markets: what drives each market, its name in a sentence, the dollar's real rate, and a feed's placeholder title (23 Dec 2026)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { file } from '../council/market-news.mjs';
const js = readFileSync(new URL('../assets/markets.js', import.meta.url), 'utf8');
const cut = (a, b) => js.slice(js.indexOf(a), js.indexOf(b, js.indexOf(a)));
test('no market is listed among its own drivers', () => {
  const src = cut('  var DRV = {', '\n', js), DRV = new Function(cut('  var DRV = {', '  function pearson(') + 'return DRV;')();
  assert.ok(src && DRV.wtico.length === DRV.bco.length);
  for (const [k, L] of Object.entries(DRV)) assert.ok(!L.some((x) => x[0] === k.toLowerCase()), k);
});
test('a name inside a sentence', () => {
  const inText = new Function('nm', cut('  function inText(m)', '\n') + 'return inText;')(() => 'euro');
  assert.deepEqual([{ cur: true, ccy: 'EUR' }, { name: 'Gold', grp: 'Metals' }, { name: 'WTI crude', grp: 'Energy' }, { name: 'Natural gas', grp: 'Energy' }, { name: 'Nasdaq 100', grp: 'Indices' }, { name: 'Bitcoin', grp: 'Crypto' }].map(inText),
    ['the euro', 'gold', 'WTI crude', 'natural gas', 'Nasdaq 100', 'bitcoin']);
});
test('the dollar\'s real policy rate uses the inflation shown beside it', () => {
  const f = new Function('num', 'cbOf', 'pf', 'ymLabel', cut('  function worldTiles(', '\n  }\n') + '\n  }\nreturn worldTiles;')(Number.isFinite, () => ({ rate: 4 }), (v) => v.toFixed(1) + '%', (m) => m);
  const c = { wd: { ccys: { USD: { cpi: { v: 3.5, month: '2026-09' } } } } }, row = f('USD', c, [['Inflation (CPI, year)', '3.0%', 'Nov 2026']]).find((x) => x[0] === 'Real policy rate');
  assert.equal(row[1], '1.0%'); assert.match(row[2], /inflation 3\.0% \(Nov 2026\)/);
});
test('a feed\'s placeholder is not a headline', () => {
  const now = 1.8e9, it = (title) => ({ title, src: 'x', link: null, at: now - 60 });
  assert.deepEqual(file([it('Gold news by CNBC TV18 on TradingView, 2026-12-23 — cnbctv:0fb595f29094b:0'), it('Gold prices slip: dollar firm')], now)._all.map((x) => x.title), ['Gold prices slip: dollar firm']);
});
