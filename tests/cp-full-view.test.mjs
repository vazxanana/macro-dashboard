// node --test tests/cp-full-view.test.mjs: which screens get Charts Pro in the full view (24 Dec 2026), from the script in the page's head.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../charts-pro.html', import.meta.url), 'utf8'), code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.includes('dataset.pview'));
const FIT = html.match(/<meta name="viewport" content="([^"]+)"/)[1];
function open({ w = 412, h = 900, coarse = true, kept = null, type = 'portrait-primary', blocked = false, navigator = {} }) {
  const m = { content: FIT }, R = { dataset: {} }, o = { type, addEventListener: (k, f) => { o.turn = f; } };
  new Function('matchMedia', 'screen', 'localStorage', 'document', 'window', code)((q) => ({ matches: /coarse/.test(q) ? coarse : h > w }), { width: w, height: h, orientation: o }, { getItem: () => { if (blocked) throw Error('no'); return kept; } }, { documentElement: R, querySelector: () => m }, {navigator});
  return { m, R, o };
}
test('a phone held upright gets the phone view, also when the browser keeps no settings', () => { for (const x of [{}, { w: 360, h: 640 }, { blocked: true }]) { const r = open(x); assert.equal(r.m.content,FIT); assert.equal(r.R.dataset.pview,'phone'); } });
test('the phone view, once chosen, stays', () => { const r = open({ kept: '1' }); assert.equal(r.m.content, FIT); assert.equal(r.R.dataset.pview, 'phone'); });
test('a tablet and a mouse are left alone', () => { for (const x of [{ w: 820, h: 1180 }, { coarse: false }]) { const r = open(x); assert.equal(r.m.content, FIT); assert.equal(r.R.dataset.pview, undefined); } });
test('old desktop preferences cannot override portrait or landscape phone mode', () => {
  for(const options of [{kept:'0'},{kept:'0',w:932,h:430},{coarse:false,navigator:{maxTouchPoints:5}},{w:980,h:1800,navigator:{userAgent:'iPhone'}}]){
    const {R,m}=open(options);
    assert.equal(R.dataset.pview,'phone');assert.equal(R.dataset.pup,undefined);assert.equal(m.content,FIT);
  }
  assert.ok(html.indexOf('dataset.pview') < html.indexOf('rel="stylesheet"'));
});
