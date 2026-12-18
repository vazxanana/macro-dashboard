import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const js = fs.readFileSync(new URL('../assets/ms-draw.js', import.meta.url), 'utf8');
const eng = fs.readFileSync(new URL('../assets/backtest-engine.js', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../assets/charts-pro.css', import.meta.url), 'utf8');

test('the style bar is compact: a line colour, a fill colour and a colour of your own, a width, icons (15 Dec 2026)', () => {
  assert.ok(js.includes('data-slot="${slot}"') && js.includes("sw('line', 'Line', lineC)") && js.includes("fillable ? sw('fill', 'Fill'"), 'two colour slots, the fill only where a drawing has one');
  const fills=js.match(/const FILLT = \{([^}]+)\}/)[1];
  for(const type of ['r','o','f','fe','c','pf','tri'])assert.match(fills,new RegExp('\\b'+type+': 1\\b'),type+' has a fill colour');
  assert.ok(js.includes('data-fc aria-label="Choose any fill colour"') && js.includes('data-cc aria-label="Choose any colour"'), 'a colour of your own for each');
  assert.ok(/fcol = HEX\.test\(d\.fc \|\| ''\) \? d\.fc : col/.test(js) && js.includes("x.fillStyle = fcol + '22'"), 'the fill is painted in its own colour');
  assert.ok(/o\.fc = d\.fc\.toLowerCase\(\)/.test(eng), 'the engine keeps the fill colour');
  assert.ok(css.includes('.ms-dsel:not(#cpk) .seg button[aria-pressed="true"]'), 'the width is a segmented control');
});
test('templates and drawing sets are kept in this browser and used later (15 Dec 2026)', () => {
  assert.ok(js.includes("const TPK = 'ms-tpl', SETK = 'ms-sets'"), 'their own keys, not a market\'s drawings');
  assert.ok(js.includes("data-tp=\"savestyle\"") && js.includes('data-tp="saveset"') && js.includes('data-tp="apply"') && js.includes('data-tp="addset"'), 'save and use both');
  assert.ok(js.includes("delete c.alert; delete c.fired; delete c.lock;"), 'a saved set carries no alert state or lock');
  assert.ok(js.includes('data-m="tpl">Templates and sets…'), 'the right-click menu opens them too');
});
