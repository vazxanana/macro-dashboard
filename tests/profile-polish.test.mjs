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
