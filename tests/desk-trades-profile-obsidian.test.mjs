// node --test tests/desk-trades-profile-obsidian.test.mjs — the Council's Trades and Systems tabs, the Profile on a phone, the
// Obsidian view's numbers and the cTrader card's dates (6 Dec 2026, docs/notes/desk.md "Council trades, the Profile on a phone,
// Obsidian's numbers"). Display only. Offline, page and asset sources only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

process.env.TZ = 'UTC';
const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const html = rd('market-structure.html'), soft = rd('assets/soft.css'), trades = rd('assets/desk-trades.js'), live = rd('assets/desk-live.js');
const grab = (src, re) => { const m = src.match(re); assert.ok(m, 'missing: ' + re); return m[0]; };

test('Trades tab: each row names itself for a screen reader, counts carry separators, an empty tab says why', () => {
  assert.match(html, /tabindex="0" title="Show this trade on a chart" aria-label="\$\{esc\(rowName\(x\)\)\}">/);
  assert.match(html, /const rowName = \(x\) => `\$\{x\.label\} \$\{x\.side === 'sell' \? 'sell' : 'buy'\}, \$\{ftime\(x\.opened \+ TZ\)\}, .*\. Enter opens it on a chart`;/);
  assert.match(html, /Show more \(\$\{nS\(tableList\.length - LIM\)\} left of \$\{nS\(tableList\.length\)\}\)/);
  assert.match(html, /Shadow trades stopped being recorded on 3 Dec 2026\./);
  assert.match(html, /The council's own systems open no new trade since \$\{plainDay\(cobC\.from \|\| '2026-12-04'\)\}: the council trades the Obsidian desk\./);
  assert.match(html, /No trade of the council's own systems is open/);
  // the R histogram: real minus signs in its titles and its label, separators in its count
  assert.match(html, /title="\$\{k \? rTxt\(k, 1\) : '0R'\}/);
  assert.match(html, /closed trades, average \$\{rTxt\(avg\)\}">/);
  assert.match(html, /Results by R · \$\{rs\.length\.toLocaleString\('en-GB'\)\} trades/);
  assert.doesNotMatch(html, /\$\{k > 0 \? '\+' : ''\}\$\{k\}R/);
});

test('Closed tab: the row word follows the folded total (break-even plus a losing add reads Loss)', () => {
  const body = grab(html, /function systemClosed\(\) \{[\s\S]*?\n  \}\n/);
  assert.match(body, /q\.status = q\.R > 0\.05 \? 'win' : q\.R < -0\.05 \? 'loss' : 'be';/);
  const SYS_K = ['a'];
  const COUNCIL = { trades: [
    { id: 't1', k: 'a', status: 'be', R: 0, closed: 10, opened: 1 },
    { id: 't2', k: 'a', status: 'loss', R: -1.13, closed: 12, opened: 2, addOf: 't1' },
    { id: 't3', k: 'a', status: 'win', R: 2, closed: 20, opened: 3 }],
  research: [] };
  const systemClosed = new Function('COUNCIL', 'SYS_K', body + '\nreturn systemClosed;')(COUNCIL, SYS_K);
  const rows = systemClosed();
  const t1 = rows.find((r) => r.id === 't1');
  assert.equal(t1.R, -1.13); assert.equal(t1.status, 'loss'); assert.match(t1.exit, /add −1\.13R/);
  assert.equal(rows.find((r) => r.id === 't3').status, 'win');
});

test('Trades on a phone: the review tag sits under the result; the table header is solid while it scrolls', () => {
  assert.match(soft, /#ms-c-trades tr\[data-tid\] td:nth-child\(8\) \.c-pm-v \{ display: table; margin: 3px 0 0 auto;/);
  assert.match(soft, /html:root:root:root body #v-council \.t-scroll \.c-t thead th \{ background: var\(--au-solid\) !important; \}/);
});

test('Systems tab: the Coach card gives the plain name with the council engine code beside it', () => {
  assert.match(html, /const setN = \(k\) => SETN\[k\] \? `\$\{SETN\[k\]\} \(\$\{k\}\)` : k/);
  assert.match(html, /rintra: 'Retrace intraday, H1 → M5'/);
  assert.match(html, /m30m1: 'M30 setup, M30 → M1'/);
});

test('Profile on a phone: long names wrap inside the card, the tabs sit two a row, the sound buttons share a line', () => {
  assert.match(html, /#v-profile \.pf-side, #v-profile \.pf-main \{ grid-template-columns: minmax\(0, 1fr\); \}/);
  assert.match(html, /#v-profile \.pf-hero-t b \{ white-space: normal; overflow-wrap: anywhere;/);
  assert.match(html, /@media \(max-width: 480px\) \{\n  html:root:root body #v-profile \.pf-tabs \{ display: grid; grid-template-columns: 1fr 1fr; overflow-x: visible; \}/);
  assert.match(html, /#v-profile \.pf-snd-r \.ms-tbtn \{ flex: 1 1 0; min-height: 44px; \}/);
});

test('cTrader card: dates and prices like the rest of the Desk', () => {
  const px = new Function('return ' + grab(html, /\(v\) => \(v == null \|\| !isFinite\(\+v\) \? '—' : \(\+v\)\.toLocaleString\('en-GB', \{ maximumFractionDigits: 6 \}\)\)/))();
  const when = new Function('return ' + grab(html, /\(iso\) => \{ if \(!iso\) return '—'; const d = new Date\(iso\); return isNaN\(d\) \? '—' : d\.toLocaleString\('en-GB', \{ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' \}\); \}/))();
  assert.equal(px(3726.1), '3,726.1'); assert.equal(px(1.42224), '1.42224'); assert.equal(px(null), '—');
  assert.equal(when('2026-12-04T16:06:00Z'), '4 Dec, 16:06'); assert.equal(when(''), '—');
});

test('Obsidian view: R totals and shown prices carry separators; the numeric export stays plain', () => {
  for (const src of [trades, live]) {
    const grp = new Function('return ' + grab(src, /function \(s\) \{ var p = String\(s\)\.split\('\.'\); p\[0\] = p\[0\]\.replace\(\/\\B\(\?=\(\\d\{3\}\)\+\(\?!\\d\)\)\/g, ','\); return p\.join\('\.'\); \}/))();
    const fR = (v) => v == null ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + grp(Math.abs(v).toFixed(2)) + 'R';
    assert.match(src, /var fR = function \(v\) \{ return v == null \? '—' : \(v > 0 \? '\+' : v < 0 \? '−' : ''\) \+ grp\(Math\.abs\(v\)\.toFixed\(2\)\) \+ 'R'; \};/);
    assert.equal(fR(1651.43), '+1,651.43R'); assert.equal(fR(-0.75), '−0.75R'); assert.equal(grp('26818.8'), '26,818.8'); assert.equal(grp('1.42224'), '1.42224');
  }
  assert.match(trades, /entry: \+fP\(r, r\.entry\)/, 'the export reads the plain price');
  assert.doesNotMatch(trades, /\+fPd\(/);
  assert.match(live, /' · last price ' \+ fmtD\(mk\)\(last\.close\)/);
  assert.match(live, /entry: \+fP\(r\.entry\)/);
});
