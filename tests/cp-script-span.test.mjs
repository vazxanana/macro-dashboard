// A member's own script on a long chart (23 Dec 2026): it gets a stretch of the candles, the one the view is on.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const w = {}; vm.runInNewContext(rd('assets/cp-core.js'), { window: w, globalThis: w, console }); const C = w.CPC, P = (x) => JSON.parse(JSON.stringify(x)), N = C.SCRIPT_N;

test('the stretch: all of a short chart, the newest of a long one, around the view further back, unchanged while the view stays inside', () => {
  assert.deepEqual(P(C.scriptSpan(9000, 0, 200, null)), [0, 9000]); assert.deepEqual(P(C.scriptSpan(N, 0, 200, null)), [0, N]);
  const n = 100000; assert.deepEqual(P(C.scriptSpan(n, n - 200, n + 5, null)), [n - N, n]);
  for (const a of [0, 3, 1000, 40000, 82000, 99000]) for (const width of [50, 200, 5000, 60000]) { const b = Math.min(n, a + width), s = C.scriptSpan(n, a, b, null);
    assert.ok(s[0] >= 0 && s[1] <= n && s[1] - s[0] === N, `${a} ${width}: ${s}`); assert.ok(s[1] >= b, 'the view\'s newest candle is in'); if (width <= 5000) assert.ok(s[0] <= Math.max(0, a - 1000), 'with candles before it to warm up on'); assert.equal(C.scriptSpan(n, a, b, s), s, 'kept'); }
  const s = C.scriptSpan(n, 40000, 40200, null); assert.equal(C.scriptSpan(n, s[0] + 1600, s[0] + 1800, s), s); assert.notEqual(C.scriptSpan(n, s[0] + 100, s[0] + 300, s), s); assert.notEqual(C.scriptSpan(n, s[1] - 10, s[1] + 100, s), s);
});
test('the lines are put back on the whole chart, the drawings keep their stretch', () => {
  const D = [{ drawing: 'label', x: 1 }], outs = Object.assign([{ t: 'a', v: [1, 2, 3], cols: ['r', null, 'g'], col: '#fff' }, { t: 'b', v: [4, 5, 6], cols: null }], { drawings: D, strategy: { trades: [] } }), W = [{}, {}, {}], r = C.spread(outs, [2, 5], 6, W);
  assert.deepEqual(P(r.map((o) => o.v)), [[null, null, 1, 2, 3, null], [null, null, 4, 5, 6, null]]); assert.deepEqual(P(r[0].cols), [null, null, 'r', null, 'g', null]); assert.equal(r[1].cols, null);
  assert.equal(r.drawings, D); assert.equal(r.before, 2); assert.equal(r.bars, W); assert.equal(r.strategy, outs.strategy); assert.equal(r[0].col, '#fff'); assert.equal(C.spread(outs, [0, 6], 6, W), outs);
});
test('drawings stand at their candle on the chart', () => {
  const m = { exports: {} }; vm.runInNewContext(rd('assets/cp-pine-draw.js'), { module: m, console }); const xs = [], noop = () => {}, ctx = new Proxy({ measureText: () => ({ width: 10 }) }, { get: (o, k) => (k in o ? o[k] : noop), set: () => true });
  m.exports.paint(ctx, 500, 300, [{ drawing: 'line', xloc: 'xloc.bar_index', x1: 3, x2: 7, y1: 1, y2: 2, color: '#ff0000', width: 1 }], [{ time: 1 }], { logicalToCoordinate: (i) => { xs.push(i); return i; } }, { priceToCoordinate: (v) => v }, 'over', 40000);
  assert.ok(xs.includes(40003) && xs.includes(40007), String(xs));
});
test('the page: an own script no longer limits how far a computer scrolls back', () => { const s = rd('assets/charts-pro.js'), l = s.split('\n').find((x) => x.includes('const deepest = ')); assert.ok(!/mine/.test(l)); assert.match(l, /TOUCH\.matches \? 12000/); });
