// 23 Dec 2026: in a replay the Markup read its higher timeframes from the live candles, so it showed origins, zones, the cycle and last week's
// levels from candles the replay hides. In a replay, taking every later candle away must change nothing.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm'; import { createRequire } from 'node:module';
const C = createRequire(import.meta.url)('../assets/cp-core.js'), rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const ms = rd('market-structure.html'), engine = ms.slice(ms.indexOf('// @ms-engine:start'), ms.indexOf('// @ms-engine:end'));
const NOW = Date.parse('2026-12-16T12:00:00Z') / 1000, HOUR = 3600;
const px = (t) => 4000 + 60 * Math.sin(t / 146880) + 25 * Math.sin(t / 18000) + 8 * Math.sin(t / 4680) + t / 86400 % 300;
const bar = (t, sec) => { const P = Array.from({ length: 9 }, (_, i) => px(t + sec * i / 8)); return { time: t, open: P[0], high: Math.max(...P) + 1, low: Math.min(...P) - 1, close: P[8], volume: 10 }; };
const series = (sec, end, n = 1500) => { const last = Math.floor((NOW - 1) / sec) * sec, B = []; for (let i = n - 1; i >= 0; i--) { const t = last - i * sec; if (t < end) B.push(bar(t, sec)); } return B; };
async function load(end) {
  class D extends Date { static now() { return NOW * 1000; } }
  const x = { console, Math, Date: D, JSON, Number, String, Array, Object, Set, Map, WeakMap, isFinite, parseFloat, Infinity, NaN, setTimeout, clearTimeout, Intl }; x.window = x; x.CPC = C; x.document = { documentElement: { dataset: {} } };
  vm.createContext(x); vm.runInContext(engine, x); vm.runInContext(rd('assets/cp-markup.js'), x);
  x.CPM.init({ bars: async (k, tf) => series(x.CPM.TFS.find((t) => t.id === tf).sec, end), light: () => false, bg: () => '#000', ink: () => '#fff', redraw() {} });
  await x.CPM.want('xau', {}); return x.CPM;
}
const plain = (v) => JSON.parse(JSON.stringify(v)), of = (r) => plain({ i: r.items, l: r.lines, c: r.cycle });
test('nothing after the replay candle is read, on every timeframe and layer', async () => {
  const full = await load(NOW);
  for (const back of [30, 200]) { const at = NOW - back * HOUR, cut = await load(at);
    for (const [tf, sec] of [['4h', 14400], ['1h', 3600], ['15m', 900]]) for (const show of [{ piv: true }, { ict: true }]) {
      const own = series(sec, at).slice(-400), o = { k: 'xau', tf, sec, dec: 2, bars: own, show, replay: true };
      assert.ok(own.at(-1).time + sec <= at + sec); const a = Math.min(at, own.at(-1).time + sec), c2 = a === at ? cut : await load(a);
      assert.deepEqual(of(full._items(o)), of(c2._items(o)), `${tf}, ${back} hours back, ${JSON.stringify(show)}`);
    } }
});
test('last week and the pivots are those of the replay day, and a live chart is unchanged', async () => {
  const M = await load(NOW), own = series(HOUR, NOW), old = own.slice(0, -200), o = { k: 'xau', tf: '1h', sec: HOUR, dec: 2, show: { piv: true } };
  const val = (r, t) => plain(r.lines).find((l) => l.title === t).price, live = M._items({ ...o, bars: own }), rep = M._items({ ...o, bars: old, replay: true }), days = series(86400, NOW), now = old.at(-1).time + HOUR;
  const w = C.prevWeek(days, now, false), d = C.prevDay(days, now, false);
  assert.equal(val(rep, 'PWH'), Math.max(...w.map((b) => b.high))); assert.equal(val(rep, 'P'), (d.high + d.low + d.close) / 3);
  assert.notEqual(val(rep, 'PWH'), val(live, 'PWH')); assert.equal(val(live, 'PWH'), Math.max(...C.prevWeek(days, NOW, false).map((b) => b.high)));
});
test('the assistant reads a chart in replay at its candle', async () => {
  const M = await load(NOW), bars = series(HOUR, NOW - 200 * HOUR), end = bars.at(-1).time + HOUR, r = await M.facts('xau', 'XAU/USD', 2, { bars, sec: HOUR });
  assert.ok(r.facts.tfs.length >= 3); for (const t of r.facts.tfs) assert.ok(t.closedThrough <= end, t.tf);
  assert.ok((await M.facts('xau', 'XAU/USD', 2)).facts.tfs.every((t) => t.closedThrough > end));
});
