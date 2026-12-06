// node --test tests/desk-home-users-desks.test.mjs — Home at a glance on a laptop, the Users page's sort and search, and the
// Engulfing and MSNR desks' header strip (6 Dec 2026, docs/notes/desk.md "Home at a glance, the Users list, the desks' strip").
// Display only. Offline, page and asset sources only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const html = rd('market-structure.html'), trades = rd('assets/desk-trades.js'), sop = rd('assets/mosha-sop.js');

test('Home (laptop): the other period sits under the answer; a "nothing closed" answer is set smaller; no chart, one column', () => {
  assert.match(html, /var alt = document\.createElement\('p'\); alt\.className = 'hz-alt'; alt\.id = 'hz-alt';/);
  assert.match(html, /wk\.parentNode\.insertBefore\(mg, \$\('hz-alt'\) \? \$\('hz-alt'\)\.nextSibling : wk\.nextSibling\);/, 'the line comes right under the answer, before the Council message');
  assert.match(html, /h1\.classList\.toggle\('hz-q', !D\.n\); wk\.classList\.toggle\('hz-q', !W\.n\);/);
  assert.match(html, /a = PER === 'w' \? ln\('Today', D\) : ln\('This week', W\);/);
  assert.match(html, /#v-home \.hz-l \.hs-a\.hz-q \{ font-size: clamp\(32px, 3vw, 42px\); line-height: 1\.08; min-height: 0; \}/);
  assert.match(html, /html\[data-deny~="charts"\] #v-home \.hz-hero \{ grid-template-columns: minmax\(0, 1fr\);/);
  assert.match(html, /#v-home \.hz-l \.hz-go \{ margin-top: 22px; \}/);
});

test('Users: sort by name, last seen or access; Esc clears the search; the columns line up; no old wording', () => {
  assert.match(html, /<label class="u-sort">Sort <select id="ms-u-sort"><option value="name">by name<\/option><option value="seen">last seen first<\/option><option value="access">by access<\/option><\/select><\/label>/);
  assert.match(html, /const filter = \(\) => \{ order\(\);/);
  assert.match(html, /if \(want\.some\(\(r, i\) => r !== rows\[i\]\)\) want\.forEach\(\(r\) => TB\.appendChild\(r\)\);/, 'rows move only when the order changes (no observer loop)');
  assert.match(html, /if \(e\.key === 'Escape' && Q\.value\) \{ Q\.value = ''; filter\(\); e\.preventDefault\(\); \}/);
  assert.match(html, /<th>Name<\/th><th>Access<\/th><th>Source<\/th><th class="n">Actions<\/th>/);
  assert.match(html, /@media \(min-width: 900px\) \{ #v-users \.u-t \.u-head \.u-who \{ flex: 0 0 300px; \} \}/);
  assert.doesNotMatch(html, /setups and calendar only|Viewer: setups, P&amp;L calendar/);
  assert.match(html, /<option value="viewer">Viewer: Home and open trades \(read-only\)<\/option>/);
});

test("Engulfing and MSNR: plain subtitles, a key for the shorthands, thousands separators, the t-score in words", () => {
  assert.match(trades, /key: 'EG = an engulf; EF = a failed engulf; SOP = the three-timeframe plan, step by step; barrier = a level the price must break first\.'/);
  assert.match(trades, /key: 'EG = an engulf; SNR = support and resistance; QM = the entry level left after a change of direction\.'/);
  assert.doesNotMatch(trades, /like the ICT desk/);
  assert.match(trades, /\(D\.key \? '<p class="ms-note mo-sop-key">' \+ esc\(D\.key\) \+ '<\/p>' : ''\), ol = ob\.querySelector\('ul'\)/, 'no comment cuts the line');
  assert.match(trades, /var fN = function \(n\) \{ return typeof n === 'number' && isFinite\(n\) \? n\.toLocaleString\('en-GB'\)/);
  assert.match(trades, /tile\('Entries', fN\(sm\.n\), fN\(sm\.open\) \+ ' open'\)/);
  assert.match(trades, /'t-score ' \+ \(sm\.t < 0 \? '−' : ''\) \+ Math\.abs\(sm\.t\)\.toFixed\(2\) \+ ' · ' \+ \(Math\.abs\(sm\.t\) < 2 \? 'not clear of zero' : sm\.t > 0 \? 'clearly positive' : 'clearly negative'\)/);
  assert.match(sop, /Trade history <small>' \+ \(typeof n === 'number' \? n\.toLocaleString\('en-GB'\) : n\)/);
});
