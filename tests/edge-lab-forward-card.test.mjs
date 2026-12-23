// Edge lab: the "Forward records" card shows the nine live paper forward records side by side (display only, offline test).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync(new URL('../edge-lab.html', import.meta.url), 'utf8');
const RECORDS = ['gold-vol-breakout', 'usdjpy-vol-breakout', 'turnaround-tuesday', 'gold-pre-holiday', 'vb-early', 'gotobi', 'eurjpy-egr', 'gold-bos-london', 'gbpjpy-vol-breakout'];
const card = page.slice(page.indexOf('function forwardCard('), page.indexOf('function summary('));

test('the card lists the nine forward records, each linking to its study row', () => {
  const sec = page.slice(page.indexOf('<section class="fwc'), page.indexOf('</section>', page.indexOf('<section class="fwc')));
  assert.match(sec, /<h2 id="fwc-h">Forward records<\/h2>/);
  for (const r of RECORDS) {
    assert.ok(fs.existsSync(new URL(`../research/edge/${r}-forward/`, import.meta.url)), `${r}-forward is a study`);
    assert.ok(sec.includes(`data-fwc="${r}-forward"><a href="#${r}-forward">`), `${r} has a cell and a row link`);
  }
  assert.equal((sec.match(/data-fwc=/g) || []).length, 9);
  assert.ok(page.indexOf('id="fwc"') < page.indexOf('id="flt"'), 'the card sits above the studies');
  assert.doesNotMatch(sec.replace(/not an edge/g, ''), /\bedge\b/i, 'no record is called an edge');
});

test('the card reads through the same cached request as the rows, only for a signed-in member', () => {
  assert.equal((page.match(/'\/cdata\/research\/forward\/'/g) || []).length, 1, 'one fetch path');
  assert.match(page, /function fwdGet\(t, f\)/);
  assert.match(card, /fwdGet\(t, f\)/);
  assert.match(card, /if \(!who\) \{ out\(\); return; \}/);
  assert.match(card, /Sign in on the desk to see this record\./);
  assert.match(card, /could not be read/);
  assert.match(page, /forwardCard\(me\);/, 'forwardLive fills the card too');
});

test('every value goes in as text, with the reading exactly as the file states it', () => {
  assert.doesNotMatch(card, /innerHTML|insertAdjacentHTML|outerHTML/);
  assert.match(card, /dd\.textContent = r\[1\]/);
  assert.match(card, /\['Reading', typeof j\.reading === 'string' && j\.reading \? j\.reading/);
  assert.match(card, /j\.early && j\.late/, 'the split record (vb-early) counts both sides');
  assert.match(card, /'Early − late, a trade'/);
  assert.match(card, /j\.start/); assert.match(card, /j\.after/); assert.match(card, /j\.total/); assert.match(card, /j\.n\b/);
  assert.doesNotMatch(card, /localStorage|sessionStorage/);
});

test('the card styles use page tokens, no colour literals and nothing under 12 px', () => {
  const css = page.slice(page.indexOf('/* forward records card'), page.indexOf('/* study groups */'));
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(/i);
  for (const m of css.matchAll(/(\d+(?:\.\d+)?)px var\(--sans\)|font-size: (\d+(?:\.\d+)?)px/g)) {
    const v = Number(m[1] || m[2]);
    assert.ok(v >= 12, `font ${v}px`);
  }
  assert.match(css, /min-height: var\(--tap\)/);
  assert.match(css, /@media \(max-width: 520px\)[^\n]*grid-template-columns: minmax\(0, 1fr\)/);
});

test('plain labels (6 Dec 2026): a study\'s title from its report, rules in words, the id only in a tooltip', async () => {
  const { studyTitle } = await import('../research/edge/lab-summary.mjs');
  assert.equal(studyTitle('# Gold breakout T1: the forward record (from 2026-11-13)\n', 'gold-vol-breakout-forward'), 'Gold breakout T1: the forward record');
  assert.equal(studyTitle('# vb-adaptive-k: k set by yesterday\'s range against its 20-day median (result, 24 Nov 2026)', 'vb-adaptive-k'), 'K set by yesterday\'s range against its 20-day median');
  assert.equal(studyTitle('# Result: AUD/NZD daily z-score mean reversion (13 Nov 2026)', 'audnzd-revert'), 'AUD/NZD daily z-score mean reversion');
  assert.equal(studyTitle('# Scalp filters on 8 years of M1 (edge research: `scalp-filters`)', 'scalp-filters'), 'Scalp filters on 8 years of M1');
  assert.equal(studyTitle('# Gold session VWAP: fade, follow or pull back? Result', 'gold-vwap'), 'Gold session VWAP: fade, follow or pull back?');
  assert.equal(studyTitle('# The auto-researcher\'s auto-7 results on 2021-2024: FAIL, 0 of 35 survive (6 Dec 2026)', 'x'), 'The auto-researcher\'s auto-7 results on 2021-2024: FAIL, 0 of 35 survive', 'a verdict in the heading is kept as written');
  assert.equal(studyTitle('# auto4-yen-holdout: result (28 Nov 2026)', 'auto4-yen-holdout'), '', 'nothing readable left: the page falls back');
  assert.equal(studyTitle('## Question\ntext', 't'), '');
  assert.match(fs.readFileSync(new URL('../research/edge/build.mjs', import.meta.url), 'utf8'), /studyTitle\(readFileSync\(md, 'utf8'\), d\.name\)/);
  // the page: report title after its own names, the id in the name's tooltip, no meta line holding the id
  assert.match(page, /return NAMES\[t\] \|\| \(s && typeof s\.title === 'string' && s\.title\) \|\| titleCase\(t\);/);
  assert.match(page, /'<h3 title="' \+ esc\('Study ' \+ topic\) \+ '">'/);
  assert.doesNotMatch(page, /<p class="meta">' \+ esc\(topic\)/);
  assert.match(page, /r\.dataset\.q = \(t \+ ' '/, 'the search still finds a study by its id');
  // rules in words: only key=value rules the page knows; anything else as written; never a number changed
  const src = page.slice(page.indexOf('var MKT = '), page.indexOf('function titleCase('));
  const ruleWords = new Function(src + '; return ruleWords;')();
  assert.equal(ruleWords('cf=bo & m=SPXUSD'), 'Entry on a breakout, S&P 500');
  assert.equal(ruleWords('m=GBPUSD'), 'GBP/USD');
  assert.equal(ruleWords('session=overlap'), 'London–New York overlap');
  assert.equal(ruleWords('h4=against & side=sell'), 'Against the H4 trend, sells only');
  for (const r of ['swing: adx >= 19.398 and adx < 29.167', 'after=no', 'gate=p67', 'T1 USB10Y', 'm=SPXUSD & after=no']) assert.equal(ruleWords(r), r, r);
  assert.match(page, /<em>Best:<\/em> ' \+ esc\(ruleWords\(b\.rule\)\)/);
  assert.match(page, /title="' \+ esc\(b\.rule\) \+ '"/, 'the rule as written stays in the tooltip');
  // what the verdicts mean, for a first-time reader
  assert.match(page, /<dl class="vkey" aria-label="What the verdicts mean">/);
  for (const w of ['Pass', 'Fail', 'Inconclusive']) assert.ok(page.includes('<dt>' + w + '</dt>'), w);
  assert.match(page, /judged by its n and t/);
});

test('verdict lines and notes without file names, every number kept (6 Dec 2026)', async () => {
  const { plainText, slimStudy } = await import('../research/edge/lab-summary.mjs');
  const cases = [
    ['FAIL, 0 of 3 variants: the AUD/NZD z-score fade is not an edge after costs. Pre-registered in PREREGISTRATION.md (committed alone first).',
      'FAIL, 0 of 3 variants: the AUD/NZD z-score fade is not an edge after costs. Pre-registered (committed alone first).'],
    ['FAIL on the pre-registered bar (PREREGISTRATION.md, pushed before any number was computed).', 'FAIL on the pre-registered bar (pushed before any number was computed).'],
    ['FAIL (pre-registered in PREREGISTRATION.md, run 23 Nov 2026; run.mjs, result.json, trades.json).', 'FAIL (pre-registered, run 23 Nov 2026).'],
    ['FAIL. No variant passes, so there is no proposal.md.', 'FAIL. No variant passes.'],
    ['INVALID (look-ahead in the pre-registered control; see RESULT.md), computed FAIL: n 4168, month t −23.23', 'INVALID (look-ahead in the pre-registered control; see the report), computed FAIL: n 4168, month t −23.23'],
    ['R net of one spread per round trip (backtest.mjs model: 1 pip forex, 0.3 gold). Gross in RESULT.md.', 'R net of one spread per round trip (model: 1 pip forex, 0.3 gold). Gross in the report.'],
    ['OANDA through the site\'s candle proxy is mid only (api/bars.js asks for price "M"; api/ was not changed); council-data\'s HistData USD/JPY M1 files (2018-2026) carry one side only',
      'OANDA through the site\'s candle proxy is mid only; the stored HistData USD/JPY M1 files (2018-2026) carry one side only'],
    ['The month t is on calendar-month sums of net R; the trade t in result.json (`tradeT`) treats the trades of a month as independent.',
      'The month t is on calendar-month sums of net R; the trade t treats the trades of a month as independent.'],
    ['a few requests were made before PREREGISTRATION.md was written', 'a few requests were made before the pre-registration was written'],
    ['Stats per position, R net of costs; maxDD on the closed-trade equity curve (costs.mjs).', 'Stats per position, R net of costs; maxDD on the closed-trade equity curve.'],
  ];
  for (const [a, b] of cases) assert.equal(plainText(a), b, a);
  for (const s of ['FAIL, 0 of 4 tests pass (n 118, t -0.52).', 'Regime day = UTC day of signalAt; FRED at 1 day.']) assert.equal(plainText(s), s, 'no file: as written');
  // every lab.json verdict line and note: no file name left, and no number outside a file name lost
  const lab = JSON.parse(fs.readFileSync(new URL('../out/research/edge/lab.json', import.meta.url), 'utf8'));
  const FILE = /(?:[\w.@-]+\/)*[\w.@-]*[\w-]\.(?:mjs|cjs|js|json|md|py)\b/;
  for (const e of lab.topics) {
    assert.doesNotMatch(String(e.headline || ''), FILE, e.topic);
    for (const n of (e.data && Array.isArray(e.data.notes) ? e.data.notes : [])) if (typeof n === 'string') assert.doesNotMatch(n, FILE, e.topic);
  }
  const nums = (s) => (s.match(/[-+−]?\d[\d.,]*/g) || []).map((x) => x.replace(/[.,]$/, ''));
  for (const [a] of cases) { const got = nums(plainText(a)); for (const x of nums(a.replace(new RegExp(FILE.source, 'g'), ' '))) assert.ok(got.includes(x), x + ' in ' + a); }
  assert.deepEqual(slimStudy({ notes: ['see run.mjs', 'kept'] }).notes, ['kept'], 'a note with nothing left goes');
  assert.match(fs.readFileSync(new URL('../research/edge/build.mjs', import.meta.url), 'utf8'), /plainText\(rec\.headline\)/);
});

test('descriptions without file paths or code names, market codes as names (6 Dec 2026)', async () => {
  const { plainSystem, slimStudy, marketNames } = await import('../research/edge/lab-summary.mjs');
  const cases = [
    ['MERIDIAN council Scalp (M15 → M1), council/engine.mjs buildSetup, 2018-06 → 2026-10 M1 HistData', 'MERIDIAN council Scalp (M15 → M1), 2018-06 → 2026-10 M1 HistData'],
    ['MERIDIAN council engine setups (council/engine.mjs), HistData M1 2018-07..2026-10, 6 markets', 'MERIDIAN council engine setups, HistData M1 2018-07..2026-10, 6 markets'],
    ['Lab engine api/_ictlab.js runMarket (the desk\'s signals / isASetup / sizeOf / simulate) on OANDA mid H1: NAS100, SPX500', 'Lab engine (the desk\'s signals / simulate) on OANDA mid H1: NAS100, SPX500'],
    ['MERIDIAN council Coach (council/trader.mjs learnFilters / rule drop + 21-day re-test / learnFromBacktest / learnPauses / minRR), walk-forward', 'MERIDIAN council Coach (rule drop + 21-day re-test), walk-forward'],
    ['ICT desk A-setups (ict/tracker.mjs isASetup + sizeOf), exits only; entries unchanged', 'ICT desk A-setups, exits only; entries unchanged'],
    ['CFTC COT (TFF leveraged funds), council-data macro/cot-raw.json 2019-2026; OANDA daily closes', 'CFTC COT (TFF leveraged funds), 2019-2026; OANDA daily closes'],
    ['frozen: the rule and cost model, unchanged (frozen.mjs)', 'frozen: the rule and cost model, unchanged'],
  ];
  for (const [a, b] of cases) assert.equal(plainSystem(a), b, a);
  // no path: exactly as stored, pairs, ratios and the study's own symbols untouched
  for (const s of ['AUD/NZD daily z-score fade (not a council system)', 'ICT desk H1 iFVG on NAS100/SPX cash (= NQ/ES), stop 0.25 x ATR(14, M15)', 'Q2 = the manipulation quarter'])
    assert.equal(plainSystem(s), s);
  assert.equal(plainSystem('council/engine.mjs buildSetup'), '', 'nothing readable left: no line');
  assert.equal(slimStudy({ system: 'ict/replay.json' }).system, undefined);
  assert.deepEqual(slimStudy({ system: { n: 3 } }).system, { n: 3 }, 'a study that stores statistics there is left alone');
  assert.match(fs.readFileSync(new URL('../research/edge/lab-summary.mjs', import.meta.url), 'utf8'), /r\.system = sys/);
  // the site's instrument table gives the names; the page adds them to its own aliases
  const names = marketNames(fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8'));
  assert.equal(names.XAUUSD, 'gold'); assert.equal(names.NAS100, 'Nasdaq 100'); assert.equal(names.US500, 'S&P 500'); assert.equal(names.EURUSD, 'EUR/USD');
  assert.match(fs.readFileSync(new URL('../research/edge/build.mjs', import.meta.url), 'utf8'), /JSON\.stringify\(\{ generated, markets, topics: lab \}\)/);
  assert.match(page, /setMarkets\(lab\.markets\);/);
  const src = page.slice(page.indexOf('var MKT = '), page.indexOf('function titleCase('));
  const [ruleWords, setMarkets] = new Function(src + '; return [ruleWords, setMarkets];')();
  setMarkets(names);
  assert.equal(ruleWords('T1: long SPX500 (US500) over the CPI / payrolls release day vs other days'), 'T1: long S&P 500 over the CPI / payrolls release day vs other days');
  assert.equal(ruleWords('T2: long NAS100 over the CPI / payrolls release day'), 'T2: long Nasdaq 100 over the CPI / payrolls release day');
  assert.equal(ruleWords('Pre-registered: only when BTC > its 200-day SMA'), 'Pre-registered: only when Bitcoin > its 200-day SMA');
  assert.equal(ruleWords('NAS100+SPX: gold rule buys | close > D1 200MA'), 'Nasdaq 100+S&P 500: gold rule buys | close > D1 200MA');
  // left as written: a pair, a broker name, a key=value rule the page cannot read, numbers
  for (const r of ['long XAU/USD 1.5 x ATR', 'OANDA NAS100_USD / SPX500_USD 5m', 'm=SPXUSD & after=no', 'T1 USB10Y', 'swing: adx >= 19.398'])
    assert.equal(ruleWords(r), r, r);
  assert.match(page, /\+ '<td' \+ \(c\.rule && ruleWords\(c\.rule\) !== c\.rule \? ' title="' \+ esc\(c\.rule\)|<td' \+ \(c\.rule && ruleWords\(c\.rule\) !== c\.rule \? ' title="' \+ esc\(c\.rule\)/);
});

test('dates the site\'s way and a plain start label (6 Dec 2026)', () => {
  const src = page.slice(page.indexOf('var MON = '), page.indexOf('function num(v)'));
  const day = new Function(src + '; return day;')();
  const plainDates = new Function(src + '; return plainDates;')();
  const y = new Date().getFullYear();
  assert.equal(day(`${y}-11-12`), '12 Nov');
  assert.equal(day(`${y}-01-05`), '5 Jan');
  assert.equal(day(`${y - 1}-12-31`), `31 Dec ${y - 1}`);
  assert.equal(day('not a date'), 'not a date');
  assert.equal(plainDates(`INCONCLUSIVE so far (forward record from ${y}-11-13: too few)`), 'INCONCLUSIVE so far (forward record from 13 Nov: too few)');
  assert.match(card, /\['Record began', day\(j\.start\), false\]/);
  assert.match(card, /\['Record began', 'the day after ' \+ day\(j\.after\), false\]/);
  assert.doesNotMatch(card, /'Days after'|'From'/);
  assert.match(card, /'Candles through ' \+ day\(j\.dataEnd\)/);
  // no file name in the page's own words
  assert.doesNotMatch(page, /Waiting for result\.json|result\.json could not be parsed|<span class="num">research\/edge/);
});

test('the expected range is the study\'s own, a record with other field names reads the same, and the Obsidian record is not on this page (23 Dec 2026)', () => {
  assert.match(card, /j\.start \|\| j\.from/); assert.match(card, /j\.bands \|\| j\.range/); assert.match(card, /'Expected if it works', rTxt\(bA\.p5\) \+ ' to ' \+ rTxt\(bA\.p95\)/);
  assert.doesNotMatch(page, /data-fwc="obsidian/, 'its rules are the owner\'s alone');
});
