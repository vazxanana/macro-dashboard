// The Profile pass of 4 Dec 2026: hidden parts stay hidden, one button size, wording by role; 5 Dec 2026: sections, one at a time.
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

test('the account card and the messages card are worded by role', () => {
  assert.match(html, /if \(rs\) rs\.textContent = 'What members asked for';/);
  assert.match(html, /'Obsidian on MetaTrader 5' : \$\('ms-pf-tl'\) && !\$\('ms-pf-tl'\)\.hidden \? 'Your cTrader account and live trading' : 'Your cTrader account'/);
});

test('the live account link is a button of the card header', () => {
  assert.match(html, /<a class="pf-hd-link" href="\/live">Risk, rules and statistics<\/a>/);
});

// 5 Dec 2026 (owner: "Profile needs more organised"): sections, one shown at a time, picked from a menu (tabs on a phone)
const SECTIONS = { 'ms-pf-s-acc': ['ms-pf-me', 'ms-pf-pw', 'ms-pf-pk', 'ms-pf-bye'], 'ms-pf-s-look': ['ms-pf-look'], 'ms-pf-mine': ['ms-pf-acct', 'ms-pf-tl', 'ms-pf-obb'],
  'ms-pf-s-mail': ['ms-pf-mail'], 'ms-pf-s-msg': ['ms-pf-msg'], 'ms-pf-admin': ['ms-pf-live', 'ms-pf-dset', 'ms-pf-ai', 'ms-pf-nt', 'ms-pf-snd', 'ms-pf-mcp'] };
const ORDER = Object.keys(SECTIONS);
const at = (id) => html.indexOf(`id="${id}"`);

test('the cards stand in sections, in order, the owner\'s administration last', () => {
  ORDER.forEach((g, i) => { assert.ok(at(g) > 0, g); if (i) assert.ok(at(g) > at(ORDER[i - 1]), g);
    const next = ORDER[i + 1] ? at(ORDER[i + 1]) : Infinity;
    for (const c of SECTIONS[g]) assert.ok(at(c) > at(g) && at(c) < next, `${c} in ${g}`); });
  for (const [id, sec] of [['ms-pf-photo', 'ms-pf-s-acc'], ['ms-pf-rename', 'ms-pf-s-acc'], ['ms-pf-pkrow', 'ms-pf-s-acc'], ['ms-pf-out', 'ms-pf-s-acc'], ['ms-pf-theme', 'ms-pf-s-look'], ['ms-pf-tint', 'ms-pf-s-look'], ['ms-pf-pp', 'ms-pf-s-look']])
    assert.ok(at(id) > at(sec) && at(id) < at(ORDER[ORDER.indexOf(sec) + 1]), `${id} in ${sec}`);
  assert.match(html, /function pfPlace\(\)/);
  assert.match(html, /attributeFilter: \['data-theme', 'data-role'\]/);
});

test('one tab a section; each tab controls its own section, and a section with no card shown leaves the menu', () => {
  const tabs = [...html.matchAll(/role="tab" id="ms-pf-tab-([a-z]+)" data-pf-tab="\1" aria-controls="([a-z-]+)"/g)];
  assert.deepEqual(tabs.map((m) => m[2]), ORDER);
  for (const m of tabs) assert.match(html, new RegExp(`id="${m[2]}" role="tabpanel" aria-labelledby="ms-pf-tab-${m[1]}" data-pf-sec="${m[1]}"`));
  assert.match(html, /#v-profile \.pf-main > \.pf-grp:not\(\.pf-cur\) \{ display: none; \}/);
  assert.match(html, /const t = \$\('ms-pf-tab-' \+ g\.dataset\.pfSec\); if \(t\) t\.hidden = g\.hidden;/);
  assert.match(html, /window\.msProfileCard = function \(id\)/);
  assert.doesNotMatch(html, /data-pf-go=|id="ms-pf-more"/, 'the More list and its rows are gone: no card is offered twice');
  assert.equal((html.match(/id="ms-pf-pk-add"/g) || []).length, 0, 'Face ID has one switch, in its card');
});

test('one spacing scale in the cards; on a phone the menu is a row of tabs', () => {
  assert.match(html, /html:root:root body #v-profile \.pf-tabs \{ display: flex;/);
  assert.match(html, /#v-profile \.pf-snd-b \{ display: grid; gap: 8px; padding: 4px 16px 16px; \}/);
  assert.match(html, /#v-profile \.pf-nt-f \{ display: grid; gap: 12px; padding: 16px 16px 0; \}/);
  assert.doesNotMatch(html, /#v-profile \.pf-nt-f input, #v-profile \.pf-nt-f textarea \{[^}]*padding: 9px 11px/);
});

test('the phone header keeps the photo on the screen: search waits in the palette up to 430 px, the actions never shrink', () => {
  assert.match(html, /@media \(max-width: 430px\) \{\n  \.top-actions #ms-cmdk-btn \{ display: none !important; \}/);
  assert.match(html, /header\.top \.top-actions \{ flex: none; \}/);
  assert.match(html, /html:root:root body\[data-desk\] header\.top \.hdr-sw a \{ min-width: 28px;/);
});

test('side pages on a phone show the main places and Charts; Live and Profile wait for room', () => {
  const soft = readFileSync(new URL('../assets/soft.css', import.meta.url), 'utf8');
  assert.match(soft, /\.hdr-sw a:not\(\[hidden\]\):is\(:not\(\.hdr-x\), \.hdr-pro\)/);
});

test('a #tab-… address on the Macro desk brings the reader to the tab row, at load and later', () => {
  const md = readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(md, /var tabT = \/\^#tab-\/\.test\(location\.hash\)/);
  assert.match(md, /addEventListener\('hashchange', function \(\) \{ var m = \/\^#tab-\(library\|cot\|ledger\|source\|debate\)\$\//);
  assert.match(md, /de\.style\.scrollBehavior = 'auto'/);
});
