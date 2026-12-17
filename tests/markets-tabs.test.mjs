// The Markets page in tabs (12 Dec 2026, owner: "the markets i want more organised").
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../markets.html', import.meta.url), 'utf8'), js = fs.readFileSync(new URL('../assets/markets.js', import.meta.url), 'utf8');
const TABS = { ov: ['kd', 'chart', 'plan', 'macro'], fu: ['fund', 'ck', 'drv', 'bd', 'ps'], te: ['str', 'perf', 'tech', 'lvl', 'hist'], nw: ['news', 'opt', 'corr'] };

test('every card but the hero and the reading belongs to exactly one tab, and the tab bar is a tablist of four', () => {
  const cards = [...html.matchAll(/<section class="card glass c-(\w+)"([^>]*)>/g)].map((m) => [m[1], (/data-t="(\w+)"/.exec(m[2]) || [])[1]]);
  assert.equal(cards.length, 19);
  for (const [c, t] of cards) { if (c === 'hero' || c === 'read') assert.equal(t, undefined, c + ' stays on top'); else assert.ok(Object.entries(TABS).some(([k, L]) => k === t && L.includes(c)), c + ' is in tab ' + t); }
  for (const [t, L] of Object.entries(TABS)) for (const c of L) assert.ok(cards.some((x) => x[0] === c && x[1] === t), c + ' in ' + t);
  assert.match(html, /role="tablist"/); assert.equal((html.match(/role="tab"/g) || []).length, 4); assert.match(html, /id="mk-grid" data-tab="ov"/);
  assert.equal((html.match(/aria-selected="true"/g) || []).length >= 1, true);
});

test('each tab has its own grid areas at the three widths, with only its own cards, under the hero and the tab bar', () => {
  for (const [t, L] of Object.entries(TABS)) {
    const decls = t === 'ov' ? [...html.matchAll(/(?<!\] \{ )grid-template-areas: ("hero[^;]*);/g)].map((m) => m[1]) : [...html.matchAll(new RegExp(`\\[data-tab="${t}"\\] \\{ grid-template-areas: ([^;]*);`, 'g'))].map((m) => m[1]);
    assert.equal(decls.length, 3, t + ' has a template at desktop, tablet and phone');
    for (const d of decls) {
      const names = new Set(d.match(/[a-z]+/g)); assert.ok(names.has('hero') && names.has('read') && names.has('tabs'), t + ' keeps the hero, the reading and the tabs');
      for (const c of L) assert.ok(names.has(c), t + ' template has ' + c);
      for (const [o, OL] of Object.entries(TABS)) if (o !== t) for (const c of OL) assert.ok(!names.has(c), t + ' template does not hold ' + c + ' of ' + o);
    }
  }
});

test('cards of another tab are not shown, and the logic stores only the tab name, with arrow keys', () => {
  assert.match(html, /\.grid:not\(\[data-tab="ov"\]\) > \[data-t="ov"\]/); assert.match(html, /\.grid:not\(\[data-tab="nw"\]\) > \[data-t="nw"\]/);
  assert.match(js, /var TABS = \['ov', 'fu', 'te', 'nw'\];/); assert.match(js, /localStorage\.setItem\('mkTab', t\)/); assert.match(js, /ArrowRight/); assert.match(js, /initTabs\(\);\n\s+initMonitor\(\);\n\s+initCmd\(\);\n\s+segs\('hz'/);
  assert.match(js, /TABS\.indexOf\(sv\) >= 0/, 'a saved name that is not a tab is ignored');
});
