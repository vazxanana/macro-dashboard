import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync('market-structure.html', 'utf8');
const js = html.match(/<script id="ms-cw-js">([\s\S]*?)<\/script>/)[1];
function load() { const w = { msCharts: { list: [] } }, doc = { documentElement: { dataset: {} }, addEventListener() {}, getElementById: () => null, hidden: false };
  vm.runInNewContext(js, { window: w, document: doc, setTimeout() {}, setInterval() {}, Intl, Date, Map, String, Math, getComputedStyle: () => ({}), location: {} }); return w.MS_CW; }
const T = (s) => Date.parse(s);
test('market session on the New York clock: forex, metals, crypto', () => {
  const C = load();
  assert.equal(C.session('Crypto', T('2026-11-28T12:00:00Z')).state, 'always');
  assert.equal(C.session('Forex', T('2026-11-28T12:00:00Z')).state, 'shut');           // Saturday
  assert.equal(C.session('Forex', T('2026-11-29T22:30:00Z')).state, 'open');           // Sun 17:30 New York
  assert.equal(C.session('Metals', T('2026-11-29T22:30:00Z')).state, 'shut');          // metals open at 18:00 New York
  assert.equal(C.session('Metals', T('2026-11-30T23:30:00Z')).state, 'open');
  assert.equal(C.session('Metals', T('2026-11-30T22:30:00Z')).state, 'break');         // Mon 17:30 New York
  assert.equal(C.session('Forex', T('2026-11-27T22:30:00Z')).state, 'shut');           // Fri after 17:00 New York
  assert.equal(C.untilChange('Metals', T('2026-11-29T05:18:00Z')), 17 * 60 + 42);      // opens Sun 23:00 UTC
  assert.match(C.sessionText('Metals', T('2026-11-29T05:18:00Z')).text, /^Market closed · opens Sun 23:00 UTC \(in 17 h 42 min\)$/);
  assert.match(C.sessionText('Forex', T('2026-11-30T12:00:00Z')).text, /^Market open · closes in /);
});
test('the waiting card and the session: display only, styled, not for guests', () => {
  assert.ok(js.includes("dataset.role === 'public') return"));
  for (const bad of ['fetch(', 'localStorage', 'sessionStorage', '.stop =']) assert.ok(!js.includes(bad), bad);
  const css = html.match(/<style id="ms-cw-css">([\s\S]*?)<\/style>/)[1];
  assert.ok(css.includes('prefers-reduced-motion') && css.includes('pointer: coarse') && !/infinite/.test(css));
  assert.ok(html.indexOf('id="ms-cw-js"') > html.indexOf('id="ms-stb-js"'));
});
