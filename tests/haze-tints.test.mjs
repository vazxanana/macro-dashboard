// Haze look: the colour tokens in assets/soft.css are the output of scripts/haze-tints.mjs, and every colour keeps its text readable.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CSS_FILE, TINTS, block, palette, splice } from '../scripts/haze-tints.mjs';

const css = readFileSync(CSS_FILE, 'utf8');
const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

test('soft.css carries the generated block unchanged', () => {
  assert.ok(css.includes(block()), 'run: node scripts/haze-tints.mjs --write');
  assert.equal(splice(css), css);
});

test('every colour: inks and the accent pass AA on the page background, light and dark', () => {
  for (const name of Object.keys(TINTS)) {
    const p = palette(name);
    for (const m of ['L', 'D']) for (const k of ['ink', 'ink-2', 'ink-3', 'accent']) {
      const r = ratio(p[`${m}-${k}`], p[`${m}-bg`]);
      assert.ok(r >= 4.5, `${name} ${m}-${k} on ${m}-bg is ${r.toFixed(2)}:1`);
    }
  }
});

test('the colours the page tag accepts are the colours the stylesheet has', () => {
  const pwa = readFileSync(new URL('../scripts/pwa.mjs', import.meta.url), 'utf8');
  const m = /\^\(([a-z|]+)\)\$/.exec(pwa);
  assert.deepEqual(m[1].split('|').sort(), Object.keys(TINTS).filter((k) => k !== 'sage').sort());
});
