// book-ema-fib: the pieces on hand-made candles, and the report against result.json (offline).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ema, swings, toH4, levels, clusters, manage, holm, TESTS } from '../research/edge/book-ema-fib/run.mjs';

const dir = new URL('../research/edge/book-ema-fib/', import.meta.url);
const R = JSON.parse(fs.readFileSync(new URL('result.json', dir), 'utf8'));
const MD = fs.readFileSync(new URL('RESULT.md', dir), 'utf8');
const PRE = fs.readFileSync(new URL('PREREGISTRATION.md', dir), 'utf8');

test('EMA starts at the simple mean, then k = 2 / (n + 1)', () => {
  const e = ema([1, 2, 3, 4], 3);
  assert.deepEqual(e.slice(0, 2), [null, null]);
  assert.equal(e[2], 2);
  assert.equal(e[3], 4 * 0.5 + 2 * 0.5);
});

test('a swing is known only three candles later', () => {
  const hs = [1, 2, 3, 9, 3, 2, 1, 1], c = hs.map((h, i) => ({ t: i * 3600, o: h, h, l: h - 0.5, c: h }));
  const s = swings(c).filter((x) => x.type === 'H');
  assert.equal(s.length, 1); assert.equal(s[0].i, 3); assert.equal(s[0].ci, 6);
});

test('H4 buckets on UTC, readable after their last H1 candle', () => {
  const c = [0, 1, 2, 3, 4].map((k) => ({ t: 1577836800 + k * 3600, o: k, h: k + 1, l: k - 1, c: k + 0.5 }));
  const h4 = toH4(c);
  assert.equal(h4.length, 2); assert.equal(h4[0].at, 1577836800 + 4 * 3600); assert.equal(h4[0].h, 4); assert.equal(h4[0].c, 3.5);
});

test('a cluster needs two sources inside the band', () => {
  assert.equal(clusters([{ p: 10, src: 'r0' }, { p: 10.1, src: 'r0' }], 0.25).length, 0);
  const z = clusters([{ p: 10, src: 'r0' }, { p: 10.2, src: 'e1' }, { p: 12, src: 'r1' }], 0.25);
  assert.deepEqual(z, [{ lo: 10, hi: 10.2 }]);
});

test('buy levels: retracements of the last high and extensions of down legs lie below it', () => {
  const sw = [{ i: 1, type: 'H', p: 110 }, { i: 3, type: 'L', p: 100 }, { i: 5, type: 'H', p: 120 }].map((x) => ({ ...x, ci: x.i + 3 }));
  const lv = levels(sw);
  assert.ok(lv.buy.some((x) => Math.abs(x.p - 110) < 1e-9));            // 0.5 of 100 -> 120
  assert.ok(lv.buy.some((x) => Math.abs(x.p - (110 - 1.272 * 10)) < 1e-9)); // 1.272 extension of 110 -> 100
  assert.ok(lv.buy.every((x) => x.p < 120));
});

test('stop first when one candle touches stop and target; every trade has a stop', () => {
  const c = [{ t: 0, o: 100, h: 100.5, l: 99.5, c: 100 }, { t: 3600, o: 100, h: 103, l: 98, c: 100 }];
  for (let k = 0; k < 130; k++) c.push({ t: (k + 2) * 3600, o: 100, h: 100.1, l: 99.9, c: 100 });
  const D = { mk: 'nas100', c, e20: c.map(() => null) };
  const tr = manage(D, 1, 1, 99, 2);
  assert.equal(tr.how, 'stop'); assert.equal(tr.gross, -1);
  assert.equal(manage(D, 1, 1, 101, 2), null);   // a stop above a buy's entry is no trade
});

test('Holm and the report', () => {
  assert.deepEqual(holm([0.01, 0.04, 0.03]).map((x) => +x.toFixed(2)), [0.03, 0.06, 0.06]);
  assert.equal(Object.keys(R.tests).length, TESTS.length);
  const k = Object.values(R.tests).filter((x) => x.pass).length;
  assert.equal(R.verdict, k ? `PASS, ${k} of 6` : 'FAIL, 0 of 6');
  assert.match(MD, new RegExp(`Verdict: ${R.verdict.split(',')[0]}, ${k} of 6`));
  for (const [id, x] of Object.entries(R.tests)) assert.equal(x.pass, Object.values(x.checks).every(Boolean), id);
  assert.match(PRE, /pushed alone, before `run\.mjs` exists/);
});
