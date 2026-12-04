// node --test tests/charts-pro-markup.test.mjs: the Desk's markups on Charts Pro (4 Dec 2026, owner: "the charts and chart pro
// should be one", step 1a). The structure engine is ONE source (market-structure.html, between the @ms-engine marks) copied into
// /pro at build; assets/cp-markup.js draws the Meridian, Mosha and market-cycle layers from it on each cell's own candles.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const C = require('../assets/cp-core.js');
const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

const engineSrc = () => { const ms = rd('market-structure.html'), a = ms.indexOf('// @ms-engine:start'), b = ms.indexOf('// @ms-engine:end'); assert.ok(a > 0 && b > a, 'engine marks'); return ms.slice(a, b); };

test('the engine is copied into the built /pro page unchanged, once', () => {
  const src = engineSrc(), out = rd('out/charts-pro.html');
  assert.equal(out.split('id="ms-engine"').length, 2, 'one engine script');
  assert.ok(out.includes(src.trim()), 'the built copy matches the Desk source');
  for (const f of ['msAnalyze', 'msCycle', 'msMosha', 'msEntryZones', 'msNextSetup']) assert.match(src, new RegExp('function ' + f + '\\('), f);
  assert.doesNotMatch(src, /document\.|localStorage|fetch\(/, 'the engine is pure');
  assert.deepEqual(src.match(/window\.\w+/g) || [], ['window.MS_DEC'], 'one guarded page setting read');
  assert.ok(rd('charts-pro.html').includes('<!-- @charts-pro:engine -->'));
});

test('markup switches: stored state is cleaned, off by default', () => {
  assert.deepEqual(C.cleanMk(undefined), { on: false, show: {} });
  const m = C.cleanMk({ on: true, show: { bo: false, cycle: true, junk: true, mosha: 'yes' } });
  assert.equal(m.on, true); assert.equal(m.show.bo, false); assert.equal(m.show.cycle, true);
  assert.ok(!('junk' in m.show), 'unknown keys dropped'); assert.ok(!('mosha' in m.show), 'non-boolean dropped');
  assert.deepEqual(C.normState({ mk: { on: true } }).mk, { on: true, show: {} });
});

test('the markup module draws from candles alone: items for each timeframe, a cycle reading, no network of its own', () => {
  const src = rd('assets/cp-markup.js');
  assert.doesNotMatch(src, /fetch\(|XMLHttpRequest|localStorage|\/api\//, 'candles come through the host');
  const ctx = { console, Math, Date, JSON, Number, String, Array, Object, Set, Map, WeakMap, isFinite, parseFloat, Infinity, NaN, setTimeout, clearTimeout };
  ctx.window = ctx; ctx.document = { documentElement: { dataset: {} } };
  vm.createContext(ctx); vm.runInContext(engineSrc(), ctx); vm.runInContext(src, ctx);
  const M = ctx.CPM; assert.ok(M && typeof M.init === 'function', 'CPM exported');
  const now = Math.floor(Date.now() / 1000);
  const gen = (sec, n) => { const B = []; let p = 2000; const t0 = Math.floor(now / sec) * sec - (n - 1) * sec; for (let i = 0; i < n; i++) { const d = Math.sin(i / 9) * 6 + (i % 37 < 20 ? 1.2 : -1.0), o = p; p += d; B.push({ time: t0 + i * sec, open: o, high: Math.max(o, p) + 1.5, low: Math.min(o, p) - 1.5, close: p, volume: 10 }); } return B; };
  const sets = {}; for (const t of M.TFS) sets[t.id] = gen(t.sec, 800);
  M.init({ bars: async (k, tf) => sets[tf], light: () => false, bg: () => '#131722', ink: () => '#d1d4dc', redraw() {} });
  return (async () => {
    await M.want('xau');
    let drawn = 0;
    for (const t of M.TFS) {
      const r = M._items({ k: 'xau', tf: t.id, sec: t.sec, dec: 2, bars: sets[t.id], show: {} });
      assert.ok(r && r.items, 'a reading on ' + t.id);
      if (Object.values(r.items).some((v) => v.length)) drawn++;
    }
    assert.ok(drawn >= 4, 'markup drawn on most timeframes: ' + drawn);
    const r = M._items({ k: 'xau', tf: '1h', sec: 3600, dec: 2, bars: sets['1h'], show: {} });
    assert.ok(Array.isArray(r.cycle) && r.cycle.length, 'the market cycle reads the six timeframes');
    assert.equal(M._items({ k: 'xau', tf: '1h', sec: 3600, dec: 2, bars: [], show: {} }), null, 'no candles, no markup');
  })();
});
