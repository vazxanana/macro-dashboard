// node --test tests/order-flow.test.mjs: the order flow study's pieces on made-up candles.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { m15, mark, signal, trade, flowBefore, LOOK } from '../research/edge/order-flow/lib.mjs';
const row = (t, o, h, l, c, buy = 1, sell = 1, sp = 0) => [t, o, h, l, c, o + sp, h + sp, l + sp, c + sp, buy, sell];

test('15-minute candles add their flow, and a candle short of a row is left out', () => {
  const cs = m15([row(0, 1, 3, 1, 2, 5, 1), row(300, 2, 4, 2, 3, 5, 1), row(600, 3, 3, 0, 1, 0, 2), row(900, 1, 1, 1, 1)]);
  assert.equal(cs.length, 1); assert.deepEqual([cs[0].o, cs[0].h, cs[0].l, cs[0].c, cs[0].net, cs[0].last], [1, 4, 0, 1, 6, 2]);
});
test('the flow score reads earlier candles only, and picks follow or absorption by the close', () => {
  const mk = (last) => { const cs = Array.from({ length: LOOK + 1 }, (_, i) => ({ t: i * 900, o: 10, h: 11, l: 9, c: 10, net: i % 2 ? 1 : -1, vol: 2 })); Object.assign(cs[LOOK], last); return mark(cs); };
  const up = mk({ net: 5, c: 10.5 }); assert.equal(up[LOOK].z, 5); assert.equal(up[LOOK - 1].z, null);
  assert.equal(signal(up, LOOK, 'S1'), 1); assert.equal(signal(up, LOOK, 'S2'), 0);
  const ab = mk({ net: 5, c: 9.5 }); assert.equal(signal(ab, LOOK, 'S1'), 0); assert.equal(signal(ab, LOOK, 'S2'), -1);
  assert.equal(signal(mk({ net: -5, h: 12 }), LOOK, 'S3'), -1); assert.equal(signal(mk({ net: 5, h: 12 }), LOOK, 'S3'), 0);
});
test('a trade buys the ask and sells the bid; the stop comes first; a gap fills at the open; four hours at most', () => {
  const a = trade([row(0, 100, 100, 100, 100, 1, 1, 1), row(300, 100, 110, 98, 100, 1, 1, 1)], 0, 1, 2, { slip: 0.5 });
  assert.equal(a.how, 'stop'); assert.equal(a.net, -1.5);
  const g = trade([row(0, 100, 100, 100, 100), row(300, 95, 95, 95, 95)], 0, 1, 2); assert.equal(g.net, -2.5);
  const s = trade([row(0, 100, 100, 95, 95)], 0, -1, 2); assert.equal(s.how, 'target'); assert.equal(s.net, 2);
  const flat = trade(Array.from({ length: 60 }, (_, i) => row(i * 300, 100, 100, 100, 100, 1, 1, 1)), 0, 1, 2); assert.equal(flat.endT, 14400); assert.equal(flat.gross, 0); assert.equal(flat.net, -0.5); assert.equal(flat.net2, -1);
});
test('the hour before a fill never includes the fill candle', () => {
  const f = new Map(Array.from({ length: 13 }, (_, i) => [i * 300, i === 12 ? [99, 0] : [1, 2]]));
  assert.equal(flowBefore(f, 3600), -12); assert.equal(flowBefore(f, 1200), null);
});
test('the result page carries the figures of result.json and says what was not tested', () => {
  const rd = (f) => fs.readFileSync(new URL('../research/edge/order-flow/' + f, import.meta.url), 'utf8'), R = JSON.parse(rd('result.json')), md = rd('RESULT.md');
  assert.equal(R.passed.length, 0); assert.deepEqual(R.untested, ['GQ', 'NQ']); assert.match(md, /Verdict: FAIL, 0 of 14/); assert.match(md, /Not tested: the quote-size flow of gold and the Nasdaq/);
  for (const x of Object.values(R.tests)) { assert.equal(x.pass, false); for (const n of [x.OOS.n, x.OOS.with?.n].filter(Boolean)) assert.ok(md.includes(String(n))); }
});
