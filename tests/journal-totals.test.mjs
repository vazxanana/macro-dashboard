// node --test tests/journal-totals.test.mjs: the trade journal's totals say what they leave out (assets/ms-tj.js, 23 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const P = createRequire(import.meta.url)('../assets/ms-tj.js'), read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
test('an account that did not answer, a cut history and accounts past the limit are named', () => {
  assert.equal(P.coverage([], [], 0), '');
  assert.match(P.coverage(['Demo ·22', 'Live ·33'], [], 0), /^Demo ·22 and Live ·33 could not be read just now/);
  assert.match(P.coverage([], ['Demo ·11'], 0), /more trades than cTrader sends at once/);
  assert.match(P.coverage([], [], 2), /^2 more linked accounts are not read here\.$/);
});
test('a failed account keeps the trades of its last reading, and is asked again', () => {
  const js = read('assets/ms-tj.js'); assert.match(js, /else \{ miss\.push\(accLabel\(a\)\); out\.push\(\.\.\.\(J\.trades \|\| \[\]\)\.filter\(/); assert.match(js, /J\.tradesAt = miss\.length \? 0 : Date\.now\(\)/);
});
test('a day is the day on the reader\'s own clock', () => {
  const was = process.env.TZ; process.env.TZ = 'Europe/Berlin';
  try { assert.equal(P.dayKey('2026-12-21T23:30:00Z'), '2026-12-22'); assert.equal(P.dayKey('2026-12-22T09:00:00Z'), '2026-12-22'); assert.equal(P.dayKey('x'), ''); } finally { if (was === undefined) delete process.env.TZ; else process.env.TZ = was; }
});
test('results in another currency are counted apart and the page says so', () => {
  const s = P.stats([{ net: 10, ccy: 'USD', closedAt: 'a' }, { net: 5, ccy: 'USD', closedAt: 'a' }, { net: 7, ccy: null, closedAt: 'a' }, { net: null, closedAt: 'a' }]); assert.equal(s.net, 15); assert.equal(s.other, 1); assert.equal(s.open, 1);
  assert.match(read('assets/ms-tj.js'), /S\.other \|\| S\.open \? `<p class="tj-out">/);
  assert.match(read('api/ctrader-link.js'), /days: b\.days, reportCoverage: true/);
});
