// node --test tests/charts-pro-markup.test.mjs: the Desk's markups on X Charts (4 Dec 2026, owner: "the charts and chart pro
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
  assert.doesNotMatch(src.replace("const NEWS_URL = '/api/weekly-calendar';", ''), /XMLHttpRequest|localStorage|\/api\/|\/md\//, 'candles come through the host (its two reads: test below)');
  const ctx = { console, Math, Date, JSON, Number, String, Array, Object, Set, Map, WeakMap, isFinite, parseFloat, Infinity, NaN, setTimeout, clearTimeout };
  ctx.window = ctx; ctx.CPC = C; ctx.document = { documentElement: { dataset: {} } };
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

test('step 1b: ICT replaces the Meridian layers, key levels and council trades as lines, sessions as markers', async () => {
  const src = rd('assets/cp-markup.js');
  assert.deepEqual([...src.matchAll(/fetch\('([^'?]+)/g)].map((m) => m[1]).concat([...src.matchAll(/fetch\(([A-Z_]+)/g)].map((m) => m[1])).sort(), ['/cdata/trades.json', 'NEWS_URL'], 'only the council trades and the public calendar');
  assert.match(src, /NEWS_URL = '\/api\/weekly-calendar'/);
  for (const k of ['ict', 'sess', 'news', 'kl', 'piv', 'ct']) assert.ok(C.MK_KEYS.includes(k), k);
  const ctx = { console, Math, Date, JSON, Number, String, Array, Object, Set, Map, WeakMap, Intl, isFinite, parseFloat, Infinity, NaN, setTimeout, clearTimeout };
  ctx.window = ctx; ctx.CPC = C; ctx.document = { documentElement: { dataset: {} } };
  const now = Math.floor(Date.now() / 1000);
  ctx.fetch = async (u) => ({ ok: true, json: async () => (String(u).startsWith('/cdata/') ? [{ id: 'a', market: 'xau', side: 'buy', status: 'open', entry: 2000, stop: 1990, t1: 2030, name: 'T', opened: now - 3600, filled: now - 3600 }] : []) });
  vm.createContext(ctx); vm.runInContext(engineSrc(), ctx); vm.runInContext(src, ctx);
  const M = ctx.CPM;
  const gen = (sec, n) => { const B = []; let p = 2000; const t0 = Math.floor(now / sec) * sec - (n - 1) * sec; for (let i = 0; i < n; i++) { const d = Math.sin(i / 9) * 6 + (i % 37 < 20 ? 1.2 : -1.0), o = p; p += d; B.push({ time: t0 + i * sec, open: o, high: Math.max(o, p) + 1.5, low: Math.min(o, p) - 1.5, close: p, volume: 10 }); } return B; };
  const sets = {}; for (const t of M.TFS) sets[t.id] = gen(t.sec, 800);
  M.init({ bars: async (k, tf) => sets[tf], light: () => false, bg: () => '#131722', ink: () => '#d1d4dc', redraw() {} });
  await M.want('xau', { ct: true, news: false }); await new Promise((r) => setTimeout(r, 20));
  const mer = M._items({ k: 'xau', tf: '15m', sec: 900, dec: 2, bars: sets['15m'], show: { piv: true } });
  const titles = mer.lines.map((l) => l.title);
  for (const t of ['PWH', 'PWL', 'P', 'R1', 'S1', 'SL', 'TP']) assert.ok(titles.includes(t), 'line ' + t);
  assert.ok(!titles.some((t) => /^(PDH|PDL|DO)$/.test(t)), "the day's own levels stay Pro's own lines");
  assert.ok(mer.marks.some((m) => m.shape === 'arrowUp'), 'the council entry as a marker on M15');
  assert.ok(mer.items.vlines.some((v) => /London open|New York open/.test(v.text || '')), 'session opens on M15');
  const ict = M._items({ k: 'xau', tf: '15m', sec: 900, dec: 2, bars: sets['15m'], show: { ict: true } });
  assert.equal(ict.cycle.length, 0); assert.equal(ict.marks.length, 0, 'ICT: no council markers');
  assert.ok(!ict.lines.some((l) => /SL|TP|PWH|^P$/.test(l.title)), 'ICT: no council or Meridian lines');
  assert.ok(ict.lines.some((l) => /EQ \(50% yesterday\)/.test(l.title)), 'ICT EQ line');
  assert.ok(!ict.items.labels.some((l) => /BO|CF|VR/.test(l.text || '')), 'ICT: no Meridian labels');
  const rp = M._items({ k: 'xau', tf: '15m', sec: 900, dec: 2, bars: sets['15m'], show: {}, replay: true });
  assert.ok(!rp.lines.some((l) => l.title === 'SL') && !rp.marks.length, 'replay: council trades hidden');
});
