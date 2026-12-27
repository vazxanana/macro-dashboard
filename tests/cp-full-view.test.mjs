// node --test tests/cp-full-view.test.mjs: which screens get Charts Pro in the full view (24 Dec 2026), from the script in the page's head.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../charts-pro.html', import.meta.url), 'utf8'), code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.includes('pview'));
const FIT = html.match(/<meta name="viewport" content="([^"]+)"/)[1];
function open({ w = 412, h = 900, coarse = true, kept = null, type = 'portrait-primary', blocked = false }) {
  const m = { content: FIT }, R = { dataset: {} }, o = { type, addEventListener: (k, f) => { o.turn = f; } };
  new Function('matchMedia', 'screen', 'localStorage', 'document', 'window', code)((q) => ({ matches: /coarse/.test(q) ? coarse : h > w }), { width: w, height: h, orientation: o }, { getItem: () => { if (blocked) throw Error('no'); return kept; } }, { documentElement: R, querySelector: () => m }, {});
  return { m, R, o };
}
test('a phone held upright gets the phone view, also when the browser keeps no settings', () => { for (const x of [{}, { w: 360, h: 640 }, { blocked: true }]) { const r = open(x); assert.equal(r.m.content,FIT); assert.equal(r.R.dataset.pview,'phone'); } });
test('the phone view, once chosen, stays', () => { const r = open({ kept: '1' }); assert.equal(r.m.content, FIT); assert.equal(r.R.dataset.pview, 'phone'); });
test('a tablet and a mouse are left alone', () => { for (const x of [{ w: 820, h: 1180 }, { coarse: false }]) { const r = open(x); assert.equal(r.m.content, FIT); assert.equal(r.R.dataset.pview, undefined); } });
test('turned on its side the page fits by itself, and upright it is full again', () => { const r = open({kept: '0'}); r.o.type = 'landscape-primary'; r.o.turn(); assert.equal(r.m.content, FIT); r.o.type = 'portrait-secondary'; r.o.turn(); assert.match(r.m.content, /^width=760,/); });
test('the choice is made before any stylesheet, so nothing is laid out twice', () => { assert.ok(html.indexOf('dataset.pview') < html.indexOf('rel="stylesheet"')); });
test('upright, the page says how small it is drawn, so buttons and text are sized up; on its side it does not', () => {
  const r = open({kept: '0'}); assert.equal(r.R.dataset.pup, '1'); r.o.type = 'landscape-primary'; r.o.turn(); assert.equal(r.R.dataset.pup, undefined); r.o.type = 'portrait-primary'; r.o.turn(); assert.equal(r.R.dataset.pup, '1');
  for (const x of [{ kept: '1' }, { w: 820, h: 1180 }, { coarse: false }]) assert.equal(open(x).R.dataset.pup, undefined);
  assert.match(code, /setProperty\('--pz', z\.toFixed\(3\)\)/);
});
