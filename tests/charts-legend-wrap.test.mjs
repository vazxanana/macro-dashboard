// The chart's price line stays on one line on a narrow chart, and the Layout / market menus are not see-through (29 Nov 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const page = readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');
const soft = readFileSync(new URL('../assets/soft.css', import.meta.url), 'utf8');

test('each chart is measured on its own width: the time drops under 640 px, the change under 440 px', () => {
  assert.match(page, /#v-charts \.ms-chart, #v-charts \.mm-chart \{ container-type: inline-size; \}/);
  assert.match(page, /@container \(max-width: 640px\) \{ #v-charts \.ch-lg \.t \{ display: none; \} \}/);
  assert.match(page, /@container \(max-width: 440px\) \{ #v-charts \.ch-lg \.chg \{ display: none; \}/);
});

test('the Layout menu and the market list take the floating glass (they were see-through over the watchlist)', () => {
  const rule = soft.split('\n').find((l) => l.includes('#ms-sty-pop') && l.includes('{'));
  assert.ok(rule && rule.includes('#ms-lay-pop') && rule.includes('#ms-mk-list'), rule);
});

test('on a phone the "…" over the candles is just its dots until it is opened', () => {
  assert.match(page, /\.ms-cn \.cn-more \{ display: inline-block; opacity: \.75; background: transparent; border-color: transparent;/);
  assert.match(page, /\.ms-cn\.cn-open \.cn-more \{ opacity: 1; background: var\(--au-surface-2/);
});

test('the toolbar in groups: timeframe button, a visible Chart and All, dividers, tooltips, no storage but the last single timeframe', () => {
  const i = page.indexOf('<style id="ms-tb2-css">'), j = page.indexOf('</script>', page.indexOf('<script id="ms-tb2-js">'));
  assert.ok(i > 0 && j > i);
  const b = page.slice(i, j);
  for (const k of ['tb-tf', 'tb-one', '.tb-sep.s1', '#ms-tip', '[data-view="all"]:not(#x) { display: inline-flex !important;']) assert.ok(b.includes(k), k);
  assert.match(b, /\.sec-h::after \{ display: none; \}/);   // the old forced break fell before the market
  const sets = [...b.matchAll(/localStorage\.setItem\('([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(sets, ['ms-tb-last']);
  assert.ok(!/fetch\(|\.place|order\(/i.test(b.slice(b.indexOf('<script'))), 'display only');
  // the drawing rail in groups and the tool in use filled
  assert.match(b, /#ms-dr-bar > \[data-dt\]\[aria-pressed="true"\]/);
});
