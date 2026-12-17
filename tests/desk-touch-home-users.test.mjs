// node --test tests/desk-touch-home-users.test.mjs — tap sizes of the Desk's boxes, Home's council line and trade cards, the
// Users page's permissions dialog (6 Dec 2026, docs/notes/desk.md "Tap sizes, Home's council line and the Users page").
// Display only. Offline, page source only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');

test('"This market only": the label is the target, 44 px on touch and the Council tap size with a mouse', () => {
  assert.match(html, /<label class="c-mine"><input type="checkbox" id="ms-c-mine"> This market only<\/label>/, 'the box sits inside its label');
  assert.match(html, /#v-council \{ --c-warn: #f2b33d; --c-tap: 44px; \}/);
  assert.match(html, /#v-council \.c-mine \{ min-height: var\(--c-tap\); display: inline-flex; align-items: center; gap: 8px; cursor: pointer; \}/);
  assert.match(html, /#v-council \.c-mine, #v-council \.c-sb \.sb-thin \{ min-height: 44px; min-width: 44px; \}/);
});

test('permissions dialog: the radio and live-trading rows are 32 px with a mouse, 44 px on touch; the live field is one line', () => {
  assert.match(html, /@media \(pointer: fine\) \{ \.perm-dlg \.perm-ict label \{ min-height: 32px; \} \.perm-dlg \.perm-more > summary \{ min-height: 32px; \} \}/);
  assert.match(html, /\.perm-dlg \.perm-l, \.perm-dlg \.perm-ict label \{ min-height: 44px; align-items: center; \}/);
  assert.match(html, /\.perm-dlg \.perm-more > summary \{ min-height: 44px; \}/);
  const i = html.indexOf('<legend>Live trading (real money)</legend>'), seg = html.slice(i, html.indexOf('</fieldset>', i));
  assert.match(seg, /<p class="ms-note perm-live-1">Only the members you allow here see the Live trading card on their Profile\.<\/p>/);   // 6 Dec 2026: the owner decides (item 69)
  assert.match(seg, /<details class="perm-more"><summary>How it works<\/summary><p class="ms-note">Since 6 Dec 2026 you decide who may connect a live account/, 'the long story is folded, not lost');
  assert.match(html, /'Viewer · Home and open trades'/, 'the role fits its select on a phone');
});

test("Home: the council line says the shadows stopped; the main systems' record says when; trade-card lines draw without the gold chart", () => {
  assert.match(html, /' from before the 3 Dec stop ' \+ \(s === 1 \? 'runs' : 'run'\) \+ ' to '/);
  assert.match(html, /\/\^Forward paper record of the main systems\/\.test\(f\.textContent\)\) f\.textContent = 'Forward paper record of the council\\'s own systems, before costs: no new trade since ' \+ S\.cob/);
  const i = html.indexOf('  function spark(box) {'), seg = html.slice(i, html.indexOf('\n  }', i));
  assert.match(seg, /if \(!box\.getClientRects\(\)\.length\) return;/);
  assert.doesNotMatch(seg, /shown\(\)/, 'a member without the charts has no gold chart: the cards must not wait on it');
});
