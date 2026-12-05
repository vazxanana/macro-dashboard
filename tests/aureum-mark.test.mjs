// node --test tests/aureum-mark.test.mjs — the Aureum Desk mark (docs/design/aureum-theme.md, section 2): one drawing in
// assets/aureum-mark.svg (plain, no tile since 5 Dec 2026), the same drawing in assets/aureum-mark.css and assets/soft.css; icons and
// the link-preview card drawn from it (the app icons on a navy tile of their own).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const png = (f) => { const b = fs.readFileSync(path.join(ROOT, f)); assert.equal(b.toString('latin1', 1, 4), 'PNG', f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test('the SVG mark: plain (no tile), a planet lit on its edge inside a tilted ring, navy on light and silver on dark, paths only', () => {
  // 5 Dec 2026, owner: "The logo let it be plain, without that square"
  const s = read('assets/aureum-mark.svg');
  assert.match(s, /viewBox="56 62 400 400"/);
  assert.doesNotMatch(s, /aureum-tile|<rect\b[^>]*rx=/, 'no tile');
  assert.match(s, /\.r1\{stop-color:#3A5AA3\}\.r2\{stop-color:#142243\}/, 'navy ring on a light page');
  assert.match(s, /@media \(prefers-color-scheme: dark\)\{\.r1\{stop-color:#FFFFFF\}\.r2\{stop-color:#8E9CC2\}/, 'silver ring on a dark one');
  assert.match(s, /\.dk \.r1\{stop-color:#FFFFFF\}/, 'the silver colours by class too (the app icons)');
  assert.match(s, /id="aureum-ring" fill="none" stroke="url\(#aureum-ring-g\)"[^>]* d="M/);
  assert.match(s, /id="aureum-planet" fill="url\(#aureum-body\)" d="M/);
  assert.match(s, /id="aureum-ring-front" fill="none" stroke="url\(#aureum-ring-g\)"[^>]* d="M/);
  assert.match(s, /<g mask="url\(#aureum-gap\)">/, 'a gap in the planet sets the near side of the ring off');
  assert.ok(s.indexOf('id="aureum-ring"') < s.indexOf('id="aureum-planet"') && s.indexOf('id="aureum-planet"') < s.indexOf('id="aureum-ring-front"'), 'ring behind, planet, near side of the ring in front');
  assert.doesNotMatch(s, /<text\b|font-family|<image\b|href=/, 'self-contained, no font');
});

test('every page shows the plain mark: the CSS mark and the Haze override carry the same drawing inline, with no tile', () => {
  // inline (a data URI) because a url() to a file in a stylesheet is never versioned (tests/delivery.test.mjs)
  const css = read('assets/aureum-mark.css'), soft = read('assets/soft.css');
  const uris = (t) => [...t.matchAll(/url\("data:image\/svg\+xml,([^"]+)"\)/g)].map((m) => decodeURIComponent(m[1]));
  const ringD = (t) => (/id="aureum-ring"[^>]*d="([^"]+)"/.exec(t) || [])[1];
  const file = ringD(read('assets/aureum-mark.svg'));
  for (const [name, t, n] of [['aureum-mark.css', css, 2], ['soft.css', soft, 4]]) {
    const u = uris(t); assert.ok(u.length >= n, name);
    assert.ok(u.filter((x) => /id="aureum-ring"/.test(x)).every((x) => ringD(x) === file), name + ': the current drawing');
    assert.ok(u.every((x) => !/aureum-tile|rx="132"/.test(x)), name + ': no tile');
  }
  // light pages: the shape cut from the member's tint; dark pages: the silver mark
  assert.match(soft, /:is\(\.ms-coin, \.coin\) \{\s*background: url\("data:[^"]+"\) center \/ 100% 100% no-repeat, var\(--hzL-mark, [^)]+\)\) !important;\s*-webkit-mask: url\("data:/);
  assert.match(soft, /\[data-theme="midnight"\]\) body :is\(\.ms-coin, \.coin\) \{\s*background: url\("data:[^"]+"\) center \/ 100% 100% no-repeat !important; -webkit-mask: none; mask: none;/);
  assert.match(soft, /box-shadow: none !important/);
  // a raw # ends a data URI (the rest is read as a fragment) and the mark draws as an empty square: every # is %23
  for (const t of [css, soft]) for (const m of t.matchAll(/url\("(data:image\/svg\+xml,[^"]+)"\)/g)) assert.doesNotMatch(m[1], /#/, 'a raw # in the inline mark');
  assert.match(soft, /:is\(\.ms-coin, \.coin\)::before, html:root:root body :is\(\.ms-coin, \.coin\)::after \{ content: none !important;/);
  assert.doesNotMatch(read('offline.html'), /aureum-tile/, 'the offline page too');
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
