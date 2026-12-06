// node --test tests/desk-stopped-tabs.test.mjs — the Council's Trades and Overview cards, the Obsidian view's folds and rows, and the
// Profile's role line (6 Dec 2026, docs/notes/desk.md "Council tabs, the Obsidian view and the Profile on a phone"). Display only;
// /cdata and api/_obscut.js are untouched. Offline, page source only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');
const live = fs.readFileSync(new URL('../assets/desk-live.js', import.meta.url), 'utf8');

test('Trader and Active trades cards say the council places nothing new; they redraw on the Overview and Trades panes', () => {
  const i = html.indexOf('function stoppedHeads()'), seg = html.slice(i, html.indexOf('renderActive();', i));
  assert.match(seg, /sub\('\.c-trader', `paper trades up to \$\{SI\.cobDay\}; the open ones run to their exit`\)/);
  assert.match(seg, /sub\('#ms-active-card', `opened before \$\{SI\.cobDay\}, each runs to its exit with its stop`\)/);
  assert.match(seg, /if \(!SI\.cob\) return;/, 'the old headings stay while the council is not Obsidian');
  assert.match(html, /paneDo\('overview', \(\) => \{ renderCalendar\(\); stoppedHeads\(\); \}\);\n\s*paneDo\('trades', \(\) => stoppedHeads\(\)\);/);
});

test("Trades' phone answer: the kicker says when the tab's record stopped", () => {
  const a = html.indexOf('  function stopped() {'), b = html.indexOf('  function drawToday() {', a);
  const d = html.indexOf('  function drawTrades() {'), e = html.indexOf('\n', html.indexOf("set('ps-t-k'", d));
  const els = {};
  const ctx = { window: {}, esc: (s) => String(s), $: (id) => (els[id] = els[id] || { id }), lists() {} };
  ctx.set = (id, h) => { (els[id] = els[id] || {}).innerHTML = h; };
  ctx.tradesAnswer = (T) => ({ k: T.tab === 'shadow' ? 'Shadow · setups a rule blocked · paper, before costs' : 'Live · our system · paper, before costs', head: '', sub: '', fold: '' });
  vm.createContext(ctx);
  vm.runInContext(html.slice(a, b) + html.slice(d, e) + '\n', ctx);
  const cfg = { shadowCut: { all: 1 }, councilObsidian: { on: true, from: '2026-12-04T22:43:42Z' } };
  ctx.window.MS_COUNCIL = { config: cfg };
  for (const [tab, want] of [['live', 'Live · our system · paper, before costs · <b>stopped 4 Dec 2026</b>'], ['shadow', 'Shadow · setups a rule blocked · paper, before costs · <b>stopped 3 Dec 2026</b>'], ['all', 'Live · our system · paper, before costs']]) {
    ctx.window.MS_TRADES = { tab }; vm.runInContext('drawTrades()', ctx);
    assert.equal(els['ps-t-k'].innerHTML, want, tab);
  }
  ctx.window.MS_COUNCIL = { config: {} }; ctx.window.MS_TRADES = { tab: 'live' }; vm.runInContext('drawTrades()', ctx);
  assert.equal(els['ps-t-k'].innerHTML, 'Live · our system · paper, before costs', 'no stop claimed without config');
});

test('Obsidian view: the folds carry a chevron; a trades-only row names its market, never a rule', () => {
  assert.match(html, /#v-mosha :is\(\.mo-hist, \.mo-sop-more\) > summary::after \{ content: '';/);
  assert.match(html, /#v-mosha :is\(\.mo-hist, \.mo-sop-more\)\[open\] > summary::after \{ transform: rotate\(-135deg\);/);
  assert.match(live, /esc\(r\.tradesOnly \? nameOf\(r\.market \|\| S\.mk\) : SOP\(\) && SOP\(\)\.label \? SOP\(\)\.label\(r\) : r\.label \|\| r\.kind\)/);
  assert.match(live, /if \(j\.trades === true\) S\.recs\.forEach\(function \(r\) \{ r\.kind = 'obsidian'; r\.label = 'Obsidian'; r\.log = \[\]; r\.marks = \[\]; r\.tradesOnly = true; \}\);/, 'the trades-only file still drops log and marks');
});

test('Profile: a viewer is not told about the Setup view that left on 3 Dec 2026', () => {
  assert.doesNotMatch(html, /Viewer · setups/);
  assert.equal(html.split("'Viewer · Home and open trades'").length - 1, 2, 'shortened on 6 Dec 2026 to fit the Users page select');
});
