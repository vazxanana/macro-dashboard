// A horizontal line's own colour and exact price in the drawing style bar (15 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src = fs.readFileSync('assets/ms-draw.js', 'utf8'), eng = fs.readFileSync('assets/backtest-engine.js', 'utf8');
test('the style bar has a free colour picker and a price box for one-price drawings', () => {
  assert.match(src, /type="color" data-cc/);
  assert.match(src, /input type="text" inputmode="decimal" data-px/);
  assert.match(src, /PRICEKEY = \(d\) => \(d\.type === 'h' \|\| d\.type === 'b' \? 'price' : d\.type === 'hr' \? 'p1' : null\)/);
  assert.match(src, /if \(HEX\.test\(d\.cc \|\| ''\)\) return d\.cc;/, 'colOf uses the free colour');
  assert.match(src, /delete d\.cc; if \(b\.dataset\.col === 'draw'\)/, 'a preset colour clears the free one');
});
test('a stored free colour survives drawNorm, a bad one does not', () => {
  const m = /function drawNorm\(list\)[\s\S]*?return out; \}/.exec(eng)[0];
  const f = new Function('DRAW_TYPES', 'DRAW_COLS', 'fin', 'textOf', m + '; return drawNorm;')(['h'], ['draw', 'up', 'dn', 'gold', 'ink'], (v) => typeof v === 'number' && Number.isFinite(v), (v) => v);
  assert.equal(f([{ type: 'h', price: 1.5, cc: '#AA00ff' }])[0].cc, '#aa00ff');
  assert.equal(f([{ type: 'h', price: 1.5, cc: 'red;x' }])[0].cc, undefined);
});
test('typed prices parse with commas and refuse nonsense', () => {
  const g = new Function('return ' + /const parsePrice = (\(v\) => \{[^\n]*\});/.exec(src)[1])();
  assert.equal(g('2,345.60'), 2345.6); assert.equal(g(' 1.0842 '), 1.0842); assert.equal(g('abc'), null); assert.equal(g('0'), null); assert.equal(g('-3'), null);
});
