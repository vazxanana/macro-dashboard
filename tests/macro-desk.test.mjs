// node --test tests/macro-desk.test.mjs — the strategist's output (council/macro.mjs: macro/forecast.json, events.json,
// history.json). These checks fail when a field a reader shows is renamed or dropped (a page would otherwise go quietly blank).
// The Desk's Council → Macro pane was removed on 17 Nov 2026: the Macro desk is its own page (macro-desk.html), and the
// Council's tab bar keeps a plain link to it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../council/macro.mjs';

const html = fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');

test('the Council\'s Macro tab, its pane and its script are gone (4 Dec 2026: and the plain link that replaced it; the header switch has Macro)', () => {
  assert.doesNotMatch(html, /id="ms-cn-macro"|id="ms-cn-cal"/);
  assert.doesNotMatch(html, /id="ms-cp-macro"|<script id="ms-md-js">|<style id="ms-md-css">|href="#council\/macro"/);
  assert.match(html, /const CPANES = \['overview', 'trades', 'systems', 'week'\]/);
});

// a small synthetic world: weekday candles for every market and the FRED series the drivers read
const DAY = 86400, NOW = Date.UTC(2026, 10, 6, 21, 30) / 1000;   // Fri 6 Nov 2026 21:30 UTC → target Mon 9 Nov
function world() {
  let seed = 11; const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
  const start = Math.floor(NOW / DAY) * DAY - 700 * DAY, bars = {}, fred = {};
  for (const [k, p0] of Object.entries({ gold: 2000, eurusd: 1.1, usdjpy: 150, nq: 18000, es: 5000, gbpusd: 1.27, usdcad: 1.36, usdchf: 0.88 })) {
    let p = p0; bars[k] = [];
    for (let t = start; t < Math.floor(NOW / DAY) * DAY; t += DAY) { if (!M.weekday(t)) continue; const o = p, c = o * (1 + (r() - 0.48) * 0.02); p = c;
      bars[k].push({ time: t, open: o, high: Math.max(o, c) * 1.002, low: Math.min(o, c) * 0.998, close: c }); }
  }
  for (const [id, v0] of Object.entries({ DFII10: 1.8, DGS2: 4, DGS10: 4.2, T10YIE: 2.3, T10Y3M: 0.2, BAMLH0A0HYM2: 3, VIXCLS: 17, VXVCLS: 19, DTWEXBGS: 120, WALCL: 6.6e6, RRPONTSYD: 300, WTREGEN: 8e5, SOFR: 4.3, EFFR: 4.33 })) {
    let v = v0; fred[id] = []; const step = ['WALCL', 'WTREGEN'].includes(id) ? 7 : 1;
    for (let t = start; t < NOW - DAY; t += step * DAY) { if (step === 1 && !M.weekday(t)) continue; v *= 1 + (r() - 0.5) * 0.02; fred[id].push({ t, v }); }
  }
  const cal = [{ country: 'USD', title: 'CPI m/m', impact: 'High', at: Date.UTC(2026, 10, 10, 13, 30) / 1000, forecast: '0.3%', previous: '0.2%', actual: '' }];
  return { fred, bars, cot: [], cal, rss: [{ src: 'Fed', title: 'Speech', link: 'https://www.federalreserve.gov/x', at: NOW - 3600 }] };
}
const has = (o, path) => path.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o) !== undefined;

test('macro desk: every field it reads exists in the strategist output', () => {
  const fc = M.buildForecast(world(), NOW, { src: { 'calendar:nextweek': 'ok (1 events)' } });
  for (const p of ['at', 'target', 'targetEvent', 'brief', 'sources', 'news', 'playbook', 'dxy.pUp', 'dxy.note',
    'regime.label', 'regime.smile', 'regime.carryUnwind', 'regime.vix', 'regime.vixTermRatio', 'regime.liquidity', 'regime.realYield', 'regime.dxyProxy', 'regime.dxy5d',
    'regime.broadUsd20dPct', 'regime.sofrEffrBps', 'regime.curve10y3m', 'regime.us2y', 'regime.eu2y', 'regime.usEu2ySpread',
    'scorecard.method', 'scorecard.volMethod', 'scorecard.replay', 'scorecard.live', 'scorecard.vol', 'scorecard.driverHit']) assert.ok(has(fc, p), p);
  assert.ok(['left', 'trough', 'right', 'mid', null].includes(fc.regime.smile));
  for (const a of ['gold', 'eurusd', 'usdjpy', 'nq', 'es']) {
    const x = fc.assets[a];
    for (const p of ['pUp', 'last', 'expMovePct', 'naiveMovePct', 'volModel', 'volRatio', 'expBasis', 'fit.base', 'fit.b', 'drivers']) assert.ok(has(x, p), `${a}.${p}`);
    for (const d of x.drivers) for (const p of ['k', 'name', 'dir', 'detail']) assert.ok(has(d, p), `${a} driver ${p}`);
    const v = fc.scorecard.vol[a];
    for (const p of ['used', 'picked', 'tried', 'reason', 'full.eventAvgAbs', 'full.otherAvgAbs', 'full.eventDays', 'full.from', 'full.models', 'confirmation.models', 'confirmation.n']) assert.ok(has(v, p), `vol.${a}.${p}`);
    for (const m of Object.values(v.confirmation.models)) for (const p of ['all.mae', 'all.maeNaive', 'event.mae', 'event.maeNaive']) assert.ok(has(m, p), `vol.${a} model ${p}`);
    const re = fc.scorecard.replay[a];
    for (const p of ['n', 'hit', 'base', 'edge', 'pt', 'brier', 'skillClim']) assert.ok(has(re, p), `replay.${a}.${p}`);
  }
  assert.ok(fc.drivers.some((d) => d.k === 'smile'), 'smile driver (its perAsset lean is shown for the current phase)');
  const e = fc.playbook[0];
  assert.ok(e, 'the CPI release lands in the playbook');
  for (const p of ['at', 'country', 'title', 'type', 'consensus', 'previous', 'rule', 'expMovePct.gold', 'oddsBasis', 'scenarios']) assert.ok(has(e, p), `playbook.${p}`);
  for (const s of e.scenarios) for (const p of ['name', 'odds', 'when', 'moves']) assert.ok(has(s, p), `scenario.${p}`);
  for (const p of ['src', 'title', 'link', 'at']) assert.ok(has(fc.news[0], p), `news.${p}`);
});

test('macro desk: history and event-log entries carry what the live log and calendar show', () => {
  const fc = M.buildForecast(world(), NOW, {});
  const H = M.updateHistory([], fc, Date.UTC(2026, 10, 8, 22, 0) / 1000);   // logged from 21:00 UTC the evening before
  assert.ok(H.length > 0);
  for (const p of ['asset', 'target', 'p', 'expAbs']) assert.ok(has(H[0], p), `history.${p}`);
  const L = M.logEvents([], world().cal);
  for (const p of ['key', 'at', 'forecast', 'previous', 'actual']) assert.ok(has(L[0], p), `events.${p}`);
  assert.match(L[0].key, /^USD\|/, 'the desk splits key into country | title');
});

test('market pulse (6 Dec 2026): six series from cache.json, each lean tag by the rule book, drawn only with data', () => {
  const md = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.ok(md.includes('<section class="pulse" id="pulse"') && md.includes('renderPulse(cache);'));
  for (const k of ['DFII10', 'DTWEXBGS', 'DGS2', 'T10YIE', 'VIXCLS']) assert.ok(md.includes("fred('" + k + "')"), k);
  assert.ok(/name: '10-year real yield'[^\n]*lean: -1/.test(md) && /name: '10-year breakeven'[^\n]*lean: 1/.test(md));
  assert.ok(md.includes('el.hidden = tiles.length < 3') && md.includes('not a signal'));
});

test('where price sits (6 Dec 2026): the levels on a chart of the council\'s daily gold closes, the rail as the fallback', () => {
  const md = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.ok(md.includes('function ladderSvg(L, w, closes)') && md.includes('renderLadder(v, cache);'));
  assert.ok(md.includes('chart = cl.length >= 10 && w >= 300') && md.includes('class="rail"'));
  assert.ok(md.includes("'The line is gold\\'s last ' + xau.length + ' daily closes"));
});

test('week ahead at a glance (6 Dec 2026): a column a day linking to the day, three notes in view, the rest folded', () => {
  const md = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.ok(md.includes('<ol class="wa-strip" id="wa-strip"') && md.includes('id="wa-more"') && md.includes('id="wa-more-b"'));
  assert.ok(md.includes("$('wa-lines').innerHTML = WL.slice(0, 3).map(li).join('');") && md.includes("$('wa-more-b').innerHTML = WL.slice(3).map(li).join('');"));
  assert.ok(md.includes('<div class="wa-day" id="wa-d-') && md.includes('href="#wa-d-'));
});

test('calibration card (6 Dec 2026): no "67 of 30" once the need is met; the kinds of call as a table', () => {
  const md = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.ok(md.includes('var met = c.n >= need.scored && c.weeks >= need.weeks;') && md.includes("'<small>calls scored over '"));
  assert.ok(md.includes('<table class="vt cal-src"><caption>By kind of call</caption>') && md.includes("x.n < 5 ? 'too few'"));
});

test('week in review by day (6 Dec 2026): a column a day, gold and the dollar on one scale, the old rows as the fallback', () => {
  const md = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.ok(md.includes('<ol class="wr-strip" id="wr-strip"') && md.includes('class="wr-key"'));
  assert.ok(md.includes('mxG = mxD;') && md.includes("Gold\\'s biggest day"));
  assert.ok(md.includes("$('wr-days').innerHTML = DS.length ? '' :"));
});

test('daily report (6 Dec 2026): the first three sections in view, the rest folded under a summary that names them', () => {
  const md = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.ok(md.includes('<details class="fold dr-more" id="dr-more" hidden>') && md.includes('id="dr-more-b"'));
  assert.ok(md.includes('var keep = SEC.length > 4 ? 3 : SEC.length') && md.includes("$('dr-more-b').innerHTML = rest.map(secH).join('');"));
});

test('this week over a weekend (6 Dec 2026): no "None scheduled" while the next high-impact release is within 8 days', () => {
  const md = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.ok(md.includes("'<span class=\"lab\">Nothing left this week · next</span>"));
  assert.ok(md.includes("if (!NX && WA_LAST) (WA_LAST.days || [])") && md.includes("r.impact === 'high'"));
  assert.ok(md.includes("else if (!E && NX) act.push('Nothing red-folder is left this week. Next: <b>'"));
  assert.ok(md.indexOf('renderAhead(wa);') < md.indexOf('renderGlance(v);'), 'the week ahead is read before the glance');
});

test('week in review: the weeks as a small chart with this week and a normal week marked (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(h, /function wrSpark\(past, normal\)/);
  assert.match(h, /wrSpark\(m\.past, m\.normal\)/);
  assert.match(h, /class="nb"/);
  assert.match(h, /i === n - 1 \? ' now' : ''/);
  assert.match(h, /this week in full ink · band = a normal week/);
});

test('daily report decodes feed entities; a release with no number says so once (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(h, /var deEnt = function/);
  assert.match(h, /esc\(mdPlain\(dIso\(deEnt\(l\)\)\)\)/);
  assert.match(h, /var noNum = x0\.consensus == null && x0\.previous == null/);
  assert.match(h, /No number to forecast\. The calendar lists no consensus and no previous print/);
  assert.match(h, /if \(!noNum\) draw\('nx-scale'/);
  assert.doesNotMatch(h, /in the repository: n\/a\./);
});

test('folded lines: Where price sits and What he expects carry the answer (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(h, /var LD_ONE = '', HY_ONE = '';/);
  assert.match(h, /LD_ONE = 'Gold <b>'/);
  assert.match(h, /HY_ONE = lead \?/);
  assert.match(h, /'s-price': .*LD_ONE/);
  assert.match(h, /'s-expect': \(!\$\('c-brief'\)\.hidden && HY_ONE\)/);
});

test('week ahead: the folded line names the week\'s big release (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(h, /var WT = function \(t\) \{ return \/federal funds\|fomc statement/);
  assert.match(h, /more US high-impact/);
  assert.match(h, /no high-impact release on the calendar/);
});

test('your research: one foldable line a document; the score label in words (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(h, /'<li><details class="res-d"><summary>' \+ esc\(resT\(x\.text\)\) \+ '<\/summary><div class="res-b">'/);
  assert.match(h, /\.res-d > summary::-webkit-details-marker/);
  assert.match(h, /'No macro edge \(auction\)'/);
});

test('track record: each due week as a bar under the running line; calibration axis title clear (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(h, /'<rect class="wk" x="'/);
  assert.match(h, /each week\\'s own share \(the number: calls scored\)/);
  assert.match(h, /var X = function \(p\) \{ return 58 \+ p \* 192; \}/);
});

test('red folder study: gold on every past release day as bars with the typical move shaded (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(h, /function rfChart\(S, w\)/);
  assert.match(h, /id="rf-ch"/);
  assert.match(h, /draw\('rf-ch', function \(w\) \{ return rfChart\(S, w\); \}\)/);
  assert.match(h, /typical move ±' \+ med\.toFixed\(1\) \+ '% \(median\)/);
});

test('hypothesis cards: a short headline, the claim cleaned, due dates in words (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(h, /function hyShortOf\(h\)/);
  assert.match(h, /var hyShort = hyShortOf;/);
  assert.match(h, /'<p class="hy-t">' \+ esc\(hyShortOf\(h\)\) \+ '<\/p><p class="hy-c">' \+ esc\(hyClaim\(h\.claim\)\)/);
  assert.match(h, /dues\.map\(WA_DAY\)/);
});

test('What changed since last week: groups with a heading each, levels by the size of the move, last week\'s calls with their outcome (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const f = h.slice(h.indexOf('function renderChanges'), h.indexOf('function calibSvg'));
  assert.match(f, /'Bias and price'/); assert.match(f, /"Last week's calls"/); assert.match(f, /"This week's calls"/);
  assert.match(f, /biggest move first/); assert.match(f, /class="chg-o ' \+ cls/); assert.match(f, /hyClaim\(x\.text\)/);
  assert.match(f, /' since ' : 'since '\) \+ \(.*WA_DAY\(since\)/); assert.doesNotMatch(f, /'vs ' \+ String/);
  assert.match(h, /\.chg li\.chg-h \{/);
});

test('The discussion: labels in their own column, the challengers in words, the hypothesis card without camelCase keys (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(h, /\.side \{[^}]*grid-template-columns: 76px/); assert.doesNotMatch(h, /\.side small \{[^}]*min-width: 72px/);
  const f = h.slice(h.indexOf('function renderDebate'), h.indexOf('function renderInsights'));
  assert.match(f, /v_ry4w: 'Real yields over 4 weeks'/); assert.match(f, /class="tch"/); assert.match(f, /needs a score of 3/);
  assert.match(h, /claimType: 'kind of claim', nextReview: 'next review'/);
});

test('The veteran\'s releases: one row a release, soonest first, every note once (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const f = h.slice(h.indexOf('function renderVeteran') > 0 ? h.indexOf('function renderVeteran') : 0, h.indexOf('function renderDebate'));
  assert.match(f, /<ul class="rl">/); assert.match(f, /<ol class="rl-notes">/); assert.match(f, /noteOf\(r\.rates\.read/);
  assert.match(f, /localeCompare\(String\(b\.scheduledUtc\)\)/); assert.doesNotMatch(f, /r\.scheduledUtc\.slice\(0, 16\)/);
  assert.match(h, /\.rl li \{ display: grid;/);
});

test('The strategist\'s brief in paragraphs: one a section, Coming up one line an event (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(h, /briefHtml\(fc\.brief\)/); assert.doesNotMatch(h, /<p>' \+ esc\(fc\.brief \|\| ''\) \+ '<\/p>/);
  const f = h.slice(h.indexOf('function briefHtml'), h.indexOf('function renderDebate'));
  assert.match(f, /'Coming up', 'Honesty check', 'Move size'/); assert.match(f, /split\(\/;\\s\+\(\?=\[A-Z\]\{2,4\} \)\/\)/);
  const sb = new Function('esc', 'dIso', 'mdPlain', 'evName', f + '; return briefHtml;')((x) => String(x), (x) => x, (x) => x, (c, t) => c + ' ' + t);
  const out = sb('Macro strategist, Sun. Gold: 49% up. EUR/USD: 48% up. Coming up: EUR ECB Speaks Mon 7 Dec 13:30 UTC: mixed; gold usually moves ±1%; AUD Cash Rate Tue 8 Dec 03:30 UTC: hot. Honesty check: no edge.');
  assert.equal((out.match(/<li>/g) || []).length, 2); assert.match(out, /<p><b>Gold<\/b> 49% up\.<\/p>/); assert.match(out, /<b>Honesty check<\/b>/);
});

test('Dates read "3 Dec" across the council cards; times in en-GB (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.doesNotMatch(h, /toLocaleString\(\[\], \{/);
  const m = /var dIso = function \(t\) \{[^\n]*\n/.exec(h); assert.ok(m);
  const dIso = new Function(m[0] + 'return dIso;')();
  const Y = new Date().getUTCFullYear();
  assert.equal(dIso(`positions as of ${Y}-12-01`), 'positions as of 1 Dec'); assert.equal(dIso('2025-12-27 close'), '27 Dec 2025 close');
  for (const k of ['esc(mdPlain(dIso(c.obs)))', 'esc(dIso(c.asOf))', 'esc(mdPlain(dIso(t.macro)))', "' · for ' + dIso(fc.target", "'<li>' + dIso(x) + '</li>'", 't = dIso(String(t']) assert.ok(h.includes(k), k);
});

test('A pair of folded cards starts on one line, equal widths (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(h, /main \.sfold\[data-dfold\] \+ \.pair \{ margin-top: var\(--s4\); \}/);
  assert.match(h, /main \.pair > \.sfold\[data-dfold\], main \.pair > \.sfold\[data-dfold\] \+ \.sfold\[data-dfold\] \{ margin-top: 0; \}/);
  assert.match(h, /main \.pair:not\(:has\(> \.sfold\.open\)\):not\(:has\(> \.story\[hidden\]\)\) \{ grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\); align-items: stretch; \}/);
});

test('Daily report lines end at a whole sentence when one fits, not mid-phrase (6 Dec 2026)', async () => {
  const { clean } = await import('../council/daily-report.mjs');
  const t = 'Priced for the next prints (Kalshi): core CPI most likely +0.3% (39%), then +0.2% (35%); real GDP growth for Q4: the middle of the ladder is +2.8%. What traders pay on a prediction market: not a consensus survey and not a forecast of ours.';
  assert.equal(clean(t, 220), 'Priced for the next prints (Kalshi): core CPI most likely +0.3% (39%), then +0.2% (35%); real GDP growth for Q4: the middle of the ladder is +2.8%.');
  const w = clean('a shift between ' + 'word '.repeat(60), 120); assert.ok(w.endsWith('…') && !/\bwor…$/.test(w));
  assert.equal(clean('short line.'), 'short line.');
  assert.ok(fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8').includes("'<li>' + esc(mdPlain(dIso(deEnt(l))))"));
});

test('This week card: dates read "4 Dec", "your time" only when it differs from UTC (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.ok(h.includes('esc(dIso(lvFresh(L)))'));
  assert.ok(h.includes("(b.by ? ' by ' + esc(dIso(b.by)) : '')")); assert.ok(h.includes(", up to ' + esc(dIso(asOf))"));
  assert.doesNotMatch(h, /'<br><small>your time: ' \+ esc\(loc\((e|NX)\.at\)\) \+ '<\/small><\/p>'/);
  assert.ok(h.includes("(new Date(NX.at).getTimezoneOffset() === 0 ? '' : '<br><small>your time: '"));
});

test('Level labels drop "(= the 10-week average)" where room is short; the table keeps it (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const m = /var lvShort = function \(t\) \{[^\n]*\n/.exec(h); assert.ok(m);
  const lvShort = new Function(m[0] + 'return lvShort;')();
  assert.equal(lvShort('50-day average (= the 10-week average)'), '50-day average'); assert.equal(lvShort('20-day average'), '20-day average');
  assert.ok(h.includes("lt = function (l) { return esc(lvShort(l.label))")); assert.ok(h.includes("hyClaim(x.area === 'level' ? lvShort(x.text) : x.text)"));
  assert.equal((h.match(/lvShort\(/g) || []).length, 5);
});

test('Veteran channels give the observation room; Fails if is a list; the plan reads "11 Dec" (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.doesNotMatch(h, /\.ch td:first-child \{[^}]*white-space: nowrap/); assert.match(h, /\.ch td:first-child \{[^}]*width: 34%/);
  assert.ok(h.includes("h += '<h3>Fails if</h3><ul class=\"fails\">'"));
  assert.ok(h.includes("if (on) p.innerHTML = dIso(noPath(h)); else p.innerHTML = ''; t.setAttribute("));
});

test('Your read: no empty release column, no repository paths (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.ok(h.includes("var anyNx = r.rows.some(function (x) { return x.next; });"));
  assert.ok(h.includes("(anyNx ? '<th scope=\"col\">Next release, 24 h</th>' : '')"));
  assert.ok(h.includes("' · no release in the next 24 hours'"));
  const m = h.match(/var noPath = function \(t\) \{[^\n]*?\};/);
  assert.ok(m, 'noPath helper');
  const noPath = new Function(m[0] + ' return noPath;')();
  assert.equal(noPath('(research/edge/rulebook-stress C5: x)'), '(the rule book\u2019s stress study C5: x)');
  assert.equal(noPath('see research/edge/gold-carry/RESULT.md'), 'see the gold carry study');
  assert.equal(noPath('plain'), 'plain');
  const pb = fs.readFileSync(new URL('../council/playbook.mjs', import.meta.url), 'utf8');
  assert.ok(!pb.includes('(research/edge/rulebook-stress C5:'));
});

test('strategist brief: Coming up says a shared tail once, all-mixed effects in words (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const a = h.indexOf('  function briefHtml(t) {'), b = h.indexOf('  function renderDebate(v)', a);
  const esc = (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const briefHtml = new Function('esc', 'dIso', 'mdPlain', 'evName', h.slice(a, b) + ' return briefHtml;')(esc, (x) => x, (x) => x, (c, t) => c + ' ' + t);
  const out = briefHtml('Gold: flat. Coming up: AUD Cash Rate Tue 8 Dec 03:30 UTC: if hot, gold mixed, USD mixed, NQ mixed; gold usually moves ±1.66%; USD CPI Thu 10 Dec 13:30 UTC: if hot, gold down, USD up, NQ down; gold usually moves ±1.66%.');
  assert.equal((out.match(/gold usually moves/g) || []).length, 1);
  assert.ok(out.includes('<small>gold usually moves ±1.66% on each</small>'));
  assert.ok(out.includes('no clear lean for gold, the dollar or the Nasdaq'));
  assert.ok(out.includes('if hot, gold down, USD up, NQ down'));
  const diff = briefHtml('Coming up: AUD Cash Rate Tue 8 Dec: x; gold usually moves ±1%; USD CPI Thu 10 Dec: y; gold usually moves ±2%.');
  assert.equal((diff.match(/gold usually moves/g) || []).length, 2);
});

test('key insights card keeps its own height and stays in view on a wide screen (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.ok(h.includes('<article class="card" id="c-kins"><h2>Key insights today</h2>'));
  assert.equal((h.match(/id="c-kins"/g) || []).length, 1);
  assert.match(h, /@media \(min-width: 1101px\) \{ \.top3 > #c-kins \{ align-self: start; position: sticky; top: 116px; max-height: calc\(100vh - 128px\); overflow-y: auto;/);
});

test('no "repository" in what the Macro desk shows (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const shown = h.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '');
  const left = (shown.match(/[^\n]{0,40}repository[^\n]{0,40}/g) || []).filter((l) => !l.includes('release history for this event in the repository: no call.'));
  assert.deepEqual(left, []);
  assert.ok(h.includes('from past releases of the same kind where there are any.'));
  const pb = fs.readFileSync(new URL('../council/playbook.mjs', import.meta.url), 'utf8');
  assert.ok(pb.includes("'No past releases of this kind on record (a speech or a first-time event): no call.'"));
});

test('next release table: no empty Past column, no repository path in What to do (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.ok(h.includes('var anyHist = e.scenarios.some(function (r) { return r.history; });'));
  assert.ok(h.includes("(anyHist ? '<th>Past releases, this read</th>' : '')"));
  assert.ok(h.includes("'what to do · no past releases of this kind on record'"));
  assert.ok(h.includes("<td data-l=\"Do\">' + esc(noPath(r.action)) + '</td></tr>'"));
});

test('week ahead and the Why insights: no study slugs, file names or ISO dates (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const m = h.match(/  var noFile = function \(t\) \{[\s\S]*?\.replace\(\/\[;,\]\?\\s\*\\b\[\\w\\\/-\]\+\\\.json\\b\/g, ''\); \};/);
  assert.ok(m, 'noFile helper');
  const noFile = new Function(m[0] + ' return noFile;')();
  assert.equal(noFile('alone. (study: gold-release-quotes)'), 'alone. (the gold release quotes study)');
  assert.equal(noFile('as of 6 Dec · macro/forecast.json playbook'), 'as of 6 Dec · the strategist’s playbook');
  assert.equal(noFile('calendar (via the strategist); veteran-expectations.json'), 'calendar (via the strategist); the veteran’s captured expectations');
  assert.equal(noFile('read from council/snapshot.json'), 'read from');
  assert.ok(h.includes("var tidyText = function (root) {"));
  assert.ok(h.includes("u = dIso(noFile(noPath(t)));"));
  assert.ok(h.includes("renderAhead(wa); tidyText($('c-ahead'));"));
  assert.ok(h.includes("tidyText($('brief-ins'));"));
});

test('The detail: the sources, COT and ledger tabs get the same plain-text pass (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.ok(h.includes("renderCot(cot); ['tab-source', 'tab-cot', 'tab-ledger', 'c-brief'].forEach(function (id) { tidyText($(id)); }); renderPlan"));
  assert.equal((h.match(/ renderLedger\(v, L\);/g) || []).length, 1, 'the ledger is drawn once, before the pass');
});

test('What he expects: the base line counts the analogs (no "undefined"), the card gets the plain-text pass (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.ok(!h.includes("bs.k + ' of ' + bs.n"));
  assert.ok(h.includes("(num(bs.k) ? bs.k : num(bs.analog) ? Math.round(bs.analog * bs.n) : '?') + ' of ' + bs.n + ' analogs ('"));
  assert.ok(h.includes("' of all ' + (bs.allN ? bs.allN + ' ' : '') + 'weeks'"));
  assert.ok(h.includes("['tab-source', 'tab-cot', 'tab-ledger', 'c-brief'].forEach(function (id) { tidyText($(id)); });"));
  const num = (x) => typeof x === 'number' && isFinite(x);
  const k = (bs) => (num(bs.k) ? bs.k : num(bs.analog) ? Math.round(bs.analog * bs.n) : '?');
  assert.equal(k({ analog: 0.7, n: 20, all: 0.56 }), 14);
  assert.equal(k({ analog: 0, n: 20, all: 0.05 }), 0);
  assert.equal(k({ k: 3, analog: 0.15, n: 20 }), 3);
});

test('every drawn part gets the plain-text pass as it lands; ids, file names and [data-raw] kept (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.ok(h.includes('new MutationObserver(function (ms) {'));
  assert.ok(h.includes("p.closest('[data-raw], script, style, textarea, input')"));
  assert.ok(h.includes('id="res-list" data-raw') && h.includes('id="tab-library" role="tabpanel" data-raw'));
  const m = /noFile\(noPath\(t\)\)\.replace\((\/.*?\/g), function \(m, a, d\) \{ return a \+ dIso\(d\); \}\)/.exec(h); assert.ok(m, 'no lookbehind: a Safari before 16.4 drops the script');
  const tidy = (t) => t.replace(new Function('return ' + m[1])(), (x, a, d) => a + '<' + d + '>');
  assert.equal(tidy('Swing high 2026-10-28'), 'Swing high <2026-10-28>'); assert.equal(tidy('2026-10-28 2026-10-29, 2026-10-30'), '<2026-10-28> <2026-10-29>, <2026-10-30>');
  assert.equal(tidy('xau-4w-2026-12-05'), 'xau-4w-2026-12-05');
  assert.equal(tidy('gold-market-brief-2026-11-07.md'), 'gold-market-brief-2026-11-07.md');
});

test('every Brier score says in words how it stands (6 Dec 2026)', () => {
  const h = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const m = h.match(/  var brierSays = function \(b, base\) \{[\s\S]*?\+ '\)'; \};/);
  assert.ok(m, 'brierSays helper');
  const f = new Function(m[0] + ' return brierSays;')();
  assert.equal(f(0.2663), ' (worse than a coin flip)');
  assert.equal(f(0.2461), ' (no better than a coin flip)');
  assert.equal(f(0.18), ' (better than a coin flip)');
  assert.equal(f('0.3204', '0.3204'), ' (no better than the base rate)');
  assert.equal(f(0.30, 0.33), ' (better than the base rate)');
  assert.equal(f(null), '');
  for (const k of ['brierSays(b.record.brier)', 'brierSays(v.ledger.brier, v.ledger.brierBase)', 'brierSays(lg.brier, lg.brierBase)', 'brierSays(v.eventsRecord.brier)', 'brierSays(c.brier, c.brierBase)']) assert.ok(h.includes(k), k);
});

test('Macro desk: the hypothesis card has no record id and says its confidence in words (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.ok(page.includes("v.card[k] == null || k === 'forecastId' ? ''"), 'the record id row is left out');
  const f = page.match(/function cardConf[\s\S]*?No base rate\.'\); }/); assert.ok(f, 'cardConf is on the page');
  const cardConf = new Function(f[0] + '; return cardConf;')();
  assert.equal(cardConf('none; 1 of 8 channels unobserved (official); base rate 57% up over 20 days (2016-12-09..2026-12-04, n 2573)'),
    'None. 1 of 8 channels has no reading (official). Base rate: gold was higher 20 days later 57% of the time (2016-12-09 to 2026-12-04, 2,573 days).');
  assert.equal(cardConf('medium; 2 of 8 channels unobserved (official, flows); base rate n/a'), 'Medium. 2 of 8 channels have no reading (official, flows). No base rate.');
  assert.equal(cardConf('something else'), 'something else', 'an unknown shape is shown as it is');
});

test('Macro desk: an event with little direct effect on gold does not lead What to do or Next release (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const f = page.match(/var minorGold = function \(x\) \{[^\n]*?\}, GL_EVENT = null;/); assert.ok(f, 'minorGold is on the page');
  const minorGold = new Function(f[0].replace(', GL_EVENT = null;', ';') + ' return minorGold;')();
  assert.equal(minorGold({ scenarios: [{ gold: 'Little direct effect (strategist: n/a)' }, { gold: 'Little; the prevailing trend resumes' }] }), true);
  assert.equal(minorGold({ scenarios: [{ gold: 'Lower' }, { gold: 'Little; the prevailing trend resumes' }] }), false);
  assert.equal(minorGold({}), false); assert.equal(minorGold(null), false);
  assert.ok(page.includes("var Emin = E && hE <= 24 && minorGold(E) && e && e.title !== E.title;"));
  assert.ok(page.includes("': little direct effect on gold.'"));
  assert.ok(page.includes('None of the releases in the next 72 hours moves gold directly. The week\\\'s event is <b>'));
});

test('Your read: a price on the level is "On … now", the record line reads plainly, one row a price (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.ok(page.includes("if (Math.abs(pc(px, L)) < 0.05) return { ok: null, text: 'On ' + f(L) + ' now: the next close decides' };"));
  assert.ok(page.includes("r.track.scored + ' calls scored; calibration needs ' + r.track.need") && !page.includes("' scored calls calibration needs'"));
  const f = page.match(/function plMerge\(list\) \{[\s\S]*?return out; \}/); assert.ok(f);
  const plMerge = new Function(f[0] + ' return plMerge;')();
  const m = plMerge([{ price: 3427.2, label: 'November low', why: 'Last month.' }, { price: 3954, label: '50-day average' }, { price: 3426.8, label: '13-week low', why: 'The quarter.' }]);
  assert.equal(m.length, 2); assert.equal(m[0].label, 'November low = 13-week low'); assert.equal(m[0].why, 'Last month. The quarter.');
});

test('the veteran\'s channel table says each lean in words; "1 forecast resolved" (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.ok(page.includes("(c.lean == null ? 'no reading' : c.lean > 0 ? '▲ for gold' : c.lean < 0 ? '▼ against' : 'flat')"));
  assert.ok(page.includes(".ch td:last-child, .ch th:last-child { width: 1%; white-space: nowrap;"));
  assert.ok(page.includes("(+v.ledger.resolved === 1 ? ' forecast' : ' forecasts') + ' resolved'"));
});

test('Next release: the "none moves gold directly" note comes first, so a folded card shows it (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(page, /\$\('nx-take'\)\.innerHTML = \(nxMin \? '<span class="nx-minor">None of the releases/);
});

test('the forecast ledger in words: a dollar price, that day\'s close, the error score named (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const f = page.match(/function ledDesc\(t\) \{[\s\S]*?\}\);? \}/); assert.ok(f);
  const ledDesc = new Function(f[0] + ' return ledDesc;')();
  assert.equal(ledDesc('The daily close 20 trading days after 4 Dec is above 3794.59 (the close of 4 Dec)'), 'Gold\u2019s close 20 trading days after 4 Dec is above $3,795 (that day\u2019s close)');
  assert.equal(ledDesc(null), '');
  assert.match(page, /Error score \(Brier, 0 is perfect, lower is better\)/);
  assert.match(page, /for the Gold Macro Score alone/);
  assert.doesNotMatch(page, /score rule ' \+ lg\.brierScore/);
});

test('the veteran library\'s own lines: plain date, no code path, tests in words (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const d = page.match(/var dIso = function[^\n]*/)[0], a = page.match(/function libLine\(t\) \{[^\n]*/)[0], b = page.match(/function libSub\(I\) \{[^\n]*\n[^\n]*/)[0];
  const [libLine, libSub] = new Function('var num = function (x) { return typeof x === "number" && isFinite(x); };' + d + a + b + ' return [libLine, libSub];')();
  assert.equal(libLine('The veteran now uses these ledgers (council/news-context.mjs): beside each'), 'The veteran now uses these ledgers: beside each');
  assert.equal(libLine('2026-11-17, 09:00').slice(0, 6), '17 Nov');
  assert.match(libSub({ version: '1.8', prepared: '2026-11-17', docs: [1, 2], validation: { tests: { passed: 12, tests: 12 } } }), /^the owner’s research batch, revision 1\.8 · prepared 17 Nov( 2026)? · 2 files · its own tests: 12 of 12 pass$/);
  assert.doesNotMatch(page, /'gptmacro_v\.1 revision '/);
});

test('the folded Next release card says only the "none moves gold" sentence when there is one (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(page, /var nxm = \$\('nx-take'\) && \$\('nx-take'\)\.querySelector\('\.nx-minor'\);/);
  assert.match(page, /'s-next': nxm \? takeOf\(nxm\) : takeOf\('nx-take'\)/);
});

test('the Red folder study\'s folded line names the soonest release of any kind (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const f = page.match(/function rfSoonest\(R, now\) \{[^\n]*/)[0], rfSoonest = new Function(f + ' return rfSoonest;')();
  const now = Date.parse('2026-12-06T15:00:00Z'), R = { types: ['cpi', 'fomc', 'nfp'], study: { cpi: { next: { at: '2026-12-10T13:30:00Z' } }, fomc: { next: { at: '2026-12-09T19:00:00Z' } }, nfp: { next: null } } };
  assert.equal(rfSoonest(R, now), 'fomc');
  assert.equal(rfSoonest({ types: ['nfp'], study: { nfp: {} } }, now), null);
  assert.match(page, /RFK = soon \|\| types\[0\]/);
});

test('the calibration line and a speech\'s cases in words (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const a = page.match(/function calWords\(cal\) \{[\s\S]*?calibrated: his chances are used as computed\.'; \}/)[0], b = page.match(/function caseWhen\(when, noNum\) \{[^\n]*/)[0];
  const [calWords, caseWhen] = new Function('var NA = "n/a", num = function (x) { return typeof x === "number" && isFinite(x); };' + a + b + ' return [calWords, caseWhen];')();
  assert.equal(calWords({ status: 'active', state: 'widening', k: 1.248 }), 'His record so far is underconfident, so his chances are moved further from the base rate (factor 1.25).');
  assert.match(calWords({ status: 'waiting', n: 12, need: { scored: 30 } }), /until 30 calls are scored \(12 so far\)/);
  assert.equal(calWords(null), '');
  assert.equal(caseWhen('above consensus', true), 'hawkish tone');
  assert.equal(caseWhen('above consensus', false), 'above consensus');
  assert.doesNotMatch(page, /'Self-calibration: '/);
});

test('the morning report keeps each section in one column on a laptop (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(page, /:is\(#dr-body, #dr-more-b\) \.dr-sec \{ break-inside: avoid; \}/);
});

test('the ladder fits a level name: the aside goes first, then a whole-word end (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const f = page.match(/function ldFit\(t, n\) \{[^\n]*\n[^\n]*/)[0], ldFit = new Function(f + ' return ldFit;')();
  assert.equal(ldFit('50-day average (= the 10-week average)', 30), '50-day average');
  assert.equal(ldFit('Last week\'s high', 30), 'Last week\'s high');
  assert.equal(ldFit('Month call: 60% range high (1 Jan 2027)', 22), 'Month call: 60% range…');
  assert.ok(!/\w…$/.test(ldFit('Swing high of the twenty-eighth of October', 20)) || /\s/.test(ldFit('Swing high of the twenty-eighth of October', 20)));
});

test('your research names a document by title and date, never by file name (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const pick = (re) => page.match(re)[0];
  const src = [pick(/var dIso = function[^\n]*/), pick(/var RES_AC = [^\n]*/), pick(/function resDoc\(t\) \{[^\n]*\n[^\n]*\n[^\n]*/), pick(/var resYm = [^\n]*/)].join('\n');
  const { resDoc, resYm } = new Function(src + ' return { resDoc: resDoc, resYm: resYm };')();
  assert.match(resDoc('gold-market-brief-2026-11-07.md'), /^your gold market brief of 7 Nov( 2026)?$/);
  assert.match(resDoc('nyfed-survey-source-contract-2026-11-09.json'), /^your NY Fed survey source contract of 9 Nov/);
  assert.equal(resDoc('china-local-fiscal-pulse-2026-09.md'), 'your China local fiscal pulse of Sep 2026');
  assert.equal(resDoc('your macro rule book (blow-off veto)'), 'your macro rule book (blow-off veto)');
  assert.equal(resYm('Survey of Market Expectations, 2026-09, n 61'), 'Survey of Market Expectations, Sep 2026, n 61');
  assert.equal(resYm('Record 2007-26; 2022-24'), 'Record 2007-26; 2022-24');
  assert.match(page, /<summary>' \+ esc\(resT\(x\.text\)\)/);
  assert.doesNotMatch(page, /Source: ' \+ esc\(x\.doc\)/);
});

test('the release table: real minus signs, "on consensus", and no wall of n/a in the minutes column (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const a = page.indexOf('var rfN = function'), b = page.indexOf('// 6 Dec 2026: gold\'s move on every past release day');
  const { rfN, rfMove, rfVal, rfSur } = new Function('var NA = "n/a";' + page.slice(a, b) + ' return { rfN: rfN, rfMove: rfMove, rfVal: rfVal, rfSur: rfSur };')();
  assert.equal(rfN(-0.24), '−0.24');
  assert.match(rfMove(-0.24), /▼ −0\.24%/);
  assert.equal(rfVal({ unit: 'k' }, -12), '−12k');
  assert.equal(rfSur({ surprise: 0, unit: '%' }), '<small>on consensus</small>');
  assert.equal(rfSur({ surprise: -12, unit: 'k' }), '<small>vs consensus −12k</small>');
  assert.match(page, /'<small class="rf-nd">no minute data<\/small>'/);
  assert.match(page, /Error score \(Brier, 0 is perfect\) ' \+ \(\+R\.brier\)\.toFixed\(2\) \+ brierSays\(R\.brier\)/);
});

test('the library document never scrolls sideways on a phone: inline code wraps, a wide table scrolls alone (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(page, /\.vlib-doc :not\(pre\) > code \{ overflow-wrap: anywhere;/);
  assert.match(page, /@media \(max-width: 640px\) \{ \.vlib-doc table \{ display: block; overflow-x: auto; \} \}/);
});

test('the release table says "none on file" for a missing consensus, not n/a (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(page, /<span class="rf-nd" title="No consensus on file for this release">none on file<\/span>/);
  assert.doesNotMatch(page, /esc\(f\.exp \|\| \(f\.model != null \? f\.model \+ '% \(model\)' : NA\)\)/);
});

test('the market pulse: VIX change in points, "in 20 sessions", spoken date in words (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(page, /: dv\.toFixed\(1\) \+ ' pts';/);
  assert.match(page, /' <small>in 20 sessions<\/small><\/span>'/);
  assert.match(page, /' over 20 sessions, as of ' \+ dIso\(last\.d\)\)/);
});

test('the sticky section bar sits on a solid surface, not the see-through track (6 Dec 2026)', () => {
  const css = fs.readFileSync(new URL('../assets/soft.css', import.meta.url), 'utf8');
  const a = css.indexOf('html:root body :is(.hdr-sw, nav.toc) { background-color'), b = css.indexOf('html:root body nav.toc { background-color: color-mix(in srgb, var(--au-ink) 5%, var(--au-solid)) !important; }');
  assert.ok(a > 0 && b > a, 'the solid rule comes after the shared track rule');
});

test('a speech\'s cases read as a tone: "If it sounds… Hawkish / As expected / Dovish", the policy path (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(page, /id="nx-sc-h">If it prints…/);
  assert.match(page, /\{ Hot: 'Hawkish', 'In line': 'As expected', Cool: 'Dovish' \}\[r\.name\]/);
  assert.match(page, /ifW = noNum \? 'If it sounds' : 'If it prints'/);
  assert.match(page, /<th>' \+ ifW \+ '<\/th><th>' \+ \(noNum \? 'Policy path' : 'Fed path'\) \+ '<\/th>/);
});

test('the section bar marks the section being read, in the bar\'s order; plain wording in Your read (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /seen\[e\.target\.id\] = e\.isIntersecting/);
  assert.match(page, /line = Math\.max\(150, innerHeight \* 0\.45\); document\.querySelectorAll\('#toc a'\)\.forEach/);
  assert.match(page, /if \(window\.mdSpy\) requestAnimationFrame\(window\.mdSpy\);/);
  assert.match(page, /x\.volRatio\.toFixed\(1\) \+ '\\u00D7 usual<\/small>'/);
  assert.match(page, /\[ups \? 'up on ' \+ ups : '', dns \? 'down on ' \+ dns : ''\]\.filter\(Boolean\)\.join\(' and '\)/);
});

test('the strategist\'s lines read in the page\'s words: a real minus sign, "no macro edge" for AUCTION, Brier to two decimals (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const a = page.indexOf('var mdPlain = '), b = page.indexOf('\n  var gsLab', a);
  assert.ok(a > 0 && b > a, 'mdPlain is defined');
  const mdPlain = new Function('return ' + page.slice(a + 'var mdPlain = '.length, b).trim().replace(/;$/, ''))();
  assert.equal(mdPlain('Gold Macro Score -1.09 → AUCTION (no macro edge) (real yield 4w z -1.46'), 'Gold Macro Score −1.09 → no macro edge (real yields over 4 weeks 1.46 standard deviations on the rising side of usual (against gold)');
  assert.equal(mdPlain('Gold Macro Score −1.10 (AUCTION)'), 'Gold Macro Score −1.10 (no macro edge)');
  assert.equal(mdPlain('2020-21 range, USD/JPY'), '2020-21 range, USD/JPY');
  assert.match(page, /var brN = function \(b\) \{ b = \+b; return isFinite\(b\) \? b\.toFixed\(2\) : 'n\/a'; \};/);
  assert.doesNotMatch(page, /'(?:, |· |<p>)Brier ' \+/);
  assert.match(page, /esc\(gsLab\(vd\.bias\)\)/);
  assert.equal((page.match(/esc\(gsLab\(gs\.label\)\)/g) || []).length, 3);
});

test('the score\'s inputs read in words, not "4w z" (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const a = page.indexOf('var mdPlain = '), b = page.indexOf('\n  var gsLab', a);
  const mdPlain = new Function('return ' + page.slice(a + 'var mdPlain = '.length, b).trim().replace(/;$/, ''))();
  assert.equal(mdPlain('(real yield 4w z -1.46, DXY 4w z -1.19, 2Y 13w z -1.06, curve 13w z -0.63; 6-week'),
    '(real yields over 4 weeks 1.46 standard deviations on the rising side of usual (against gold), the dollar over 4 weeks 1.19 standard deviations on the rising side of usual (against gold), the 2-year yield over 13 weeks 1.06 standard deviations on the rising side of usual (against gold), the yield curve over 13 weeks 0.63 standard deviations on the flattening side of usual (against gold); 6-week');
  assert.equal(mdPlain('no macro edge; next-day P(up) 49%'), 'no macro edge; chance of a higher close the next day 49%');
  assert.doesNotMatch(page, /' · real yield 4w z '/);
  assert.match(page, /esc\(mdPlain\('real yield 4w z ' \+ sg\(gs\.z\.ry4w\)/);
});

test('the veteran\'s channel votes and the next-day chance in words (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const a = page.indexOf('var mdPlain = '), b = page.indexOf('\n  var gsLab', a);
  const mdPlain = new Function('return ' + page.slice(a + 'var mdPlain = '.length, b).trim().replace(/;$/, ''))();
  assert.equal(mdPlain('10Y TIPS 2.95%, rising (vote down); score z (4-week fall) -1.46'), '10Y TIPS 2.95%, rising (counts against gold); in the score, its 4-week change sits 1.46 standard deviations on the rising side of usual, which counts against gold');
  assert.equal(mdPlain('x (vote up)'), 'x (counts for gold)');
  assert.equal(mdPlain('base rate 53%; macro tilt down 5 pts)'), 'base rate 53%; macro tilt down 5 points)');
  assert.equal(mdPlain('macro tilt up 1 pt.'), 'macro tilt up 1 point.');
  assert.match(page, /<span>Chance up<\/span>/);
  assert.match(page, /<b>Ledger:<\/b> chance gold is higher in 20 trading days /);
});

test('positioning reads "10th percentile", with what it means on hover (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const a = page.indexOf('var mdPlain = '), b = page.indexOf('\n  var gsLab', a);
  const mdPlain = new Function('return ' + page.slice(a + 'var mdPlain = '.length, b).trim().replace(/;$/, ''))();
  assert.equal(mdPlain('92k net, 10th pct, week of 1 Dec'), '92k net, 10th percentile, week of 1 Dec');
  assert.doesNotMatch(page, /plOrd\(x\.cot\.pct\) \+ ' pct'/);
  assert.match(page, /plOrd\(x\.cot\.pct\) \+ ' percentile<\/span>'/);
  assert.match(page, /0 is the most short, 100 the most long/);
  assert.match(page, /ord\(m\.pct\) \+ ' percentile<\/b>/);
});

test('the channel table\'s shorthands (HY OAS, SOFR−EFFR, 10Y−3M, TIPS…) carry their meaning in an abbr (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(page, /'<\/td><td>' \+ mdAbbr\(esc\(mdPlain\(dIso\(c\.obs\)\)\)\)/);
  const a = page.indexOf('  var MD_AB = '), b = page.indexOf('\n  var brN', a);
  const mdAbbr = new Function(page.slice(a, b) + '; return mdAbbr;')();
  assert.equal(mdAbbr('HY OAS 3.48%'), '<abbr title="high-yield bond spread over Treasuries: wider means more credit stress">HY OAS</abbr> 3.48%');
  assert.match(mdAbbr('10Y TIPS 2.95% · 10Y−3M 0.67% · SOFR−EFFR 4 bp'), /<abbr title="inflation-protected[^"]*">TIPS<\/abbr>.*<abbr title="10-year yield minus[^"]*">10Y−3M<\/abbr>.*<abbr title="overnight repo[^"]*">SOFR−EFFR<\/abbr>/);
  assert.match(page, /abbr\[title\] \{ text-decoration: underline dotted;/);
});

test('no heading level is skipped under a section\'s h2: the h4s read as level 3 (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(page, /<h4 class="vz-h" role="heading" aria-level="3" id="nx-sc-h">If it prints…/);
  assert.match(page, /'<h4 role="heading" aria-level="3">Market by market <small>/);
  assert.match(page, /'<div class="dr-sec"><h4 role="heading" aria-level="3">' \+ esc\(deEnt\(s\.h\)\)/);
});

test('the US rate decision reads "Fed decision" outside the calendar list, as the Red folder card names it (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const a = page.indexOf('var mdPlain = '), b = page.indexOf('\n  var gsLab', a);
  const mdPlain = new Function('return ' + page.slice(a + 'var mdPlain = '.length, b).trim().replace(/;$/, ''))();
  assert.equal(mdPlain('USD Federal Funds Rate on Wed, 09 Dec is the week\'s pivot'), 'The Fed decision on Wed 9 Dec is the week\'s pivot');
  assert.equal(mdPlain('Mark USD Federal Funds Rate, Wed 9 Dec'), 'Mark the Fed decision, Wed 9 Dec');
  assert.equal(mdPlain('USD FOMC Member Waller Speaks'), 'FOMC Member Waller speaks');
  const e = page.indexOf('  var evName = '), f = page.indexOf('\n  var ', e + 10);   // evName spans several lines since round 73
  const evName = new Function(page.slice(e, f) + '\n return evName;')();
  assert.equal(evName('USD', 'FOMC Statement'), 'Fed decision');
  assert.equal(evName('EUR', 'CPI Flash Estimate y/y'), 'EUR CPI Flash Estimate y/y');
  assert.match(page, /The week\\'s event is <b>' \+ esc\(evName\(GL_EVENT\.country, GL_EVENT\.title\)\)/);
  assert.match(page, /evName\(big\.r\.country, big\.r\.title\)/);
});

test('the strategist\'s honesty check reads in words: a replay of known data, an error score, a timing test (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const a = page.indexOf('var mdPlain = '), b = page.indexOf('\n  var gsLab', a);
  const mdPlain = new Function('return ' + page.slice(a + 13, b).trim().replace(/;$/, ''))();
  const t = mdPlain('on the 880-day walk-forward replay the gold calls hit 53% against a 54% base rate (Brier 0.249 vs 0.25 for a coin flip, Pesaran-Timmermann 0.64): no proven edge');
  assert.equal(t, 'on 880 days of replay that use only what was known each day, the gold calls hit 53% against a 54% base rate (error score 0.249, 0 is perfect, against 0.25 for a coin flip; timing test 0.64, where above 1.96 would mean real skill): no proven edge');
  assert.doesNotMatch(t, /Brier|Pesaran|walk-forward/);
  assert.match(mdPlain('rate (Brier 0.26 vs 0.25 for a coin flip, Pesaran-Timmermann -1.2)'), /timing test −1\.2,/);
  assert.equal(mdPlain('rate (Brier 0.26 vs 0.25 for a coin flip, Pesaran-Timmermann n/a)'), 'rate (error score 0.26, 0 is perfect, against 0.25 for a coin flip)');
});

test('the veteran\'s shock clues read in words, in the fingerprint, the debate and the hypothesis card (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const a = page.indexOf('var mdPlain = '), b = page.indexOf('\n  var gsLab', a);
  const mdPlain = new Function('return ' + page.slice(a + 13, b).trim().replace(/;$/, ''))();
  assert.equal(mdPlain('clues: 10Y real +22 bp, HY -29 bp, VIX -8.3 on the week'), 'clues: the 10-year real yield +22 bp, high-yield bond spreads −29 bp, the VIX −8.3 points on the week');
  assert.equal(mdPlain('2Y +25 bp · curve -3 bp · 10Y breakeven -4 bp'), 'the 2-year yield +25 bp · the yield curve −3 bp · the 10-year breakeven −4 bp');
  assert.equal(mdPlain('2Y 4.86%, +25 bp on the week'), '2Y 4.86%, +25 bp on the week');   // levels in the channel table keep their abbreviation
  assert.match(page, /esc\(mdPlain\(dIso\(v\.shock\.clues\.join\(' · '\)\)\)\)/);
  assert.match(page, /\(k === 'confidence' \? cardConf : gsLab\)\(v\.card\[k\]\)/);
});

test('a prediction market\'s outcome label reads in one wording on the Week ahead (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const a = page.indexOf('var mdOdds = '), b = page.indexOf('\n  var brN', a);
  const mdOdds = new Function('return ' + page.slice(a + 12, b).replace(/\n\s*\/\/[^\n]*/g, '').trim().replace(/;$/, ''))();
  assert.equal(mdOdds('Hike 25bps'), 'A 25 bp hike');
  assert.equal(mdOdds('25 bps increase'), 'A 25 bp hike');
  assert.equal(mdOdds('Hike >25bps'), 'A hike of more than 25 bp');
  assert.equal(mdOdds('50+ bps decrease'), 'A cut of 50 bp or more');
  assert.equal(mdOdds('Fed maintains rate'), 'No change');
  assert.equal(mdOdds('Something else'), 'Something else');
  assert.match(page, /esc\(mdOdds\(m\.label\)\)/);
});

test('the veteran\'s chances say what their second number is: a usual week, a usual day, what his chances implied (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(page, /'% in a usual week\)<\/small>'/);
  assert.match(page, /'% on a usual day\.'/);
  assert.equal((page.match(/his chances implied/g) || []).length, 3);
  assert.doesNotMatch(page, /'% base'|' came true<\/b> vs '|' came true vs '/);
});

test('the This week card names the Fed decision as the rest of the page does; the calendar lists keep their own titles (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(page, /\$\('g-sent'\)\.textContent = mdPlain\(s\.sentence\)/);
  assert.match(page, /<div class="hero">' \+ esc\(evName\(e\.country, e\.title\)\)/);
  assert.match(page, /<div class="hero">' \+ esc\(evName\(NX\.country, NX\.title\)\)/);
  assert.match(page, /act\.push\('Mark ' \+ \(evName\(e\.country, e\.title\) === 'Fed decision' \? 'the ' : ''\) \+ '<b>' \+ esc\(evName\(e\.country, e\.title\)\)/);   // "Mark the Fed decision"
  assert.match(page, /esc\(evName\(r\.country, r\.title, 1\)\) \+ '<\/b> · ' \+ esc\(utcWhen\(iso\)\)/);   // the day-by-day calendar keeps the calendar's title (round 75)
});

test('an event that names its central bank reads without the currency in front, and a speech "speaks" (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const a = page.indexOf('var evName = '), b = page.indexOf('\n  var ', a + 10);
  const evName = new Function('return ' + page.slice(a + 13, b).replace(/\n\s*\/\/[^\n]*/g, '').trim().replace(/;$/, ''))();
  assert.equal(evName('EUR', 'ECB President-Designate Hernandez de Cos Speaks'), 'ECB President-Designate Hernandez de Cos speaks');
  assert.equal(evName('GBP', 'BOE Gov Bailey Speaks'), 'BOE Gov Bailey speaks');
  assert.equal(evName('USD', 'FOMC Member Waller Speaks'), 'FOMC Member Waller speaks');
  assert.equal(evName('USD', 'Federal Funds Rate'), 'Fed decision');
  assert.equal(evName('USD', 'CPI m/m'), 'USD CPI m/m');
  assert.equal(evName('EUR', 'German Ifo Business Climate'), 'EUR German Ifo Business Climate');
});

test('What to do, the plan table and the market card name a central bank\'s event the short way (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(page, /' h'\) \+ ': little direct effect on gold\.'/);
  assert.match(page, /'<h4>Next release: ' \+ esc\(evName\(r\.release\.country, r\.release\.title\)\)/);
  assert.match(page, /plChip\('caution', 'Watch'\)\) \+ ' ' \+ esc\(evName\(x\.next\.country, x\.next\.title\)\)/);
});

test('the bias says "usually 57%" instead of "base 57%" (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const a = page.indexOf('var mdPlain = '), b = page.indexOf('\n  var gsLab', a);
  const mdPlain = new Function('return ' + page.slice(a + 13, b).trim().replace(/;$/, ''))();
  assert.equal(mdPlain('This week: no macro edge for gold, neutral (55% chance it is higher by 1 Jan, base 57%).'), 'This week: no macro edge for gold, neutral (55% chance it is higher by 1 Jan; usually 57%).');
  assert.match(page, /usually <b>' \+ pct\(b\.base\) \+ '<\/b><\/span><\/p>'/);
  assert.doesNotMatch(page, /' · base <b>'/);
});

test('calendar lists shorten a central bank\'s event too, but keep the calendar\'s own titles (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const e = page.indexOf('  var evName = '), f = page.indexOf('\n  var ', e + 10);
  const evName = new Function(page.slice(e, f) + '\n return evName;')();
  assert.equal(evName('EUR', 'ECB President-Designate Hernandez de Cos Speaks', 1), 'ECB President-Designate Hernandez de Cos speaks');
  assert.equal(evName('USD', 'FOMC Statement', 1), 'FOMC Statement');
  assert.equal(evName('USD', 'Federal Funds Rate', 1), 'USD Federal Funds Rate');
  assert.equal(evName('USD', 'CPI y/y (Nov)', 1), 'USD CPI y/y (Nov)');
  assert.equal(evName('USD', 'CPI y/y (Nov)'), 'USD CPI y/y');
  assert.match(page, /esc\(evName\(y\.country, y\.title, 1\)\)/);
  assert.match(page, /esc\(evName\(e\.country, e\.title, 1\)\) \+ ' <span class="d">'/);
  assert.match(page, /<span><b>' \+ esc\(evName\(e\.country, e\.title, 1\)\) \+ '<\/b>'/);
  const a = page.indexOf('var mdPlain = '), b = page.indexOf('\n  var gsLab', a);
  const mdPlain = new Function('return ' + page.slice(a + 13, b).trim().replace(/;$/, ''))();
  assert.equal(mdPlain('After ECB President Speaks'), 'After ECB President speaks');
  assert.equal(mdPlain('an event day (EUR ECB President speaks)'), 'an event day (ECB President speaks)');
  assert.equal(mdPlain('USD CPI y/y'), 'USD CPI y/y');
  assert.match(page, /var what = t \? evName\(t\.country, /);
  assert.match(page, /esc\(cc \? evName\(cc\[1\], cc\[2\], 1\) : c\[1\]\)/);
  assert.match(page, /Event within 72 h <b>' \+ esc\(evName\(vd\.eventWithin72h\.country, vd\.eventWithin72h\.title, 1\)\)/);
  assert.match(page, /'Next release: ' \+ \(typeof evName === 'function' \? evName\(r\.release\.country, r\.release\.title\)/);
});

test('COT study lines in words: no FAIL, H4-1w, IC or IS / OOS shorthand (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const a = page.indexOf('  var COT_H = '), b = page.indexOf('\n  var ', page.indexOf('  var cotPlain', a) + 5);
  const cotPlain = new Function(page.slice(a, b) + '\n return cotPlain;')();
  const h = 'FAIL: no pooled positioning signal (crowding, flow or extremes) passed in and out of sample at 1 or 4 weeks; single-market cells that passed: GBP/USD (H4-1w); AUD/USD (H4-4w). Gold 3-year crowding 4-week IC -0.199 in sample, 0.325 out of sample (prior +0.01).';
  const o = cotPlain(h);
  assert.doesNotMatch(o, /FAIL|H4-|\bIC\b|in sample|out of sample|-0\./, o);
  assert.match(o, /^Failed: no positioning rule across all the markets together/); assert.match(o, /GBP\/USD \(extremes, 1-week\)/);
  assert.match(o, /a rank correlation of −0\.199 on the years it was fitted on and 0\.325 on the unseen years \(0 is none; the earlier estimate was \+0\.01\)/);
  assert.equal(cotPlain('IS 2020-23, OOS 2024-2026'), 'fitted on 2020-23, checked on unseen 2024-2026');
  assert.match(page, /esc\(cotPlain\(S\.headline\)\)/); assert.match(page, /esc\(cotPlain\(S\.window\)\)/);
});

test('each market\'s COT edge line in words, from the same cotPlain (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const a = page.indexOf('  var COT_H = '), b = page.indexOf('\n  var ', page.indexOf('  var cotPlain', a) + 5);
  const cotPlain = new Function(page.slice(a, b) + '\n return cotPlain;')();
  assert.equal(cotPlain('edge: none (pre-registered test IS 2020-23, OOS 2024-2026: nothing passed in and out of sample)'),
    'edge: none (no rule of the pre-registered test held on both the years it was fitted on, 2020-23, and the unseen years, 2024-2026)');
  assert.equal(cotPlain('edge: tested (extreme 90/10 of 3 years (contrarian), 1w: OOS 35 cases, 57% right, 0.1% a case)'),
    'edge: tested (extreme 90/10 of 3 years (contrarian), 1-week: on the unseen years 35 cases, 57% right, 0.1% a case)');
  assert.equal(cotPlain('edge: tested (3-year crowding, 4w: OOS IC -0.21 (t 2.3, 120 weeks))'),
    'edge: tested (3-year crowding, 4-week: on the unseen years a rank correlation of -0.21 over 120 weeks (t 2.3))');
  assert.match(page, /t = cotPlain\(t\);\n    return \{ st: st, short: short/);
});

test('the scoreboard and the discussion say "test score" and the score\'s record in words (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const a = page.indexOf('var mdPlain = '), b = page.indexOf('\n  var gsLab', a);
  const mdPlain = new Function('return ' + page.slice(a + 13, b).trim().replace(/;$/, ''))();
  assert.match(mdPlain('The score is the only directional engine that passed a 20-year test (IC +0.15, > +0.25 up 69%); the tally'),
    /\(a rank correlation of \+0\.15 with the next 4 weeks; above \+0\.25, gold was higher 4 weeks later 69% of the time\)/);
  assert.match(page, /esc\(mdPlain\(dIso\(t\.why\)\)\)/);
  assert.match(page, /', test score ' \+ \(\+x\.t\)/); assert.match(page, /a test score of 3 or more, on at least 30 cases/);
  assert.doesNotMatch(page, /needs t ≥ 3|\(t ≥ 3, n ≥ 30\) and to beat/);
});

test('the sources tab\'s driver list: shorthands explained on hover, numbers through mdPlain (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(page, /mdAbbr\(esc\(r\.src\)\) \+ ':<\/b> ' \+ mdAbbr\(esc\(mdPlain\(r\.read\)\)\) \+ ' → <b>' \+ esc\(mdPlain\(r\.says\)\)/);
  assert.match(page, /\['DXY', 'the US dollar index against six major currencies'\]/); assert.match(page, /\['H\.4\.1', /);
});

test('the CPI-day rates study in words on the release notes (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const a = page.indexOf('var mdPlain = '), b = page.indexOf('\n  var gsLab', a);
  const mdPlain = new Function('return ' + page.slice(a + 13, b).trim().replace(/;$/, ''))();
  assert.equal(mdPlain('10Y TIPS moved 7 bp on the release day (at or above the typical CPI day). On 2022-24 CPI days the 10Y real yield moved 6.11 bp on average (absolute) vs 4.06 bp on matched days; 20 of 36 events above their controls. A daily association.'),
    'The 10-year real yield (TIPS) moved 7 bp on the release day (at or above the typical CPI day). On 2022-24 CPI days the 10-year real yield moved 6.11 bp on average, up or down, against 4.06 bp on comparable days without the release; 20 of the 36 release days moved more than their comparison days. A daily association.');
  assert.match(page, /esc\(mdPlain\(n\.t\.replace\(\/\^pending the print/);
});

test('What changed: a call reads "55% chance", not its slot code (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const a = page.indexOf('    var hyChance = '), hyChance = new Function(page.slice(a, page.indexOf('\n', a)) + '\n return hyChance;')();
  assert.equal(hyChance("Last week's H1 (55%)"), '55% chance'); assert.equal(hyChance('H3 (69%)'), '69% chance');
  assert.match(page, /esc\(hyChance\(m\[1\]\)\)/); assert.match(page, /esc\(hyChance\(n\[1\]\)\)/); assert.match(page, /esc\(hyClaim\(m\[3\]\)\)/); assert.match(page, /esc\(hyClaim\(n\[2\]\)\)/);
});

test('the score\'s input says which side of usual it sits and what that means for gold (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const a = page.indexOf('var mdPlain = '), b = page.indexOf('\n  var gsLab', a);
  const mdPlain = new Function('return ' + page.slice(a + 13, b).trim().replace(/;$/, ''))();
  // a negative z of the 4-week FALL is a rise: the dollar went up, which the score counts against gold (council/macroscore.mjs)
  assert.match(mdPlain('x; score z (4-week fall) −1.19'), /its 4-week change sits 1\.19 standard deviations on the rising side of usual, which counts against gold$/);
  assert.match(mdPlain('x; score z (4-week fall) +0.40'), /0\.40 standard deviations on the falling side of usual, which supports gold$/);
  assert.match(mdPlain('x; score z (4-week fall) 0.00'), /which is neutral$/);
  assert.doesNotMatch(mdPlain('x; score z (4-week fall) −1.19'), /fall is/);
});

test('the Gold Macro Score\'s inputs say which side of usual they sit and whether that supports gold (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const a = page.indexOf('var mdPlain = '), b = page.indexOf('\n  var gsLab', a);
  const mdPlain = new Function('return ' + page.slice(a + 13, b).trim().replace(/;$/, ''))();
  // council/macroscore.mjs: each input is a fall (real yield, dollar, 2-year) or a steepening (curve), so a positive value supports gold
  const t = mdPlain('(real yield 4w z -1.46, DXY 4w z +0.40, 2Y 13w z 0.00, curve 13w z -0.63; 6-week path +0.13)');
  assert.match(t, /real yields over 4 weeks 1\.46 standard deviations on the rising side of usual \(against gold\)/);
  assert.match(t, /the dollar over 4 weeks 0\.40 standard deviations on the falling side of usual \(supports gold\)/);
  assert.match(t, /the 2-year yield over 13 weeks at its usual pace \(neutral\)/);
  assert.match(t, /the yield curve over 13 weeks 0\.63 standard deviations on the flattening side of usual \(against gold\)/);
  assert.doesNotMatch(t, /\bsd\b/);
});

test('COT weeks in words, feed character codes decoded, one h1 with a library document open (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const grab = (name) => { const a = page.indexOf('  var ' + name + ' = '), b = page.indexOf('\n  var ', a + 5); return new Function('return ' + page.slice(a + ('  var ' + name + ' = ').length, b).trim().replace(/;$/, ''))(); };
  const cotZ = grab('cotZ'), unEnt = grab('unEnt');
  assert.equal(cotZ(2.22), 'an unusually large week (2.2 standard deviations)');
  assert.equal(cotZ(-1.3), 'a larger week than usual (1.3 standard deviations)');
  assert.equal(cotZ(-0.31), 'an ordinary week (0.3 standard deviations)');
  assert.doesNotMatch(page, /m\.z \+ ' sd<\/small>'|sg\(m\.z, 1\) \+ ' sd\)'/);
  assert.equal(unEnt('Don&#x2019;t sleep &#x2018;magic&#x2019; &#8217;x &amp;#x2019;y'), 'Don’t sleep ‘magic’ ’x ’y');
  assert.equal(unEnt('Q&A &amp; more'), 'Q&A &amp; more');
  assert.equal((page.match(/esc\(unEnt\(n\.title\)\)/g) || []).length, 4);   // the news list and the news wire, link and plain
  // the library's documents sit under the tab's h2: their headings are h3 to h6, the page keeps its one h1
  assert.match(page, /out\.push\('<h' \+ \(h\[1\]\.length \+ 2\) \+ ' class="lh'/);
  assert.doesNotMatch(page, /\$\('vlib-doc'\)\.innerHTML = '<h1>/);
  const src = fs.readFileSync(new URL('../council/macro.mjs', import.meta.url), 'utf8');
  assert.match(src, /const unxml = [^\n]*&#x\(\[0-9a-f\]\{1,6\}\);/);
});

test('the news wire keeps macro headlines, with the same words as the morning report (6 Dec 2026)', async () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const { MACRO_WORDS } = await import('../council/daily-report.mjs');
  const m = /\n  var MD_MACRO = (\/.*\/i);\n/.exec(page);
  assert.ok(m, 'MD_MACRO on the page');
  assert.equal(m[1], String(MACRO_WORDS));
  const re = new Function('return ' + m[1])();
  assert.ok(re.test('Fed hikes rates') && re.test('Gold slips as the dollar firms'));
  assert.ok(!re.test('Warren Buffett found 3 magic beans to grow your wealth') && !re.test('Why were people so mean to this 66-year-old nurse'));
  assert.match(page, /prM\.length >= 6 \? prM : prM\.concat\(prO\.slice\(0, 6 - prM\.length\)\)/);
  assert.match(page, /other headline' \+ \(prRest === 1/);
});

test('the discussion explains its shorthands on hover, as the channel table does (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(page, /<small>Strategist<\/small><span>' \+ mdAbbr\(esc\(mdPlain\(dIso\(t\.macro\)\)\)\)/);
  assert.match(page, /<small>Veteran<\/small><span>' \+ mdAbbr\(esc\(mdPlain\(dIso\(t\.veteran\)\)\)\)/);
  const a = page.indexOf('  var MD_AB = '), b = page.indexOf('\n  // 6 Dec 2026: the US rate decision', a);
  const mdAbbr = new Function(page.slice(a, b) + '; return mdAbbr;')();
  const h = mdAbbr('10Y breakeven 2.11%, −4 bp · HY OAS 3.48% · 10Y TIPS 2.95%');
  assert.match(h, /<abbr title="the 10-year breakeven[^"]*">10Y breakeven<\/abbr>/);
  assert.match(h, /<abbr title="high-yield[^"]*">HY OAS<\/abbr>/);
  assert.match(h, /10Y <abbr title="inflation-protected[^"]*">TIPS<\/abbr>/);
});

test('phone pass: "usually 57%" stays together, calls counted by outcome, "Wed 9 Dec" (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const a = page.indexOf('var mdPlain = '), b = page.indexOf('\n  var gsLab', a);
  const mdPlain = new Function('return ' + page.slice(a + 13, b).trim().replace(/;$/, ''))();
  assert.equal(mdPlain('New: The Fed decision on Wed, 09 Dec is the week\'s pivot'), 'New: The Fed decision on Wed 9 Dec is the week\'s pivot');
  assert.match(page, /<span class="nw" title="How often gold was higher over the same span in the past">usually/);
  assert.match(page, /\.nw \{ white-space: nowrap; \}/);
  assert.match(page, /oc\[0\] && oc\[0\] \+ ' happened', oc\[1\] && oc\[1\] \+ ' did not', oc\[2\] && oc\[2\] \+ ' pending'/);
});

test('an older odds line reads in one wording, as the hard-data line now writes it (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const a = page.indexOf('var mdPlain = '), b = page.indexOf('\n  var gsLab', a);
  const mdPlain = new Function('return ' + page.slice(a + 13, b).trim().replace(/;$/, ''))();
  assert.equal(mdPlain('Prediction markets on the 9 Dec Fed decision: Kalshi Hike 25bps 97%, Polymarket 25 bps increase 97%. What traders pay.'),
    'Prediction markets on the 9 Dec Fed decision: Kalshi 97% on a 25 bp hike, Polymarket 97% on a 25 bp hike. What traders pay.');
  assert.equal(mdPlain('Kalshi Fed maintains rate 3%, Polymarket 25 bps decrease 1%'), 'Kalshi 3% on no change, Polymarket 1% on a 25 bp cut');
});

test('the next-day table keeps one market a row on a phone (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  // each row is name+bar, chance, base, move: on a phone the base cell (header and rows) is hidden and three columns remain
  assert.match(page, /<span class="mk-b">Base<\/span>/);
  assert.match(page, /<span class="mk-b">' \+ pct\(base\) \+ '<\/span>/);
  assert.match(page, /\.mk \{ grid-template-columns: 1fr auto auto; \} \.mk > \.mk-b \{ display: none; \}/);
  assert.doesNotMatch(page, /\.mk > span:nth-child\(n\+3\)/);
});

test('the veteran\'s lines: no "auction", gold and its 10-week average in dollars, the error measures named (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const a = page.indexOf('var mdPlain = '), b = page.indexOf('\n  var gsLab', a);
  const mdPlain = new Function('return ' + page.slice(a + 13, b).trim().replace(/;$/, ''))();
  assert.equal(mdPlain('the score shows no edge: auction, and never a macro sell'), 'the score shows no edge, and never a macro sell');
  assert.equal(mdPlain('gold 3794.59, +3.90% on the week · below the 10-week average 3954'), 'gold $3,795, +3.90% on the week · below the 10-week average $3,954'.replace('$3,795', '$3,794'));
  assert.match(mdPlain('beat it out of sample on both MAE and QLIKE, on all days'), /on both error measures \(MAE and QLIKE\)/);
  assert.match(page, /esc\(mdPlain\(dIso\(c\.obs\)\)\)/);
  assert.match(page, /'<li>' \+ esc\(mdPlain\(dIso\(x\)\)\) \+ '<\/li>'/);
  const vet = fs.readFileSync(new URL('../council/veteran.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(vet, /no edge: auction/);
  assert.match(vet, /10-week average \(\\d\+\)/);   // the fails-if line still reads the plain number from the observation
});

test('the discussion keeps each side\'s words in one span, so an abbreviation flows with its text (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.ok(page.includes("<small>Strategist</small><span>' + mdAbbr(esc(mdPlain(dIso(t.macro)))) + '</span></div>"));
  assert.ok(page.includes("<small>Veteran</small><span>' + mdAbbr(esc(mdPlain(dIso(t.veteran)))) + '</span></div>"));
});

test('phone pass: the What to do steps keep their width, the pulse caption reads as a sentence (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.ok(page.includes('@media (max-width: 560px) { .g-act { padding: var(--s3)'));
  assert.ok(page.includes("Each line shows the last 60 sessions' + (gN && gN < 60 ? ' (' + gN + ' for gold)' : '')"));
  assert.ok(!page.includes("(gold: ' + gN"));
});

test('a folded line past its clamp ends at a whole sentence or part, not mid-word (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const i = page.indexOf('  function onePieces(h) {'), j = page.indexOf('\n', i);
  const onePieces = new Function(page.slice(i, j) + '\nreturn onePieces;')();
  const p = onePieces('Gold Macro Score <b>−1.09</b> · No macro edge. Under +0.25 the macro layer has no direction edge. A negative score is not a sell.');
  assert.equal(p.length, 7);
  assert.equal(p[0], 'Gold Macro Score <b>−1.09</b>');
  assert.equal(p[2], 'No macro edge');
  assert.ok(/^\./.test(p[3]));
  assert.equal(onePieces('$3,795 last close; 1.5% up').length, 1);   // a decimal point is not a sentence end
  assert.ok(page.includes("var FIT_ONE = { 's-plan': 1, 's-next': 1, 's-why': 1, 's-price': 1, 's-expect': 1, 's-track': 1 };"));
  assert.ok(page.includes("else { var o1 = sx.querySelector('.st-one[data-full]'); if (o1) fitOne(o1); }"));
});

test('This week: a rate decision says its expected move, the changes count says how many have no direction (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const i = page.indexOf('  var rateMove = '), j = page.indexOf('\n  var ', i + 5);
  const rateMove = new Function(page.slice(i, j) + '\nreturn rateMove;')();
  assert.equal(rateMove('Fed Interest Rate Decision', '4.25%', '4.00%'), ' (a 25 bp hike)');
  assert.equal(rateMove('ECB Rate Decision', '2.00%', '2.25%'), ' (a 25 bp cut)');
  assert.equal(rateMove('BoE decision', '4.00%', '4.00%'), ' (no change)');
  assert.equal(rateMove('CPI m/m', '0.3%', '0.2%'), '');   // not a rate decision
  assert.equal(rateMove('Fed decision', null, '4.00%'), '');
  assert.ok(page.includes("' with no direction'"));
});

test('daily report: an older report\'s wire headlines keep the macro ones when two or more are (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const grab = (n) => { const i = page.indexOf('  var ' + n + ' = '); return page.slice(i, page.indexOf('\n  var ', i + 5)); };
  const drMacroOnly = new Function(grab('MD_MACRO') + '\n' + grab('DR_WIRE') + '\n' + (() => { const i = page.indexOf('  var drMacroOnly = '); return page.slice(i, page.indexOf('\n  };', i) + 5); })() + '\nreturn drMacroOnly;')();
  const L = ['Financial Times: How the US dollar’s yield supremacy shook off the bears', 'MarketWatch: Jensen Huang’s Senate performance was revealing',
    'CNBC: AI is changing the labor market', 'BBC: Trump defends Jensen Huang', 'Fed (policy): Federal Reserve issues FOMC statement', 'US Treasury auction, 10-year note'];
  assert.deepEqual(drMacroOnly(L), [L[0], L[2], L[4], L[5]]);
  assert.deepEqual(drMacroOnly([L[0], L[1], L[3]]), [L[0], L[1], L[3]]);   // one macro headline: nothing is left out
  assert.ok(page.includes("(/^What happened/.test(s.h || '') ? drMacroOnly(s.lines) : (s.lines || []))"));
});

test('the morning report\'s Markets tab: a yield change in bp, four-decimal majors, no bracket in a bracket (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const i = page.indexOf('var mdPlain = '), j = page.indexOf('\n  var gsLab', i);
  const mdPlain = new Function('var ' + page.slice(i + 4, j) + '\nreturn mdPlain;')();
  assert.equal(mdPlain('US 10-year real yield 2.95% (+0.22 on the week).'), 'US 10-year real yield 2.95% (+22 bp on the week).');
  assert.equal(mdPlain('US 10-year real yield 2.95% (-0.05 on the week).'), 'US 10-year real yield 2.95% (−5 bp on the week).');
  assert.equal(mdPlain('Other majors: GBP/USD 1.29882 · AUD/USD 0.65842 · USD/CAD 1.42352 · USD/CHF 0.85266.'), 'Other majors: GBP/USD 1.2988 · AUD/USD 0.6584 · USD/CAD 1.4235 · USD/CHF 0.8527.');
  assert.equal(mdPlain('Above: $3,954 (50-day average (= the 10-week average)).'), 'Above: $3,954 (50-day average, the same as the 10-week average).');
  const w = fs.readFileSync(new URL('../council/daily-report.mjs', import.meta.url), 'utf8');
  assert.ok(w.includes('bp on the week).`)') && w.includes('${num(m.price, 4)}'));
});

test('Week ahead: releases that share a nowcast sentence share one line, and the notes read in the page\'s words (6 Dec 2026)', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const i = page.indexOf('  function waNow(l) {'), j = page.indexOf('\n  }\n', i) + 4;
  const waNow = new Function(page.slice(i, j) + '\nreturn waNow;')();
  const T = 'the Cleveland Fed nowcast for November is core +0.21%, headline -0.06% month on month (as of 4 Dec), a model\'s estimate, not the consensus';
  assert.equal(waNow(`Before the print: CPI y/y (Thursday): ${T}; CPI m/m (Thursday): ${T}; Core CPI y/y (Thursday): ${T}.`), `Before the print: CPI y/y, CPI m/m and Core CPI y/y (Thursday): ${T}.`);
  assert.equal(waNow(`Before the print: PCE (Friday): ${T}.`), `Before the print: PCE (Friday): ${T}.`);
  assert.equal(waNow('Prediction markets on the 9 Dec Fed decision'), 'Prediction markets on the 9 Dec Fed decision');
  assert.ok(page.includes("'<li>' + esc(mdPlain(waNow(l))) + '</li>'"));
  const w = fs.readFileSync(new URL('../council/week-ahead.mjs', import.meta.url), 'utf8');
  assert.ok(w.includes('const nc = ncG.map((g) => `${andList(g.names)} (${g.dow}): ${g.text}`);'));
});

test('Week ahead: a release filed under its New York day but on the next UTC day says so (6 Dec 2026)', async () => {
  const fs = await import('node:fs');
  const md = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const i = md.indexOf('  var WA_NY = function (day, iso)'), body = md.slice(i, md.indexOf('\n  var ', i + 10));
  const esc = (x) => String(x);
  const WA_NY = new Function('esc', body + '\nreturn WA_NY;')(esc);
  assert.equal(WA_NY('2026-12-07', '2026-12-08T03:30:00.000Z'), ' <small>(Monday 22:30 in New York)</small>');
  assert.equal(WA_NY('2026-12-08', '2026-12-09T01:00:00.000Z'), ' <small>(Tuesday 20:00 in New York)</small>');
  assert.equal(WA_NY('2026-12-07', '2026-12-07T13:30:00.000Z'), '');
  assert.ok(md.includes("esc(utcWhen(iso)) + WA_NY(d.day, iso) + WA_LOC(iso)"));
  assert.ok(md.includes("(tIso.slice(0, 10) !== d.day ? WDS[new Date(tIso).getUTCDay()] + ' ' : '')"));
});

test('Week ahead strip: the US release leads its day, a speech after a number or a decision (6 Dec 2026)', async () => {
  const fs = await import('node:fs');
  const md = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  const i = md.indexOf('    var WS_RANK = function (r)'), line = md.slice(i, md.indexOf('\n', i + 5));
  const WS_RANK = new Function(line + '\nreturn WS_RANK;')();
  const IMP = { high: 3 };
  const day = [{ t: 1, country: 'CAD', impact: 'high', title: 'Overnight Rate' }, { t: 5, country: 'USD', impact: 'high', title: 'FOMC Statement' },
    { t: 0, country: 'EUR', impact: 'high', title: 'ECB President Speaks' }];
  const top = day.slice().sort((a, b) => (IMP[b.impact] || 0) - (IMP[a.impact] || 0) || WS_RANK(b) - WS_RANK(a) || a.t - b.t)[0];
  assert.equal(top.title, 'FOMC Statement');
  assert.ok(WS_RANK({ country: 'AUD', title: 'RBA Rate Statement' }) > WS_RANK({ country: 'EUR', title: 'ECB President Speaks' }));
  assert.ok(md.includes('|| WS_RANK(b) - WS_RANK(a) || a.t - b.t'));
});
