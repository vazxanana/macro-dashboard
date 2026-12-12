// book-big-shadow: the rule on hand-made candles, no look-ahead, and the report against result.json (offline).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build, bigShadow, zoneTarget, simulate, holm, CONFIGS, COST, P } from '../research/edge/book-big-shadow/run.mjs';

const dir = new URL('../research/edge/book-big-shadow/', import.meta.url);
const R = JSON.parse(fs.readFileSync(new URL('result.json', dir), 'utf8'));
const MD = fs.readFileSync(new URL('RESULT.md', dir), 'utf8');
const T0 = Date.UTC(2020, 0, 6, 2) / 1000;   // Monday 02:00 UTC, an H4 boundary

// H4 candles each made of 4 H1 rows; `spec` is [o, h, l, c] per H4 candle, the H1 rows walk o -> l -> h -> c (or o -> h -> l -> c)
function make(spec) {
  const h1 = []; let t = T0 - 14400;
  spec.forEach(([o, h, l, c, upFirst]) => {
    t += 14400; for (let d = new Date(t * 1000); d.getUTCDay() === 6 || (d.getUTCDay() === 0 && d.getUTCHours() < 22); d = new Date(t * 1000)) t += 14400;   // a week as the market has it
    const path = upFirst ? [o, h, l, c] : [o, l, h, c];
    for (let k = 0; k < 4; k++) { const a = k ? path[k - 1] : o, b = path[k]; h1.push([t + k * 3600, a, Math.max(a, b), Math.min(a, b), b]); }
  });
  return { h1, c: build(h1, 'H4') };
}
const flat = (n, base = 100) => Array.from({ length: n }, (_, i) => [base, base + 0.5 + (i % 3) * 0.01, base - 0.5 - (i % 2) * 0.01, base]);

test('Big Shadow: outside, close in the top quarter, room to the left; widest of ten', () => {
  const sig = [100, 101, 98, 100.9];   // outside the flat candles, new low of 7, closes in its top quarter, widest
  const { c } = make([...flat(110), sig, ...flat(25, 101)]);
  assert.equal(bigShadow(c, 110), 1);
  assert.equal(bigShadow(c, 110, { wide: true }), 1);
  assert.equal(make([...flat(110), [100, 101, 98, 99.5], ...flat(25)]).c && bigShadow(make([...flat(110), [100, 101, 98, 99.5], ...flat(25)]).c, 110), 0);   // close mid-range
  assert.equal(bigShadow(make([...flat(110), [100, 100.4, 98, 100.3], ...flat(25)]).c, 110), 0);   // not outside (no higher high)
  // room: a lower low three candles back blocks it
  const blocked = flat(110); blocked[107] = [100, 100.5, 97, 100];
  assert.equal(bigShadow(make([...blocked, sig, ...flat(25, 101)]).c, 110), 0);
  // widest: a wider candle 5 back, outside the 7-candle low (high side) only
  const wide = flat(110); wide[105] = [100, 104, 99.6, 100];
  const cw = make([...wide, sig, ...flat(25, 101)]).c;
  assert.equal(bigShadow(cw, 110), 1); assert.equal(bigShadow(cw, 110, { wide: true }), 0);
  // bearish mirror
  assert.equal(bigShadow(make([...flat(110), [100, 102, 99, 99.1], ...flat(25, 99)]).c, 110), -1);
});

test('zone: a confirmed swing low older than the room window within half an ATR', () => {
  const base = flat(110); base[60] = [100, 100.5, 98.2, 100];   // a swing low at 98.2, 50 candles back
  const sig = [100, 101, 98, 100.9];
  const c = make([...base, sig, ...flat(25, 101)]).c;
  assert.ok(c[60].swL);
  assert.equal(bigShadow(c, 110, { zone: true }), 1);
  assert.equal(bigShadow(make([...flat(110), sig, ...flat(25, 101)]).c, 110, { zone: true }), 0);
  const hi = flat(110); hi[80] = [100, 102.5, 99.6, 100];
  assert.equal(zoneTarget(make([...hi, sig]).c, 110, 1, 101.05), 102.5);
});

test('trade: stop-order entry on the next candle, stop past the far extreme, stop first, no look-ahead', () => {
  const sig = [100, 101, 98, 100.9];
  let { h1, c } = make([...flat(110), sig, [100.9, 102, 100.8, 101.8, true], [101.8, 106, 101.5, 105, true], ...flat(25, 105)]);
  const atr = c[110].atr;
  let t = simulate(h1, c, 110, 1, 1, COST.xau);
  assert.ok(Math.abs(t.fill - (101 + P.ENTRY_BUF * atr)) < 1e-9); assert.ok(Math.abs(t.stop - (98 - P.STOP_BUF * atr)) < 1e-9);
  assert.equal(t.how, 'target'); assert.ok(Math.abs(t.gross - 1) < 1e-9);
  // not touched: no trade
  ({ h1, c } = make([...flat(110), sig, [100.9, 100.95, 100, 100.5], ...flat(25)]));
  assert.equal(simulate(h1, c, 110, 1, 2, COST.xau), null);
  // fills then falls through the stop in the same entry candle: stopped
  ({ h1, c } = make([...flat(110), sig, [100.9, 101.5, 97, 97.5, true], ...flat(25, 97.5)]));
  t = simulate(h1, c, 110, 1, 2, COST.xau); assert.equal(t.how, 'stop'); assert.ok(Math.abs(t.gross + 1) < 1e-9);
  // changing candles after the signal never changes the signal
  const a = make([...flat(110), sig, ...flat(25, 101)]).c, b = make([...flat(110), sig, ...flat(25, 50)]).c;
  assert.equal(bigShadow(a, 110), bigShadow(b, 110));
});

test('Holm and the 24 configurations', () => {
  assert.equal(CONFIGS.length, 24);
  assert.deepEqual(holm([0.01, 0.04, 0.03]), [0.03, 0.06, 0.06]);
});

test('result.json and RESULT.md agree', () => {
  assert.equal(Object.keys(R.configs).length, 24);
  const k = R.passed.length;
  assert.equal(R.verdict, `${k ? 'PASS' : 'FAIL'}, ${k} of 24`);
  assert.match(MD, new RegExp(`\\*\\*Verdict: ${k ? 'PASS' : 'FAIL'}, ${k} of 24`));
  for (const [id, x] of Object.entries(R.configs)) assert.equal(x.pass, Object.values(x.checks).every(Boolean), id);
});
