// node --test tests/aureum-mark.test.mjs — the Aureum Desk mark (docs/design/aureum-theme.md, section 2): one drawing in
// assets/aureum-mark.svg, the same letter in assets/aureum-mark.css, icons and the link-preview card drawn from it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const png = (f) => { const b = fs.readFileSync(path.join(ROOT, f)); assert.equal(b.toString('latin1', 1, 4), 'PNG', f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test('the SVG mark: navy glass tile, white A with a rising crossbar, gold star, paths only (no font)', () => {
  const s = read('assets/aureum-mark.svg');
  assert.match(s, /viewBox="0 0 512 512"/);
  const stops = (id) => [...s.slice(s.indexOf('id="' + id + '"')).split('</linearGradient>')[0].matchAll(/stop offset="([^"]+)" stop-color="(#[0-9A-Fa-f]{6})"/g)].map((m) => [Number(m[1]), m[2].toUpperCase()]);
  assert.deepEqual(stops('aureum-tile-g'), [[0, '#2A3658'], [0.55, '#151C31'], [1, '#0A0E1A']]);
  assert.deepEqual(stops('aureum-gold'), [[0, '#FFEDB8'], [0.5, '#F2C86A'], [1, '#C9922F']]);
  assert.match(s, /id="aureum-tile" width="512" height="512" rx="132" fill="url\(#aureum-tile-g\)"/);
  assert.match(s, /id="aureum-a" fill="url\(#aureum-ink\)" d="M/);
  assert.match(s, /id="aureum-star" fill="url\(#aureum-gold\)" d="M/);
  assert.doesNotMatch(s, /<text\b|font-family|<image\b|href=/, 'self-contained, no font');
});

test('every page shows the SVG as the mark: the CSS mark and the Haze override draw the file inline, not a letter', () => {
  // inline (a data URI) because a url() to a file in a stylesheet is never versioned (tests/delivery.test.mjs)
  const css = read('assets/aureum-mark.css'), soft = read('assets/soft.css');
  const pick = (re) => s => decodeURIComponent((re.exec(s) || [])[1] || '');
  const svgD = (t) => (/id="aureum-star"[^>]*d="([^"]+)"/.exec(t.replace(/'/g, '"')) || [])[1];
  const file = svgD(read('assets/aureum-mark.svg'));
  const a = pick(/\.ms-coin \{[^}]*background: url\("data:image\/svg\+xml,([^"]+)"\)/)(css);
  const b = pick(/:is\(\.ms-coin, \.coin\) \{\s*background: url\("data:image\/svg\+xml,([^"]+)"\) center \/ 100% 100% no-repeat !important;/)(soft);
  assert.ok(file && svgD(a) === file && svgD(b) === file, 'both stylesheets carry the current assets/aureum-mark.svg');
  assert.match(soft, /:is\(\.ms-coin, \.coin\)::before, html:root:root body :is\(\.ms-coin, \.coin\)::after \{ content: none !important;/);
});

test('icons and the card exist at their sizes; the app colour is the graphite --au-bg', () => {
  for (const [f, w, h] of [['icons/icon-192.png', 192, 192], ['icons/icon-512.png', 512, 512], ['icons/maskable-192.png', 192, 192],
    ['icons/maskable-512.png', 512, 512], ['icons/apple-touch-icon.png', 180, 180], ['icons/favicon-32.png', 32, 32],
    ['icons/badge-96.png', 96, 96], ['icon-192.png', 192, 192], ['icon-512.png', 512, 512], ['icons/og-card.png', 1200, 630], ['icons/email-logo.png', 585, 96]]) {
    assert.deepEqual(png(f), [w, h], f);
  }
  const m = JSON.parse(read('app.webmanifest'));
  assert.equal(m.theme_color, '#121315'); assert.equal(m.background_color, '#121315');
  assert.match(read('scripts/pwa.mjs'), /<meta name="theme-color" content="#121315">/);
  assert.match(read('docs/design/aureum-theme.md'), /`--au-bg` \| `#121315`/);
  const mk = read('scripts/make-icons.mjs');
  assert.match(mk, /assets', 'aureum-mark\.svg'/, 'the icons are drawn from the SVG');
  assert.match(mk, /const BG = '#121315'/);
});
