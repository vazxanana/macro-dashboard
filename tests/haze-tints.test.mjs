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

test('404 and offline follow the member\'s colour from their own generated block, with no stylesheet (6 Dec 2026)', async () => {
  const { PAGES, pageBlock, splicePage } = await import('../scripts/haze-tints.mjs');
  const root = new URL('../', import.meta.url);
  for (const f of PAGES) {
    const html = readFileSync(new URL(f, root), 'utf8');
    assert.ok(html.includes(pageBlock()), f + ': run node scripts/haze-tints.mjs --write');
    assert.equal(splicePage(html), html, f);
    for (const name of Object.keys(TINTS)) assert.ok(html.includes(`:root[data-tint="${name}"][data-theme="dark"]`), f + ' ' + name);
    // the colour is read the way the other pages read it, inside try / catch, blue when none is saved
    assert.match(html, /R\.dataset\.tint = 'blue'; try \{ var c = localStorage\.getItem\('mxTint'\); if \(\/\^\(sage\|gold\|blue\|lilac\|rose\|red\|black\|pure\|teal\|copper\|olive\|plum\|indigo\|slate\)\$\/\.test\(c\)\) R\.dataset\.tint = c; \} catch \(e\) \{\}/, f);
    assert.doesNotMatch(html, /<link\b[^>]*rel=["']stylesheet/i, f + ': self-contained, it must draw offline');
  }
  // the blue rule is the hand-written default the page shows without script
  const blue = palette('blue');
  assert.ok(readFileSync(new URL('offline.html', root), 'utf8').includes(`--bg: ${blue['L-bg']};`));
});

test('Black (13 Dec 2026): a colour of the Profile with no hue, black in the dark theme, the same readable palette', async () => {
  assert.ok('black' in TINTS);
  const p = palette('black'), grey = (h) => { const r = parseInt(h.slice(1, 3), 16), g = parseInt(h.slice(3, 5), 16), b = parseInt(h.slice(5, 7), 16); return r === g && g === b; };
  for (const k of ['L-bg', 'L-ink', 'L-accent', 'D-bg', 'D-ink', 'D-accent', 'M-bg']) assert.ok(grey(p[k]), k + ' is a grey: ' + p[k]);
  assert.equal(p['D-bg'], '#0a0a0a'); assert.equal(p['M-bg'], '#000000');
  const html = readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');
  assert.match(html, /<button type="button" role="radio" aria-checked="false" data-tint="black" title="Black"/, 'the Profile offers it');
  assert.ok(css.includes(':root:root:root[data-tint="black"]'), 'soft.css carries it');
});

test('Red (13 Dec 2026): a colour of the Profile, a deep red accent on a soft red page, the readable palette', () => {
  assert.ok('red' in TINTS);
  const p = palette('red'), hue = (h) => { const r = parseInt(h.slice(1, 3), 16), g = parseInt(h.slice(3, 5), 16), b = parseInt(h.slice(5, 7), 16); return r > g && r > b; };
  for (const k of ['L-bg', 'L-accent', 'L-primary', 'D-bg', 'D-accent']) assert.ok(hue(p[k]), k + ' leans red: ' + p[k]);
  const html = readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');
  assert.match(html, /data-tint="red" title="Red"/); assert.ok(css.includes(':root:root:root[data-tint="red"]'));
  assert.ok(html.indexOf('data-tint="red"') < html.indexOf('data-tint="black"'), 'red before black in the row');
});

test('Pure black (22 Dec 2026): the dark page is #000000 with nothing painted over it, and picking it turns the dark theme on', () => {
  const p = palette('pure'); assert.equal(p['D-bg'], '#000000'); assert.equal(p['M-bg'], '#000000'); assert.equal(p['D-wash'], 'none');
  const html = readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');
  assert.match(html, /data-tint="pure" title="Pure black/); assert.match(html, /msSetTheme\(t === 'pure'/);
  assert.match(readFileSync(new URL('../assets/charts-pro.css', import.meta.url), 'utf8'), /\[data-tint="pure"\] \{ --au-bg: #000000/);
});
