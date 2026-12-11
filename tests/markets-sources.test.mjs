// The Markets page says where each number comes from and how fresh it is (10 Dec 2026): a folded panel above the footer, one line
// per source the page really uses, written in the page's own words. Offline.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../markets.html', import.meta.url), 'utf8');
const js = fs.readFileSync(new URL('../assets/markets.js', import.meta.url), 'utf8');

test('the sources panel names each source the page reads, and is folded by default', () => {
  const m = html.match(/<details class="mk-src" id="mk-src">([\s\S]*?)<\/details>/);
  assert.ok(m, 'the panel is on the page');
  assert.ok(!/<details[^>]*\sopen/.test(m[0]), 'folded until opened');
  for (const w of ['OANDA', 'Kraken', 'Bank for International Settlements', 'FRED', 'Commitments of Traders', 'economic calendar'])
    assert.ok(m[1].includes(w), w);
  assert.match(m[1], /not advice and not a tested edge/);
  assert.ok(!/<script|href=/.test(m[1]), 'plain text only');
});

test('every source the panel names is one the page code reads', () => {
  assert.ok(/\/md\/stream/.test(js) && /src=kraken/.test(js), 'OANDA stream and Kraken candles');
  assert.ok(/cbrates/.test(js), 'central bank rates');
  assert.ok(/cot\.json/.test(js), 'positioning');
  assert.ok(/week-ahead\.json/.test(js), 'the week\'s releases');
});

test('the panel sits above the footer and has a phone layout and a visible focus ring', () => {
  assert.ok(html.indexOf('id="mk-src"') < html.indexOf('<p class="foot">'));
  assert.match(html, /\.mk-src > summary:focus-visible/);
  assert.match(html, /@media \(max-width: 640px\) \{ \.mk-src dl/);
});

test('the panel is full width, so a flex column never sizes it to its text (it ran 726 px wide on a 390 px phone)', () => {
  assert.match(html, /\.mk-src \{ width: 100%; min-width: 0; box-sizing: border-box; max-width: 90ch;/);
});
