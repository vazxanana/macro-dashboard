// node --test tests/council-stopped-heads.test.mjs — the Council headings that still read as current say they are stopped (6 Dec 2026,
// docs/notes/desk.md "Stopped systems' headings in the Council panes"). Display only: config.systemsOff (3 Dec) and
// config.councilObsidian (4 Dec, item 66) are read, never written. Offline, page source only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');

test('one reader of the stop: stopInfo takes systemsOff, councilObsidian and the shadow cut from config', () => {
  assert.match(html, /const stopInfo = \(\) => \{ const c = COUNCIL\.config \|\| \{\}, co = c\.councilObsidian \|\| \{\}; return \{ off: Array\.isArray\(c\.systemsOff\) \? c\.systemsOff : \[\], cob: co\.on === true, cobDay: co\.on === true \? plainDay\(co\.from\) : '', shOff: !!\(c\.shadowCut && \+c\.shadowCut\.all > 0\) \}; \};/);
  assert.ok(html.indexOf('const stopInfo = ') < html.indexOf('function setView(v) {'), 'defined before the views use it');
});

test('Systems: the replica and Pairs headers say stopped while the council is Obsidian', () => {
  assert.match(html, /paneDo\('systems', \(\) => \{ renderNQ\(\); renderReplica\(\); renderPairs\(\); stoppedHeads\(\); \}\);/);
  const i = html.indexOf('function stoppedHeads()'), seg = html.slice(i, html.indexOf('renderActive();', i));
  assert.match(seg, /if \(!SI\.cob\) return;/, 'the old heading stays when the council is not Obsidian');
  assert.match(seg, /sub\('\.c-rep', `stopped \$\{SI\.cobDay\}: the council trades the Obsidian desk, no new replica trade is recorded`\)/);
  assert.match(seg, /sub\('\.c-pairs', `stopped \$\{SI\.cobDay\}: no new crypto trend trade is recorded/);
  assert.match(seg, /small\.k-sub/, "writes the split heading's small, which the phone view's folded rows read");
});

test('Overview Active trades: a stopped shadow says it runs to its exit', () => {
  assert.match(html, /\(SI\.shOff \|\| SI\.cob \? `<span class="tag" title="A shadow trade from before the stop, managed to its exit with its stop/);
  assert.match(html, />shadow · stopped \$\{SI\.shOff \? '3 Dec 2026' : esc\(SI\.cobDay\)\}, runs to its exit<\/span>/);
  assert.match(html, /stopped \$\{esc\(SI\.cobDay\)\}, runs to its exit/, 'a council trade from before the Obsidian switch is not an "older strategy"');
});

test("This week: a stopped system's row says when it stopped; the Coach's pause is no decision while the council is Obsidian", () => {
  const src = html.slice(html.indexOf('function stopTxt(cfg, s)'), html.indexOf('function renderDecay(D, B)'));
  const dmU = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const arr = (v) => Array.isArray(v) ? v : [], num = (v) => typeof v === 'number' && isFinite(v);
  const stopTxt = new Function('arr', 'num', 'dmU', src + '; return stopTxt;')(arr, num, dmU);
  const cfg = { systemsOff: ['gtl', 'nq-open'], councilObsidian: { on: true, from: '2026-12-04T22:43:42Z' } };
  assert.equal(stopTxt(cfg, { id: 'gtl', desk: 'Meridian' }), ' · stopped 3 Dec 2026');
  assert.equal(stopTxt(cfg, { id: 'replica', desk: 'Meridian' }), ' · stopped 4 Dec 2026');
  assert.equal(stopTxt(cfg, { id: 'ict-a', desk: 'ICT' }), '', 'the ICT edge is not the council');
  assert.equal(stopTxt({ systemsOff: [] }, { id: 'replica', desk: 'Meridian' }), '', 'running systems say nothing');
  assert.equal(stopTxt(undefined, { id: 'x' }), '');
  assert.match(html, /stopTxt\(D\.config, s\)/);
  assert.match(html, /var COB = !!\(D\.config && D\.config\.councilObsidian && D\.config\.councilObsidian\.on === true\);\n\s*if \(P\.length && D\.config && D\.config\.noPause && !COB\) out\.push\(\{ k: 'pause'/);
});

test('stopped systems stand folded under one line, and a day\'s NQ figure keeps the colour of its own sign', () => {
  assert.match(html, /\['\.c-nq', '\.c-rep', '\.c-pairs'\]\.forEach\(\(q\) => \{ const c = document\.querySelector\('#ms-cp-systems > ' \+ q\); if \(c\) box\.append\(c\); \}\);/);
  const day = html.indexOf('#v-council .cal-d.win :is(b, strong, .cal-r)'), own = html.indexOf('#v-council .cal-d .cq b.pos'); assert.ok(day > 0 && own > day, 'the figure\'s own colour comes after the day\'s');
});
