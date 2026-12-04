// The Profile pass of 4 Dec 2026: hidden parts stay hidden, one button size, the More list reaches every card, wording by role.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');

test('a hidden part of the Profile is never shown by its own display rule', () => {
  assert.match(html, /#v-profile \[hidden\] \{ display: none !important; \}/);
});

test('the email checkbox sits on its label line', () => {
  assert.match(html, /#v-profile \.pf-nt-f label\.pf-nt-em \{ display: flex;/);
  assert.match(html, /#v-profile \.pf-nt-f \.pf-nt-em input\[type="checkbox"\] \{[^}]*width: 20px;/);
});

test('the main buttons of every card have one size', () => {
  assert.match(html, /#v-profile \.pf-ct button\.ms-tbtn\.pri, #v-profile \.pf-ct button\.ct-btn \{ min-height: 40px;/);
});

test('the More list opens the live trading and Obsidian cards', () => {
  assert.match(html, /data-pf-go="ms-pf-tl"/);
  assert.match(html, /data-pf-go="ms-pf-obb"/);
  assert.match(html, /'ms-pf-tl', 'ms-pf-obb'/);
});

test('the account card and the messages row are worded by role', () => {
  assert.match(html, /My cTrader account/);
  assert.match(html, /The council's paper accounts, one per edge/);
  assert.match(html, /if \(rs\) rs\.textContent = 'What members asked for';/);
});

test('the live account link is a button of the card header', () => {
  assert.match(html, /<a class="pf-hd-link" href="\/live">Risk, rules and statistics<\/a>/);
});

test('the cards stand in two headed groups, the owner\'s administration after the member\'s own', () => {
  const mine = html.indexOf('id="ms-pf-mine"'), adm = html.indexOf('id="ms-pf-admin"');
  assert.ok(mine > 0 && adm > mine);
  assert.match(html, /<h2 class="pf-grp-h" id="ms-pf-mine-h">Your account<\/h2>/);
  assert.match(html, /<h2 class="pf-grp-h" id="ms-pf-admin-h">Desk administration<\/h2>/);
  for (const id of ['ms-pf-acct', 'ms-pf-tl', 'ms-pf-obb', 'ms-pf-pk', 'ms-pf-msg']) { const i = html.indexOf(`id="${id}"`); assert.ok(i > mine && i < adm, id); }
  for (const id of ['ms-pf-live', 'ms-pf-dset', 'ms-pf-nt', 'ms-pf-snd', 'ms-pf-mcp']) assert.ok(html.indexOf(`id="${id}"`) > adm, id);
  assert.match(html, /function pfPlace\(\)/);
  assert.match(html, /attributeFilter: \['data-theme', 'data-role'\]/);
});

test('the More list is the desktop index only; one spacing scale in the cards', () => {
  assert.match(html, /@media \(max-width: 900px\) \{ #v-profile #ms-pf-more, #v-profile #ms-pf-more-h \{ display: none !important; \}/);
  assert.match(html, /#v-profile \.pf-snd-b \{ display: grid; gap: 8px; padding: 4px 16px 16px; \}/);
  assert.match(html, /#v-profile \.pf-nt-f \{ display: grid; gap: 12px; padding: 16px 16px 0; \}/);
  assert.doesNotMatch(html, /#v-profile \.pf-nt-f input, #v-profile \.pf-nt-f textarea \{[^}]*padding: 9px 11px/);
});

test('the phone header keeps the photo on the screen: search waits in the palette up to 430 px, the actions never shrink', () => {
  assert.match(html, /@media \(max-width: 430px\) \{\n  \.top-actions #ms-cmdk-btn \{ display: none !important; \}/);
  assert.match(html, /header\.top \.top-actions \{ flex: none; \}/);
  assert.match(html, /html:root:root body:has\(\.top-actions\) header\.top \.hdr-sw a \{ min-width: 28px;/);
});

test('side pages on a phone show the main places only; the three extra places wait for room', () => {
  const soft = readFileSync(new URL('../assets/soft.css', import.meta.url), 'utf8');
  assert.match(soft, /\.hdr-sw a:not\(\[hidden\]\):not\(\.hdr-x\)/);
});

test('a #tab-… address on the Macro desk brings the reader to the tab row, at load and later', () => {
  const md = readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(md, /var tabT = \/\^#tab-\/\.test\(location\.hash\)/);
  assert.match(md, /addEventListener\('hashchange', function \(\) \{ var m = \/\^#tab-\(library\|cot\|ledger\|source\|debate\)\$\//);
  assert.match(md, /de\.style\.scrollBehavior = 'auto'/);
});
