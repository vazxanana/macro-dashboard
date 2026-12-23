// node --test tests/desk-obsidian-coach-live.test.mjs — the Obsidian view's long list and empty file, the Coach's card on Systems,
// and the Profile's two live account cards (6 Dec 2026, docs/notes/desk.md "Obsidian for a member, the Coach's rules and the live
// account cards"). Display only. Offline, page and asset sources only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const html = rd('market-structure.html'), trades = rd('assets/desk-trades.js'), replay = rd('assets/mosha-replay.js'), soft = rd('assets/soft.css');

test('desk trade lists grow 100 rows a tap, never the whole file at once', () => {
  assert.match(trades, /shown = ledger\.slice\(0, 30 \+ \(\+S\.all \|\| 0\)\);/);
  assert.match(trades, /if \(b\.hasAttribute\('data-dk-all'\)\) \{ S\.all = \(\+S\.all \|\| 0\) \+ 100; draw\(k\); return; \}/);
  assert.match(trades, /data-dk-all>Show ' \+ Math\.min\(100, ledger\.length - shown\.length\) \+ ' more<\/button> <span class="mo-sop-cnt">' \+ shown\.length \+ ' of ' \+ ledger\.length \+ ' shown<\/span>/);
  assert.doesNotMatch(trades, /Show all ' \+ ledger\.length/);
});

test('an empty desk file reads as one plain line, with no zero tiles or empty filters, and names no rule', () => {
  const i = trades.indexOf('if (!S.rows.length) {'), seg = trades.slice(i, trades.indexOf('\n    var every', i));
  assert.ok(i > 0);
  assert.match(seg, /No trade recorded yet\./);
  assert.match(seg, /Each new trade shows here with its entry, stop, target and result/);
  assert.doesNotMatch(seg, /mo-sop-tile|data-dk-src|kindPick|SOP\.label/);
});

test("a trade's chart title uses the desk's one date style, and the spec keeps its fields", () => {
  assert.match(replay, /title: \(t\.side === 'sell' \? 'Sell' : 'Buy'\) \+ ' of ' \+ \(function \(d\) \{ return d\.getUTCDate\(\) \+ ' ' \+ 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'\.split\(' '\)\[d\.getUTCMonth\(\)\] \+ ' ' \+ d\.getUTCFullYear\(\) \+ ', ' \+ d\.toISOString\(\)\.slice\(11, 16\); \}\)\(new Date\(t\.at \* 1000\)\) \+ ' UTC', log: true, rp: !!t\.replayed,/);
  const line = replay.split('\n').find((l) => l.includes("var sp = { id: 'log-' + t.id"));
  assert.ok(!/\/\//.test(line.replace(/'[^']*'/g, '')), 'no comment swallows the rest of the spec');
});

test("the live chart's trade lines are 32 px with a mouse and 44 px on touch", () => {
  assert.match(soft, /body \.dl-list \.dl-sel\.dl-sel\.dl-sel \{ background: none !important; box-shadow: none !important; border: 0 !important; padding: 0 !important; min-height: 32px;/);
  assert.match(soft, /@media \(pointer: coarse\) \{ html(:root){12} body \.dl-list \.dl-sel\.dl-sel\.dl-sel \{ min-height: 44px; \} \}/);
});

test("the Coach's card: plain words, setup and session names, one date style, and the stop said first", () => {
  const i = html.indexOf('// COACH_WORDS (6 Dec 2026)'), seg = html.slice(i, html.indexOf("const sh = (C.trades || [])", i));
  assert.ok(i > 0);
  for (const w of ["rscalp: 'Retrace scalp, M15 → M1'", "m30m1: 'M30 setup, M30 → M1'", 'const setN = (k) => SETN[k] ? `${SETN[k]} (${k})` : k', "newyork: 'the New York session (16:00-21:00 UTC)'", "late: 'the late hours (after 21:00 UTC)'",
    'Stop beyond the level: ', 'Least reward for the risk: ', 'trades on the same side of the dollar', 'No short-term trade near high-impact news', 'No setup paused',
    'the daily trend', "a continuation break (BO)", 'paused until ${esc(plainDay(u))}', "tag(f.src === 'user')",
    "These rules ran the council's own systems, which open no new trade since ${esc(plainDay(cf.councilObsidian.from || '2026-12-04'))}"]) assert.ok(seg.includes(w), w);
  assert.doesNotMatch(seg, /Dollar cap|Min reward:risk|All setups active|u\.slice\(0, 10\)/);
  assert.match(html, /<b>\$\{mnTxt\(esc\(String\(h\.change == null \? '' : h\.change\)\.replace\(\/\^\(\[a-z0-9\]\+\):\/, \(m, k\) => SETN\[k\] \? setN\(k\) \+ ':' : m\)\)\)\}<\/b>/);
  assert.match(html, /\.c-rules > p\.c-rules-was \{ flex: 1 1 100%;/);
  assert.match(html, /\.c-hist li span \{ font-size: 11px; \}/);
});

test("the owner's live account card: desk times, every status in words, closed trades counted, the list folded", () => {
  const i = html.indexOf('// LIVE_CARD_WORDS (6 Dec 2026)'), seg = html.slice(i, html.indexOf('async function load()', i));
  assert.ok(i > 0);
  assert.match(seg, /return d\.getUTCDate\(\) \+ ' ' \+ MON\[d\.getUTCMonth\(\)\] \+ ', ' \+ d\.toISOString\(\)\.slice\(11, 16\) \+ ' UTC';/);
  assert.match(seg, /'closed-broker': 'Closed at the broker'/);
  assert.match(seg, /const closed = trades\.filter\(\(t\) => \/\^closed\/\.test\(String\(t\.status\)\)\)/);
  assert.match(seg, /No balance to show: the account has not been read yet, or its file could not be read just now\. The council loop reads the account about every 23 minutes/);   // 23 Dec 2026: a failed read is not "never switched on"
  assert.doesNotMatch(seg, /CTRADER_LIVE|toLocaleString\('en-GB', \{ day/);
  assert.match(seg, /all of it: no balance read today yet/);
  assert.match(seg, /<details class="lv-more"><summary>' \+ \(shown\.length - 8\) \+ ' earlier live trades<\/summary>/);
  assert.match(html, /\.pf-lv \.lv-more > summary \{ min-height: 44px;/);
});

test("the member's live trading card writes its times in the desk's style, in UTC", () => {
  const i = html.indexOf('<script id="ms-tl-js">'), seg = html.slice(i, html.indexOf('</script>', i));
  assert.doesNotMatch(seg, /new Date\([a-z.]+\)\.toLocaleString\(\[\], \{ day/);
  assert.match(seg, /'Connected for trading' \+ \(j\.at \? ' since ' \+ when\(j\.at\) : ''\)/);
  assert.match(seg, /d\.toISOString\(\)\.slice\(11, 16\) \+ ' UTC' : '—'; \};/);
});
