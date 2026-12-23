// 23 Dec 2026: a saved trade idea was scored although price never reached its entry, and nothing was read on the day it was saved
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const js = fs.readFileSync(new URL('../assets/markets.js', import.meta.url), 'utf8'), one = (n) => { const a = js.indexOf('  function ' + n + '('); return js.slice(a, js.indexOf('\n  }\n', a) + 5); };
const { ideaWalk: walk, ideaStatus: st, ideaParse: parse } = new Function('num', one('ideaWalk') + one('ideaStatus') + one('ideaParse') + 'return { ideaWalk, ideaStatus, ideaParse };')((x) => typeof x === 'number' && isFinite(x));
const T = 6000, c = (n, l, h, cl = (l + h) / 2) => ({ time: T + n * 60, open: cl, low: l, high: h, close: cl }), mk = (o = {}) => ({ sd: 'b', k: 'xau', e: 4300, st: 4280, t: 4390, u: 1, f: 0, ft: 0, s: null, c: T, ...o });
test('an entry price has not reached waits, whatever the price does', () => {
  const i = walk(mk(), [c(0, 4395, 4405), c(1, 4380, 4410)]); assert.equal(i.f, 0); const s = st(i, 4400); assert.equal(s.state, 'wait'); assert.equal(s.r, null); assert.equal(s.tR, 4.5);
});
test('the entry, then the stop or the target, in that order', () => {
  let i = walk(mk(), [c(0, 4350, 4395), c(1, 4299, 4350)]); assert.equal(i.f, 1); assert.equal(st(i, 4310).r, 0.5);
  walk(i, [c(1, 4299, 4395), c(2, 4300, 4391)]); assert.equal(i.s, 'target'); assert.equal(st(i, 4200).r, 4.5, 'it ended there');
  i = walk(mk(), [c(0, 4270, 4350), c(1, 4300, 4400)]); assert.equal(i.s, 'stop'); assert.equal(st(i, 4400).r, -1);
  i = walk(mk(), [c(0, 4295, 4395)]); assert.equal(i.s, null, 'the target in the candle of the entry is not counted');
  i = walk(mk({ sd: 's', e: 4420, st: 4440, t: 4380, f: 1 }), [c(-5, 4300, 4500), c(0, 4400, 4430), c(1, 4379, 4425)]); assert.equal(i.s, 'target', 'candles before it was saved are not read');
});
test('a gap over the entry reaches it, and an idea saved before this is read from the day it was saved', () => {
  assert.equal(walk(mk({ c: T + 60 }), [c(0, 4310, 4320, 4310), c(1, 4285, 4295)]).f, 1);
  const [i] = parse(JSON.stringify([{ id: 'a', k: 'xau', sd: 'b', e: 100, st: 90, at: 5000 }]), { xau: 1 }); assert.deepEqual([i.f, i.s, i.c], [0, null, 5]);
});
