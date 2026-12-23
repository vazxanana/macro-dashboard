// node --test tests/cp-lens.test.mjs: the trap spotter, the chart twin and two futures of Charts Pro (23 Dec 2026)
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), L = req('../assets/cp-lens.js'), CPP = req('../assets/cp-plus.js');
const b = (i, o, h, l, c, sec = 3600) => ({ time: 1.7e9 - (1.7e9 % 86400) + i * sec, open: o, high: h, low: l, close: c }), flat = (n, p = 100.4) => Array.from({ length: n }, (_, i) => b(i, p, p + .2, p - .2, p));
let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, walk = (n, p = 100) => Array.from({ length: n }, (_, i) => { const o = p, c = p * (1 + (rnd() - .5) * .01), h = Math.max(o, c) * (1 + rnd() * .003), l = Math.min(o, c) * (1 - rnd() * .003); p = c; return b(i, o, h, l, c); });

test('round numbers by the size of the price', () => { for (const [p, s] of [[3500, 50], [1.17, .01], [25000, 500], [151, 1], [100, 1]]) assert.ok(Math.abs(L.stepOf(p) / s - 1) < 1e-9, p + ' ' + L.stepOf(p)); });
test('ran through: back within three candles, kept going, or not decided yet', () => {
  const B = [b(0, 9, 11, 9, 10.5), b(1, 10.5, 11, 10.2, 10.6), b(2, 10.6, 11, 9, 9.5), b(3, 9.5, 10, 9, 9.2)]; assert.equal(L.ran(B, 0, 10, 1), 2); assert.equal(L.ran(B, 0, 9.1, 1), -1); assert.equal(L.ran(B.slice(0, 2), 0, 10, 1), null); assert.equal(L.ran(B, 0, 11, -1), -1); assert.equal(L.ran([b(0, 9, 11, 9, 9.5)], 0, 10, 1), 0);
});
test('equal highs rest until price runs through them once, and a round number is met fresh', () => {
  const B = flat(60); for (const i of [30, 40]) B[i] = b(i, 100.4, 100.8, 100.2, 100.5); let T = L.traps(B, { sec: 3600 }); const eq = T.rest.filter((x) => x.k === 'eq' && x.d > 0); assert.equal(eq.length, 1); assert.equal(eq[0].p, 100.8); assert.equal(T.ev.filter((e) => e.k === 'eq').length, 0);
  const C = [...B, b(60, 100.5, 101.3, 100.4, 100.6), ...flat(5).map((x, i) => ({ ...x, time: B[59].time + (i + 2) * 3600 }))]; T = L.traps(C, { sec: 3600 }); const e = T.ev.filter((x) => x.k === 'eq' && x.d > 0); assert.equal(e.length, 1); assert.equal(e[0].i, 60); assert.equal(e[0].back, 0); assert.ok(T.ev.some((x) => x.k === 'round' && x.p === 101 && x.back === 0)); assert.ok(!T.rest.some((x) => x.k === 'eq' && x.d > 0));
});
test('no level uses a later candle: cutting the candles never changes what was already decided', () => {
  const B = walk(900), full = L.traps(B, { sec: 3600 }); assert.ok(full.ev.length > 40); assert.ok(['eq', 'day', 'round'].every((k) => full.kinds[k].n > 0));
  for (const n of [200, 431, 700]) { const cut = L.traps(B.slice(0, n), { sec: 3600 }), key = (e) => [e.k, e.p, e.d, e.i, e.back].join(); assert.deepEqual(cut.ev.filter((e) => e.i < n - 3).map(key), full.ev.filter((e) => e.i < n - 3).map(key)); }
  assert.ok(!L.traps(B, { sec: 86400 }).ev.some((e) => e.k === 'day')); for (const r of full.rest) assert.ok(r.d > 0 ? r.p >= B[899].high : r.p <= B[899].low, r.k + ' is not yet reached');
});
test('Monday looks back at Friday: the weekend\'s few candles are no day of their own', () => {
  const fri = Date.UTC(2026, 11, 18) / 1000, mk = (t, h) => ({ time: t, open: 100, high: h, low: 99.5, close: 100 }), B = [...Array.from({ length: 24 }, (_, i) => mk(fri - 86400 + i * 3600, 102)), ...Array.from({ length: 22 }, (_, i) => mk(fri + i * 3600, i === 5 ? 101.5 : 100.5)), ...[22, 23].map((h) => mk(fri + 2 * 86400 + h * 3600, 100.8)), ...[0, 1, 2].map((h) => mk(fri + 3 * 86400 + h * 3600, 100.6))];
  assert.equal(L.traps(B, { sec: 3600 }).rest.find((x) => x.k === 'day' && x.d > 0).p, 101.5);
});
test('a level price is already beyond when the day begins is not counted', () => {
  const day = Date.UTC(2026, 11, 15) / 1000, B = Array.from({ length: 60 }, (_, i) => { const p = i < 20 ? 100 : 110; return { time: day + i * 3600, open: p, high: p + .3, low: p - .3, close: p }; }); for (let i = 24; i < 48; i++) for (const k of ['open', 'high', 'low', 'close']) B[i][k] += 5;
  assert.ok(L.traps(B, { sec: 3600 }).ev.filter((e) => e.k === 'day').every((e) => Math.abs(e.p - B[e.i - 1].close) < 6 && (B[e.i - 1].close - e.p) * e.d <= 0));
});
test('the words about a trap follow the count against any new extreme', () => {
  const x = (n, s) => ({ n, share: s }), any = x(400, .5); assert.equal(L.trapWord(x(12, .9), any)[0], 'few'); assert.equal(L.trapWord(x(100, .55), any)[0], 'flat'); assert.equal(L.trapWord(x(100, .75), any)[0], 'good'); assert.equal(L.trapWord(x(100, .25), any)[0], 'bad');
});
test('twin: a drawn line is read by its width, and finds the real move, never itself', () => {
  assert.equal(L.shapeOf([[0, 5], [10, 5]], 20), null); assert.equal(L.shapeOf([[4, 5]], 20), null); const s = L.shapeOf([[0, 10], [50, 0], [40, 9], [100, 10]], 21); assert.equal(s.length, 21); assert.equal(s[10], 1); assert.equal(s[0], 0); assert.equal(s[20], 0);
  const B = walk(1500), at = 700; for (let j = 0; j < 40; j++) { const c = 100 + 8 * Math.abs(j - 20) / 20; B[at + j] = b(at + j, c, c + .1, c - .1, c); } const v = L.shapeOf(L.SHAPES.find((x) => x[0] === 'v')[2].map((y, i) => [i, 1 - y]), 40), r = L.twin(CPP.similar, B, v, 20, { floor: .88 });
  assert.ok(!r.error); assert.ok(Math.abs(r.hits[0].i - at) <= 1); assert.ok(r.hits[0].r > .99); assert.ok(r.hits.every((q) => q.end + 20 < B.length));
});
test('no close twin: the nearest moves are given, marked as loose; a close one is never marked', () => {
  const B = walk(1500), v = L.shapeOf(L.SHAPES[0][2].map((y, i) => [i, 1 - y]), 40), none = L.nearest(CPP.similar, B, v, 20, 0.9999); assert.equal(none.loose, true); assert.ok(none.n >= 1 && none.n <= 6); assert.ok(none.hits.every((q) => q.r < 0.9999 && q.end + 20 < B.length)); assert.ok(none.hits.every((q, i, a) => !i || a[i - 1].r >= q.r));
  const some = L.nearest(CPP.similar, B, v, 20, 0.3); assert.ok(some.n && !some.loose);
});
test('futures: the stop is read first, the shares add up, and the maths of breaking even', () => {
  const B = [b(0, 100, 101, 99, 100), b(1, 100, 103, 97, 100), b(2, 100, 103, 99, 102)]; assert.equal(L.first(B, 0, 98, 102, 1), -1); assert.equal(L.first(B, 1, 98, 102, 1), 1); assert.equal(L.first(B, 1, 104, 98.5, 1), 0); assert.equal(L.first(B, 1, 102.5, 98, 1), -1, 'a sell stops above');
  const W = walk(3000), R = CPP.similar(W, 2960, 2999, 20, { max: 100, floor: .85 }), f = L.futures(W, R, -1.5, 3, 20); assert.ok(Math.abs(f.need - 1 / 3) < 1e-9); for (const x of [f.near, f.any]) if (x.n) assert.ok(Math.abs(x.target + x.stop + x.neither - 1) < 1e-9); assert.ok(f.any.n > 2900); assert.equal(f.near.n, R.n);
  if (f.band) { assert.equal(f.band.length, 21); assert.deepEqual(f.band[0], [0, 0, 0, 0, 0]); for (const q of f.band) assert.deepEqual(q, [...q].sort((a, c) => a - c)); } assert.ok(L.futures(W, R, 1, 2, 20).error);
  const w = (n, z) => L.futureWord({ near: { n }, z })[0]; assert.deepEqual([w(5, 3), w(50, 1), w(50, 3), w(50, -3)], ['warn', 'neutral', 'good', 'bad']);
});
test('display only: no order, nothing sent, never called an edge', () => {
  const s = fs.readFileSync(new URL('../assets/cp-lens.js', import.meta.url), 'utf8'), code = s.slice(s.indexOf('(function')); assert.doesNotMatch(code, /fetch\(|XMLHttp|sendBeacon|localStorage|MSPaper|\bedge\b/); assert.ok(fs.readFileSync(new URL('../charts-pro.html', import.meta.url), 'utf8').includes('/assets/cp-lens.js'));
});
