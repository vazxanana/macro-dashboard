// node --test tests/chronos-empty-keys.test.mjs: controls that used to do nothing at first use (23 Dec 2026)
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const h = fs.readFileSync('backtest.html', 'utf8'), nav = fs.readFileSync('assets/mx-nav.js', 'utf8');
test('the replay keys say what is missing when no candles are loaded', () => {
  assert.match(h, /const noBars = \(\) => \{ if \(S\.bars\.length\) return false; toast\(/);
  for (const id of ['step', 'play', 'skipday']) { const l = h.split('\n').find((x) => x.includes(`$('${id}').addEventListener('click'`)); assert.match(l.slice(l.indexOf(`$('${id}').addEventListener`)).slice(0, 140), /if \(noBars\(\)\) return;/, id); }
});
test('the first-run guide, which is not modal, does not block the Workspaces list', () => { assert.match(nav, /dialog\.open \|\| document\.querySelector\('dialog:modal'\)/); assert.match(h, /gd\.show\(\)/); });
