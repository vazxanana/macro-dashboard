// Markets: the central bank tile when the BIS file is behind a decision, and the Technicals tab's two layout rules (23 Dec 2026)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const rd = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8'), js = rd('assets/markets.js'), H = rd('markets.html');
const src = js.slice(js.indexOf('  function cbOf(cc, c)'), js.indexOf('  function ratesWorld(m, c)'));
const T = Date.parse('2026-12-17T13:15:00Z') / 1000;
const tile = (cc, bank, past) => new Function('num', 'dDay', 'day', 'calFor', src + 'return rateTile;')((v) => Number.isFinite(v), String, () => '17 Dec', () => ({ rate: { past } }))(cc,
  { cbr: { rates: { [cc]: { rate: 2.5, asOf: '2026-12-15' } } }, bd: { banks: { [cc]: { rate: bank } } } })[2];
test('a decision newer than the BIS file: the futures feed\'s rate with its source; without one, the consensus', () => {
  assert.match(tile('EUR', 2.75, { t: T, exp: '2.90%' }), /decision on 17 Dec: now 2\.75% \(CondorEdge/);
  assert.match(tile('EUR', 2.5, { t: T, exp: '2.90%' }), /expected 2\.90% \(the main refinancing rate/);
  assert.match(tile('GBP', 2.5, { t: T, exp: '4.25%' }), /expected 4\.25%$/);
});
test('the price row of the levels is a table row, the performance tiles a grid', () => {
  assert.doesNotMatch(H, /^\s*\.now \{/m); assert.match(H, /p\.now \{/); assert.match(H, /\.tiles \{ display: grid/);
});
test('a currency index keeps today\'s candle and marks it live; the closed-candle reader skips it', () => {
  const cut = (a, b) => js.slice(js.indexOf(a), js.indexOf(b, js.indexOf(a))), bar = (c, live) => ({ open: c, high: c, low: c, close: c, ...(live ? { live: true } : {}) });
  assert.doesNotMatch(cut('  function pairBars(', '  function basket('), /!x\.live/);
  const { buildIdx, monClosed } = new Function('MAJ', 'DP', cut('  function basket(', '  function byTime(') + cut('  function monClosed(', '  function monStats(') + 'return { buildIdx, monClosed };')(['USD', 'EUR'], { EUR: { inv: false } });
  const D = 86400, I = buildIdx('EUR', { EUR: { 0: bar(1), [D]: bar(1.1, true) } }, 0);
  assert.deepEqual(I.map((b) => b.live === true), [false, true]); assert.equal(monClosed(I, D * 1.5).length, 1);
});
