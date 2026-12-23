// The indicator settings' Style and Visibility tabs (23 Dec 2026): what is kept, what is dropped, and the VWAP's bands
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
const w = {}; vm.runInNewContext(fs.readFileSync(new URL('../assets/cp-core.js', import.meta.url), 'utf8'), { window: w, console, Intl, Date, Math, JSON }); const C = w.CPC, J = (v) => JSON.parse(JSON.stringify(v));
test('each line keeps its own tick, width and style; a bad value is dropped', () => {
  const [a, b] = J(C.cleanInd([{ t: 'bb', on: [null, false, 'x'], lw: [null, 3, 9], lt: ['', 'dot', 'z'], dp: 2, pl: true, nov: true, noi: true, nlv: 1 }, { t: 'bb', on: ['no'], lw: 'x', dp: 9, pl: 'yes' }]));
  assert.deepEqual(a.on, [null, false, null]); assert.deepEqual(a.lw, [null, 3, null]); assert.deepEqual(a.lt, ['', 'dot', null]); assert.equal(a.dp, 2); assert.equal(a.pl, true); assert.equal(a.nov, true); assert.equal(a.noi, true); assert.equal(a.nlv, undefined);
  assert.deepEqual(Object.keys(b), ['t', 'p']); assert.deepEqual(J(C.cleanInd([a])), [a], 'cleaning twice changes nothing');
  assert.equal(C.lineOn(a, 1, {}), false); assert.equal(C.lineOn(a, 0, {}), true); assert.equal(C.lineOn(a, 0, { off: 1 }), false); assert.equal(C.lineOn({ on: [true] }, 0, { off: 1 }), true);
});
test('visibility by group of timeframes, and the older choice still reads the same', () => {
  assert.deepEqual([5, 60, 3600, 86400, 604800, 2592000].map(C.visOf), ['s', 'm', 'h', 'd', 'w', 'mo']);
  const [a, b, c] = J(C.cleanInd([{ t: 'ema', hv: ['mo', 'h', 'zz'], tfs: 'm' }, { t: 'ema', tfs: 'h' }, { t: 'ema', hv: [], tfs: 'd' }]));
  assert.deepEqual(a.hv, ['h', 'mo']); assert.equal(a.tfs, undefined); assert.equal(b.tfs, 'h'); assert.equal(c.tfs, undefined, 'ticking them all back shows it everywhere'); assert.equal(c.hv, undefined);
  for (const sec of [5, 60, 900, 3600, 14400, 86400, 604800, 2592000]) for (const [t, old] of [['m', sec >= 3600], ['h', sec < 3600 || sec >= 86400], ['d', sec < 86400]]) assert.equal(C.hiddenOn({ tfs: t }).includes(C.visOf(sec)), old, t + sec);
});
test('the VWAP bands are the weighted deviation of the day, off until ticked', () => {
  const B = Array.from({ length: 40 }, (_, i) => { const x = 100 + Math.sin(i) * 3; return { time: 86400 * 20000 + 82800 + i * 300, open: x, high: x + 1, low: x - 1, close: x + 0.2, volume: 5 + (i * 7) % 11 }; });
  const r = C.vwapBands(B, 2), at = (n) => { const d = Math.floor(B[n].time / 86400), L = B.slice(0, n + 1).filter((b) => Math.floor(b.time / 86400) === d), y = L.map((b) => (b.high + b.low + b.close) / 3), W = L.reduce((s, b) => s + b.volume, 0), m = L.reduce((s, b, i) => s + b.volume * y[i], 0) / W; return [m, Math.sqrt(L.reduce((s, b, i) => s + b.volume * (y[i] - m) ** 2, 0) / W)]; };
  for (const n of [0, 5, 11, 12, 13, 39]) { const [m, sd] = at(n); assert.ok(Math.abs(r.mid[n] - m) < 1e-9); assert.ok(Math.abs(r.up[n] - m - 2 * sd) < 1e-6, 'upper ' + n); assert.ok(Math.abs(m - r.dn[n] - 2 * sd) < 1e-6, 'lower ' + n); }
  const o = C.IND.vwap.out(B, { k: 1 }); assert.deepEqual(J(o.map((x) => !!C.lineOn({}, 0, x))), [true, false, false]);
});
test('own levels, own defaults and the week and month VWAP', () => {
  const L = (lvs, t = 'rsi') => J(C.cleanInd([{ t, lvs }]))[0].lvs; assert.deepEqual(L([20, 80]), [20, 80]); for (const bad of [[80, 20], [20], ['x', 5], [30, 70], [0, 1e9]]) assert.equal(L(bad), undefined, String(bad)); assert.equal(L([1, 2], 'ema'), undefined); assert.deepEqual(J(C.levelsOf({ t: 'rsi' })), [30, 70]);
  const d = J(C.normState({ indDef: { rsi: { t: 'macd', p: { n: 7 }, lvs: [20, 80], off: true, evil: 1 }, custom: { sid: 'abcd1' }, nope: {}, ema: 'x' } }).indDef); assert.deepEqual(d, { rsi: { t: 'rsi', p: { n: 7 }, lvs: [20, 80] } }); assert.deepEqual(J(C.normState({}).indDef), {});
  const at = (iso) => Date.parse(iso) / 1000, B = ['2026-12-17T10:00Z', '2026-12-18T10:00Z', '2026-12-20T23:00Z', '2026-12-21T10:00Z', '2027-01-01T10:00Z'].map((t, i) => ({ time: at(t), open: i, high: i, low: i, close: i, volume: 1 })), v = (a) => J(C.vwapBands(B, 1, a).mid);
  assert.deepEqual(v(0), [0, 1, 2, 3, 4]); assert.deepEqual(v(1), [0, 0.5, 2, 2.5, 4], 'the Sunday evening open starts the week'); assert.deepEqual(v(2), [0, 0.5, 1, 1.5, 4]);
});
