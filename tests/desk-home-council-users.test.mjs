// node --test tests/desk-home-council-users.test.mjs — Home's captions and headline, the Council's Overview and This week in plain
// words, the Users page on a phone (6 Dec 2026, docs/notes/desk.md "Home's captions, the Council in plain words, Users on a phone").
// Display only. Offline, page source only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');

test('Home: the phone names Obsidian when the figures are Obsidian\'s; plain headline; one percent style; an all-shadow count says so', () => {
  assert.match(html, /set\('ps-a-s', a\.sub \+ '<span class="ps-a-f">' \+ \(window\.MS_OBS_CLOSED \? 'Obsidian' \+ \(\(window\.MS_PERMS \|\| \{\}\)\.obsidianX \? ' X' : ''\) \+ '\\'s forward paper record, before costs\.' : S\.cob \?/);
  assert.match(html, /'waiting for the hourly turn \(H1 VR\)', 'waiting for the pullback into the H4 zone', 'waiting for the hourly confirmation \(H1 CF\)'/);
  assert.doesNotMatch(html, /'waiting for the H1 VR'/);
  assert.match(html, /Math\.abs\(ch\)\.toFixed\(2\) \+ '% ' \+ \(\{ '15m': 'over 6 trading hours'[^\n]*\+ '<\/span>' \+ \(!LIVE\(\) \? '' : x \? \(goldTrades\(\)\.length > 1/);
  assert.match(html, /: ' <span class="hz-dim">· no gold trade of ours is open<\/span>'\);/, 'said only once the open trades are read');
  assert.match(html, /\$\('hz-n'\)\.textContent = !FL && nAll && nSh === nAll \? nAll\.toLocaleString\('en-GB'\) \+ ', all shadow' : nAll\.toLocaleString\('en-GB'\);/);
});

test('Council Overview: days past two days open; the calendar\'s best and worst day as a date, dates in the Desk\'s order', () => {
  assert.match(html, /age < 172800 \? `\$\{\(age \/ 3600\)\.toFixed\(1\)\} h` : `\$\{Math\.round\(age \/ 86400\)\} days`/);
  assert.match(html, /best day \$\{best\.d\} \$\{first\.toLocaleDateString\('en-GB', \{ month: 'short' \}\)\}/);
  assert.match(html, /const dS = \(t\) => new Date\(t \* 1000\)\.toLocaleDateString\('en-GB', \{ day: 'numeric', month: 'short' \}\);/);
});

test('This week: won and lost in words, the Council not "Meridian", the execution check named in words', () => {
  assert.match(html, /var wl = function \(o\) \{ return \(o\.w \|\| 0\) \+ ' won, ' \+ \(o\.l \|\| 0\) \+ ' lost'; \};/);
  assert.match(html, /var dN = function \(d\) \{ return d === 'Meridian' \? 'Council' : d; \};/);
  assert.doesNotMatch(html, /'W ' \+ t[123]\.l \+ 'L'|r\.w \+ 'W '/);
  assert.doesNotMatch(html, /Costs: Meridian’s|' Meridian’s trade record/);
  assert.match(html, /E5: 'trades on the demo account that our copier did not place'/);
  assert.match(html, /EXN\[id\] \|\| 'a failed execution check \(' \+ id \+ '\)'/);
  const wl = (o) => (o.w || 0) + ' won, ' + (o.l || 0) + ' lost';
  assert.equal(wl({ w: 4, l: 3 }), '4 won, 3 lost');
});

test('Users on a phone: name and Manage on one line, the access summary in full under it, Manage 44 px tall', () => {
  const css = html.slice(html.indexOf('/* USERS_PHONE (6 Dec 2026)'));
  assert.match(css, /@media \(max-width: 640px\) \{\n  #v-users \.u-head \{ display: grid; grid-template-columns: minmax\(0, 1fr\) auto; grid-template-areas: "who exp" "sum sum";/);
  assert.match(css, /#v-users \.u-head \.u-exp \{ grid-area: exp; min-height: 44px; \}/);
  assert.match(css, /#v-users \.u-head \.u-sum \{ grid-area: sum; white-space: normal;/);
  assert.match(css, /#v-users \.u-head \.u-who b \{ white-space: normal; overflow-wrap: anywhere;/);
});

test('the data problem on Home says which data stopped, and keeps the old words for anything it cannot count', () => {
  const i = html.indexOf('  function feedWords(H)'), f = new Function(html.slice(i, html.indexOf('\n  }\n', i) + 4) + 'return feedWords;')();
  assert.equal(f({ status: 'bad', summary: 'Council data files: cTrader mirror main (ctrader/mirror.json) stale/source, cTrader symbol specs (ctrader/symbols.json) stale, Hard-to-find data (macro/hard-data.json) source' }), 'cTrader data has stopped updating (2 files); 1 other data file has a problem');
  assert.equal(f({ status: 'bad', summary: 'Kraken: BTC/USD stale' }), 'Data feeds bad'); assert.equal(f({ status: 'warn' }), 'Data feeds shaky');
  assert.equal(f({ status: 'bad', summary: 'Council data files: cTrader mirror (a.json) stale; Kraken: BTC/USD stale' }), 'Data feeds bad');
});
