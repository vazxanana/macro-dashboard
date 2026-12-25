// node --test tests/obsidian-macro.test.mjs: the "macro" account sees Obsidian by default, trades only; a saved switch wins (25 Dec 2026)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url), S = require('../api/_session.js'), A = require('../api/_accounts.js'), O = require('../api/_obscut.js');
const acct = (u, perms) => S.account(u, { name: u, role: 'viewer', hash: 'x', ...(perms ? { perms } : {}) });
test('macro may open Obsidian, nobody else by default', () => {
  assert.equal(O.allowed(acct('macro', { charts: true })), true);
  assert.equal(acct('macro', { charts: true }).perms.charts, true);
  assert.equal(O.allowed(acct('macro')), true);
  for (const u of ['carlos', 'luxus', 'ana', 'macro2']) assert.equal(O.allowed(acct(u, { charts: true })), false, u);
});
test('the Users page shows the same, and its saved switch wins', () => {
  assert.equal(A.stripHashes({ macro: { name: 'Macro', role: 'viewer', perms: { macro: true } } }).macro.perms.obsidian, true);
  assert.equal(O.allowed(acct('macro', { obsidian: false })), true, 'full access since 25 Dec 2026');
  assert.equal(O.allowed(acct('ana', { obsidian: false })), false);
});
test('styles meant for the Mosha desk alone are not copied to the other desks', () => {
  const css = readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /#v-mosha :is\(#mo-replay/);
  assert.doesNotMatch(css, /:is\(#v-mosha, #v-eg, #v-msnr\) \.mo-grid:not/);
});
