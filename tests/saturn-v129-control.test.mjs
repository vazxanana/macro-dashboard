import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const C = createRequire(import.meta.url)('../assets/saturn-control.js');
const NOW = Date.UTC(2026, 11, 29, 12);
const one = (q) => { const L = C.parse(q, NOW); return L && (L.length === 1 ? L[0] : L); };

test('plain requests are read', () => {
  const cases = {
    'switch to heikin ashi': { a: 'type', k: 'heikin' }, 'line chart': { a: 'type', k: 'line' }, 'can you show me candles, please': { a: 'type', k: 'candles' }, 'renko': { a: 'type', k: 'renko' }, 'point and figure chart': { a: 'type', k: 'pnf' },
    'hide volume': { a: 'sw', k: 'vol', on: false }, 'turn on session shading': { a: 'sw', k: 'sess', on: true }, 'show bid and ask lines': { a: 'sw', k: 'ba', on: true },
    'log scale': { a: 'scale', k: 'log', on: true }, 'turn off the percent scale': { a: 'scale', k: 'pct', on: false }, 'show 4 charts': { a: 'layout', n: 4 }, 'one chart': { a: 'layout', n: 1 }, 'select chart 2': { a: 'panel', n: 2 },
    'sync the crosshair': { a: 'sync', k: 'cross', on: true }, 'unsync timeframe': { a: 'sync', k: 'tf', on: false }, 'hide the watchlist': { a: 'wl', on: false }, 'add this to my watchlist': { a: 'watch' },
    'hide my drawings': { a: 'drawings', on: false }, 'hide the indicators': { a: 'indhide', on: false }, 'show the last 3 months': { a: 'range', d: 90 }, 'all range': { a: 'range', d: 0 },
    'scroll back 50 candles': { a: 'scroll', dir: -1, n: 50 }, 'go to 3 march 2025': { a: 'date', d: '2025-03-03' }, 'jump to 2025-03-03 14:30': { a: 'date', d: '2025-03-03 14:30' }, 'show me march 2025': { a: 'span', from: Date.UTC(2025, 2, 1) / 1000, to: Date.UTC(2025, 3, 1) / 1000, name: 'March 2025' },
    'chart only': { a: 'focus', on: true }, 'exit full screen': { a: 'full', on: false }, 'go full screen': { a: 'full', on: true }, 'london time': { a: 'tz', name: 'london' }, 'set the time zone to new york': { a: 'tz', name: 'new york' },
    'open the strategy tester': { a: 'open', id: 'strat', button: '#cp-b-shot', row: 'strat' }, 'open studio': { a: 'page', k: 'studio' }, 'open the trade panel': { a: 'refuse' }, 'sign me out': { a: 'refuse' },
  };
  for (const [q, want] of Object.entries(cases)) assert.deepEqual(one(q), want, q);
  assert.equal(C.dateOf('31 february 2025', NOW), null);
  assert.equal(C.dateOf('30 december', NOW), '2025-12-30', 'a date not yet reached this year is last year');
});

test('everyday wording', () => {
  for (const [q, a] of [['zom out alot', 'zoom'], ['show more candles', 'zoom'], ['candles pls', 'type'], ['bars instead of candels', 'type'], ['split into 4', 'layout'], ['jump to now', 'edge'], ['stop replay', 'rp'], ['replay from 1 december', 'rpstart'],
    ['put btc on the watch list', 'wlm'], ['remove silver from the watchlist', 'wlm'], ['show drawings again', 'drawings'], ['take the chart to 15/09/2025', 'date'], ['jump to last monday', 'date'], ['show ytd', 'span'], ['1 year view', 'range']]) assert.equal(C.parse(q, NOW)?.[0].a, a, q);
});

test('several parts in one message, all or nothing', () => {
  assert.deepEqual(C.parse('line chart, hide volume and show 2 charts', NOW).map((x) => x.a), ['type', 'sw', 'layout']);
  assert.equal(C.parse('line chart and tell me about gold', NOW), null);
});

test('what belongs to other readers, and anything that trades, is left alone', () => {
  for (const q of ['show gold 1h', 'two sell orders', 'buy gold', 'show volume profile', 'add ema 20', 'remove the indicators', 'dark mode', 'show my alerts', 'show previous day levels',
    'show the last week', 'mark yesterday high and low', 'delete my layout', 'show me you care', "don't zoom in", 'pause, i need to think about my risk', 'draw a line at 3600', 'show me gold', 'open my journal', 'close', 'close my trade', 'close all positions',
    'approve', 'yes', 'what is a candle chart', 'how do I hide volume', 'undo', 'hide']) assert.equal(C.parse(q, NOW), null, q);
});

test('soft words are only taken when the screen has something for them', () => {
  const env = (replay, open) => ({ doc: { querySelector: () => ({ hidden: !open }) }, page: { hands: { state: () => ({ replay }) } } });
  assert.equal(C.turn('play', env(null)), null);
  assert.ok(C.turn('play', env({ at: 1 })));
  assert.equal(C.turn('close it', env(null, false)), null);
  assert.ok(C.turn('close it', env(null, true)));
  assert.equal(C.turn('hide volume', { doc: {}, page: {} }), null, 'only on X Charts');
});

test('nothing is called done unless the page shows it', async () => {
  const page = { hands: { state: () => ({ n: 1, wl: false, bars: 10, from: 1, to: 5, replay: null }), close() {} } };
  const doc = { querySelector: () => ({ click() {}, classList: { contains: () => false }, hidden: true }), body: { hasAttribute: () => false }, documentElement: { hasAttribute: () => false } };
  for (const q of ['show the watchlist', 'show 2 charts', 'play replay']) {
    const r = await C.perform(C.parse(q), { doc, page });
    assert.equal(r.ok, false, q);
  }
});
