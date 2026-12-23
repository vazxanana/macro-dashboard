// Markets (10 Dec 2026): pick a market, see everything about it. docs/notes/desk.md "Markets".
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('the page is built, routed and linked from Home', () => {
  assert.match(src('scripts/build.sh'), /cp markets\.html out\//);
  const v = JSON.parse(src('vercel.json')); assert.ok(v.rewrites.some((r) => r.source === '/markets' && r.destination === '/markets.html'));
  assert.ok(fs.existsSync(new URL('../out/markets.html', import.meta.url)));
  assert.match(src('market-structure.html'), /<a href="\/markets" data-hs="markets">Markets<\/a>/);
  assert.match(src('market-structure.html'), /signin=markets\\b\/\.test\(location\.search\); if \(toMk && \(owner \|\| R\)\) \{ location\.replace\('\/markets'\)/);
});

test('every market on the page is one /md/bars serves', async () => {
  const { SYM } = await import('../api/_oanda.js');
  const js = src('assets/markets.js');
  const ccy = [...js.matchAll(/var MAJ = \[([^\]]+)\], EXO = \[([^\]]+)\]/g)].flatMap((m) => (m[1] + ',' + m[2]).match(/[A-Z]{3}/g));
  // each currency's index reads its dollar pair: XXXUSD for the four quoted that way, USDXXX for the rest
  const pairs = ccy.filter((c) => c !== 'USD').map((c) => (['EUR', 'GBP', 'AUD', 'NZD'].includes(c) ? c.toLowerCase() + 'usd' : 'usd' + c.toLowerCase()));
  const other = [...js.matchAll(/\['([a-z0-9]+)', '[^']+', \d, '(?:Metals|Indices|Energy)'/g)].map((m) => m[1]);
  assert.equal(ccy.length, 17); assert.ok(other.length >= 15);
  for (const k of [...pairs, ...other]) assert.ok(SYM[k], k + ' is not an OANDA key');
});

test('markets: one currency at a time, no pair in the list (owner: "i dont want cross currencies i want one currency only")', () => {
  const js = src('assets/markets.js');
  assert.match(js, /var GROUPS = \['Major currencies', 'Other currencies', 'Metals', 'Indices', 'Crypto', 'Energy'\];/);
  assert.doesNotMatch(js, /crosses: '|exotics: '|'Forex crosses'/, 'no cross list');
  assert.match(js, /var FX = \{ majors: 'eurusd gbpusd usdjpy audusd nzdusd usdcad usdchf' \};/, 'the dollar pairs stay for the strength table and the index');
  // an old address or saved choice that names a pair opens its non-dollar currency
  const legacy = new Function('BY', 'CCY', /(function legacy\(k\) \{[^\n]+\})/.exec(js)[1] + '; return legacy;')({ eur: 1, jpy: 1, gbp: 1, xau: 1 }, { EUR: 1, USD: 1, JPY: 1, GBP: 1 });
  assert.equal(legacy('eurusd'), 'eur'); assert.equal(legacy('usdjpy'), 'jpy'); assert.equal(legacy('eurgbp'), 'eur'); assert.equal(legacy('xau'), 'xau'); assert.equal(legacy('nope'), null);
  // the fundamentals show that one currency
  assert.match(js, /if \(m\.cur\) H\.push\(fundLeg\(m\.ccy, CCY\[m\.ccy\]\[0\], CCY\[m\.ccy\]\[1\], c\)\);/);
  assert.match(js, /'Best against, 1 month'/); assert.match(js, /Trading one currency/);
});

test('markets: the currency index (equal weight against the majors, 100 = the close of 2019)', () => {
  const js = src('assets/markets.js');
  const grab = (re) => re.exec(js)[0];
  const code = [grab(/var MAJ = \[[^\n]+/), 'var DP = {};', grab(/  MAJ\.concat\(EXO\)\.forEach\(function \(c\) \{ if \(c === 'USD'\) return;[^\n]+/),
    grab(/function basket\(c\) \{[^\n]+/), grab(/function needOf\(c\) \{[^\n]+/), grab(/function buildIdx\(c, M, base\) \{[\s\S]*?\n  \}\n/)].join('\n');
  const { buildIdx, needOf } = new Function(code + '; return { buildIdx, needOf };')();
  assert.deepEqual(needOf('USD'), ['EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF']);
  assert.deepEqual(needOf('MXN'), ['MXN', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF']);
  // two days of the seven dollar pairs: the euro rises 1% against the dollar and nothing else moves
  const px = { EUR: 1.1, GBP: 1.3, JPY: 150, AUD: 0.66, NZD: 0.6, CAD: 1.36, CHF: 0.88 }, bar = (v) => ({ open: v, high: v, low: v, close: v });
  const M = {}; for (const c of Object.keys(px)) M[c] = { 1: bar(px[c]), 2: bar(c === 'EUR' ? px[c] * 1.01 : px[c]) };
  const eur = buildIdx('EUR', M, 0), usd = buildIdx('USD', M, 0), jpy = buildIdx('JPY', M, 0);
  assert.equal(eur.length, 2);
  assert.ok(Math.abs(eur[1].close / eur[0].close - 1.01) < 1e-9, 'the euro is up 1% against the six whose dollar price did not move and the dollar');
  assert.ok(Math.abs(Math.log(usd[1].close / usd[0].close) + Math.log(1.01) / 7) < 1e-9, 'the dollar is down a seventh of that');
  assert.ok(Math.abs(Math.log(jpy[1].close / jpy[0].close) + Math.log(1.01) / 7) < 1e-9, 'the yen too');
  // a time missing from one pair is left out; the base sets the level
  delete M.CHF[2]; assert.equal(buildIdx('EUR', M, 0).length, 1);
  const b = Math.log(eur[0].close / 100); M.CHF[2] = bar(px.CHF); assert.ok(Math.abs(buildIdx('EUR', M, b)[0].close - 100) < 1e-9);
  assert.match(js, /cut = Date\.UTC\(2019, 11, 25\) \/ 1000/, '100 = the monthly close of 2019');
});

test('honest words: a reading, not advice, not a tested edge; members-only data through /cdata', () => {
  const h = src('markets.html'), js = src('assets/markets.js');
  assert.match(h, /not advice and not a tested edge/);
  assert.match(js, /neither is a tested edge on its own/);
  assert.match(js, /did not find an edge/);
  assert.match(js, /fetch\('\/cdata\/' \+ p, \{ credentials: 'same-origin'/);
  assert.match(js, /window\.MX_ME/);
  assert.doesNotMatch(js, /localStorage\.setItem\('(?!mkLast|mkHz|mkSp|mkTab|mkWatch|mkAlerts|mkPanels|mkRisk|mkIdeas|mkFxh)/, 'only the last market, the horizon, the strength period, the tab, the watchlist, the alerts, the panels, the account of the risk planner and the saved ideas are kept in the browser');
});

test('the macro desk ladder: a level crossed since the close fits a phone (10 Dec 2026)', () => {
  const h = src('macro-desk.html');
  assert.match(h, /dist = r\.crossed \? \(w - lx - 62 >= 180 \? 'broken since the close' : 'broken'\)/);
  assert.match(h, /Broken since the close: price has traded through it\./, 'the tooltip keeps the sentence');
});

test('the macro desk: a long scenario name wraps instead of running past a phone (10 Dec 2026)', () => {
  const h = src('macro-desk.html');
  assert.match(h, /\.nx-sc td:first-child b\.long \{ white-space: normal; overflow-wrap: anywhere; \}/);
  assert.match(h, /<td><b' \+ \(String\(r\.outcome \|\| ''\)\.length > 14 \? ' class="long"' : ''\) \+ '>' \+ esc\(r\.outcome\)/);
  assert.match(h, /<td><b' \+ \(String\(cName\(r\) \|\| ''\)\.length > 14 \? ' class="long"' : ''\) \+ '><span class="sw"/);
});

test('fundamentals: each currency names what moves it; the numbers come from the council and say where they come from', () => {
  const h = src('markets.html'), js = src('assets/markets.js');
  assert.match(h, /id="fd-t"><span class="h-ico" aria-hidden="true">§<\/span>Fundamentals/);
  for (const c of ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF']) assert.match(js, new RegExp('\\n    ' + c + ": \\[\\["), c + ' has a profile');
  assert.match(js, /cdata\('macro\/cache\.json'\), cdata\('macro\/hard-data\.json'\)/);
  assert.match(js, /which gives the consensus and the previous print, not the result/, 'a calendar figure is never called a result');
  assert.match(js, /x\.past\.prev \|\| x\.past\.exp, \(x\.past\.prev \? 'the print before '/, 'after a release the last known print leads, not the consensus');
});

test('currency strength: the eight majors from the seven dollar pairs, each against the other seven (10 Dec 2026)', async () => {
  const h = src('markets.html'), js = src('assets/markets.js');
  assert.match(h, /id="st-t"><span class="h-ico" aria-hidden="true">⇅<\/span>Currency strength/);
  assert.match(h, /"fund fund fund fund" "ck ck ck ck"/); assert.match(h, /"str str str str" "perf perf tech tech"/); assert.match(h, /"kd kd kd kd" "chart chart chart chart"/);
  assert.match(h, /What has been strong, not what will be: a reading, not a tested edge\./);
  assert.match(js, /MAJ = \['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF'\]/);
  assert.match(js, /v: \(8 \* r\[c\] - sum\) \/ 7 \* 100/);
  // the formula: a currency's average log change against the other seven equals (8 r - sum) / 7 with the dollar at 0
  const r = { USD: 0, EUR: 0.01, GBP: -0.02, JPY: 0.005, AUD: 0, NZD: -0.01, CAD: 0.03, CHF: 0 }, C = Object.keys(r);
  const sum = C.reduce((a, c) => a + r[c], 0);
  for (const c of C) {
    const direct = C.filter((d) => d !== c).reduce((a, d) => a + (r[c] - r[d]), 0) / 7;
    assert.ok(Math.abs(direct - (8 * r[c] - sum) / 7) < 1e-12, c);
  }
});

test('markets: the event plan is the pair\'s own, dates in words, no "−0.00%" or "1 pips" (10 Dec 2026)', () => {
  const js = src('assets/markets.js');
  assert.match(js, /e\.scenarios && m\.legs\.indexOf\(e\.country\) >= 0/);
  assert.match(js, /Report of ' \+ esc\(\/\^\\d\{4\}-\\d\\d-\\d\\d\$\/\.test\(r\.asOf\) \? dDay\(r\.asOf\) : r\.asOf\)/);
  assert.match(js, /\(\+t === 0 \? '' : sgn\(v\)\)/);
  assert.match(js, /n === 1 \? ' pip' : ' pips'/);
  assert.match(js, /starts right at a level: little room before it\./);
});

test('markets: a main place in every page\'s header switch, after Charts (10 Dec 2026, owner: "it should be the link on the top")', () => {
  for (const f of ['market-structure.html', 'macro-desk.html', 'backtest.html', 'edge-lab.html', 'live.html']) {
    const nav = /<nav class="hdr-sw[^>]*>([\s\S]*?)<\/nav>/.exec(src(f))[1];
    const a = /<a href="\/markets" class="hdr-mk"[^>]*title="[^"]+"[^>]*>/.exec(nav);
    assert.ok(a, f + ': Markets in the switch');
    assert.doesNotMatch(a[0], /hdr-x/, f + ': shown at every width');
    assert.ok(nav.indexOf('<span>Charts</span>') < nav.indexOf('<span>Markets</span>') && nav.indexOf('<span>Markets</span>') < nav.indexOf('<span>Macro</span>'), f + ': after Charts, before Macro');
  }
});

test('markets: crypto from Kraken through the site\'s candle service, its ticker for the quote (10 Dec 2026, owner: "u forgot crypto")', () => {
  const js = src('assets/markets.js'), api = src('api/bars.js');
  const keys = [...js.matchAll(/\['([a-z]+)', '[^']+', \d, 'Crypto', \['USD'\], '[A-Z]+', '[^']+', '([A-Z]+)'\]/g)];
  assert.deepEqual(keys.map((m) => m[1]), ['btc', 'eth', 'sol', 'xrp']);
  for (const [, k, pair] of keys) assert.match(api, new RegExp(k + ": '" + pair + "'"), k + ' is a Kraken pair of /md/bars');
  assert.match(api, /'1d': 1440, '1w': 10080 \}/, 'weekly candles for the crypto history');
  assert.match(js, /'\/md\/bars\?src=kraken&sym=' \+ encodeURIComponent\(k\) \+ '&tf=' \+ \(mo \? '1w' : tf\)/);
  assert.match(js, /S\.D = isCry\(k\) \? x\[0\] : days\(x\[0\]\)/, 'no Sunday candle dropped for crypto');
  assert.match(js, /api\.kraken\.com\/0\/public\/Ticker\?pair=' \+ BY\[k\]\.kr/);
  assert.match(js, /'Metals', 'Indices', 'Crypto', 'Energy'/);
  assert.match(src('markets.html'), /crypto from Kraken/);
});

test('markets: months() builds a month from the weekly candles that start in it', () => {
  const js = src('assets/markets.js'), a = js.indexOf('  function months(b) {'), b = js.indexOf('\n  }\n', a) + 4;
  const months = new Function(js.slice(a, b) + '; return months;')();
  const t = (d) => Date.parse(d + 'T00:00:00Z') / 1000;
  const M = months([{ time: t('2026-10-26'), open: 1, high: 5, low: 1, close: 4 }, { time: t('2026-11-02'), open: 4, high: 6, low: 3, close: 5 }, { time: t('2026-11-09'), open: 5, high: 9, low: 2, close: 8 }]);
  assert.equal(M.length, 2);
  assert.equal(M[1].time, t('2026-11-01'));
  assert.deepEqual([M[1].open, M[1].high, M[1].low, M[1].close], [4, 9, 2, 8]);
});

test('markets: the macro check follows the macro skill\'s weekly review, names each source, and never calls a link an edge (10 Dec 2026)', () => {
  const h = src('markets.html'), js = src('assets/markets.js');
  assert.match(h, /id="ck-t"><span class="h-ico" aria-hidden="true">✓<\/span>Macro check/);
  assert.match(h, /"fund fund fund fund" "ck ck ck ck"/); assert.match(h, /"str str str str" "perf perf tech tech" "lvl lvl hist hist"/);
  assert.match(h, /nothing here is an entry signal\. The desk's macro study tested these links on 2013–2026 data and found no reliable edge in them\./);
  const order = ["row('Dollar trend'", "row('US yields'", "row('Inflation and real yield'", "row('Market mood'", "row('Cycle and backdrop'", "row('Next dates'"].map((x) => js.indexOf(x));
  assert.ok(order.every((i, k) => i > 0 && (k === 0 || i > order[k - 1])), 'the skill\'s order');
  for (const t of ["'data, ' + dDay(", "'council')", "'calendar')", "src('measured here')", "src('the desk\\'s macro study')"]) assert.ok(js.includes(t), t);
  assert.match(js, /proves the view wrong\./);
  // the skill's tested findings, as it states them
  assert.match(js, /Gold against the dollar still holds, but weaker in the last two years \(correlation −0\.38\)\./);
  assert.match(js, /Oil against the Canadian dollar has weakened a lot or nearly vanished\./);
  assert.match(js, /The books\\' yen repatriation seasonality was not supported\./);
  assert.match(js, /A dollar and 10-year trend filter did not improve a daily gold breakout strategy\./);
  assert.doesNotMatch(js.slice(js.indexOf('function drawCheck'), js.indexOf('function relLoad')), /\bedge\b/, 'the card never calls a link an edge');
});

test('markets: corr() is Pearson on the days both series have, and needs 40 of them', () => {
  const js = src('assets/markets.js'), a = js.indexOf('  function corr('), b = js.indexOf('\n  }\n', a) + 4;
  const num = (v) => v != null && isFinite(+v);
  const corr = new Function('num', js.slice(a, b) + '; return corr;')(num);
  const A = {}, B = {}, C = {};
  for (let i = 0; i < 60; i++) { const d = '2026-01-' + String(i).padStart(3, '0'); A[d] = Math.sin(i); B[d] = 2 * Math.sin(i) + 1; C[d] = -Math.sin(i); }
  assert.ok(Math.abs(corr(A, B, '2026', '2027').r - 1) < 1e-12);
  assert.ok(Math.abs(corr(A, C, '2026', '2027').r + 1) < 1e-12);
  assert.equal(corr(A, B, '2026', '2026-01-030'), null, 'under 40 days: no figure');
});

test('markets: the site\'s look (owner: "use the normal theme of the other pages")', () => {
  const h = src('markets.html'), js = src('assets/markets.js');
  assert.match(h, /<link rel="stylesheet" href="assets\/mx-page\.css">/, 'the side pages\' tokens and header');
  assert.match(h, /<\/style>\n<link rel="stylesheet" href="\/assets\/soft\.css">/, 'the Haze finish after the page\'s own styles');
  assert.match(h, /localStorage\.getItem\('msPrefs'\)/, 'light or dark from the desk\'s theme key');
  assert.match(h, /<meta name="color-scheme" content="dark light">/);
  assert.match(h, /<header class="top">/);
  const nav = /<nav class="hdr-sw" aria-label="Site sections">([\s\S]*?)<\/nav>/.exec(h)[1];
  // Markets is for every visitor (15 Dec 2026): the switch shows to a guest with Desk, Charts and Markets; the member's places stay hidden for them
  for (const k of ['Macro', 'ChronosTrade']) assert.match(nav, new RegExp('<a data-mx-members hidden [^>]*>(?:<i[^>]*></i>)?<span>' + k + '</span>'), k + ' is for members');
  for (const k of ['Desk', 'Charts', 'Markets']) assert.doesNotMatch(nav, new RegExp('data-mx-members hidden [^>]*><i aria-hidden="true"></i><span>' + k + '</span>'), k + ' is for everyone');
  assert.deepEqual([...nav.matchAll(/<span>([^<]+)<\/span>/g)].map((m) => m[1]), ['Desk', 'Charts', 'Markets', 'Macro', 'ChronosTrade', 'Astraea', 'Studio', 'Live']);
  assert.match(nav, /<a href="\/markets" class="hdr-mk on" aria-current="page"/, 'Markets is the current place');
  assert.match(nav, /<a href="\/pro" id="lk-chart"/, 'Charts opens the chosen market');
  assert.doesNotMatch(h, /#d4f24a|class="backdrop"|class="blob|backdrop-filter: blur\(var\(--blur\)\)/, 'no Liquid Glass leftovers');
  assert.doesNotMatch(h + js, /rgba\(255, ?255, ?255|#d4f24a|#7ee2a8|#ff8f8f/, 'every colour from the shared tokens');
  assert.match(js, /function theme\(\) \{/, 'the chart reads its colours from the tokens');
  assert.doesNotMatch(h, /class="[^"]*\btile\b/, 'no .tile: the Haze sheet lifts every .tile like a card');
});

test('markets: the range forecast (13 Dec 2026, from the Nasdaq study)', () => {
  const js = src('assets/markets.js'), a = js.indexOf('  function rangeFit(D, now) {'), b = js.indexOf('}  // end rangeFit');
  assert.ok(a > 0 && b > a, 'rangeFit is in the page script');
  const rangeFit = new Function(js.slice(a, b + 1) + '; return rangeFit;')();
  // a market whose log range follows an AR(1): each day's range persists at 0.6 around its long-run level
  let seed = 11; const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296), gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
  const mu = Math.log(0.012), D = []; let yv = mu;
  for (let i = 0; i < 600; i++) { yv = mu + 0.6 * (yv - mu) + 0.25 * gauss(); const r = Math.exp(yv); D.push({ time: 1.7e9 + i * 86400, open: 100, high: 100 * (1 + r / 2), low: 100 * (1 - r / 2), close: 100 }); }
  const done = rangeFit(D, D[D.length - 1].time + 2 * 86400);   // the last candle is a complete day: the forecast is for the next full day
  assert.ok(done && !done.live && done.n >= 590);
  assert.ok(done.fc > 0.004 && done.fc < 0.04, 'a range near the market\'s own level: ' + done.fc);
  assert.ok(done.lo < done.fc && done.fc < done.hi && done.k75 < done.k90 && done.k75 > 0, 'band and the two stop distances are ordered');
  // the forecast follows the last days: after a very wide day the next range is forecast wider than after a very narrow one
  const wide = D.slice(0, -1).concat([{ time: D.at(-1).time, open: 100, high: 104, low: 96, close: 100 }]), narrow = D.slice(0, -1).concat([{ time: D.at(-1).time, open: 100, high: 100.1, low: 99.9, close: 100 }]);
  assert.ok(rangeFit(wide, wide.at(-1).time + 2 * 86400).fc > rangeFit(narrow, narrow.at(-1).time + 2 * 86400).fc * 1.15, 'persistence: wide day -> wider forecast');
  // a candle younger than a day is today's: it is left out of the fit and its range so far is reported
  const live = rangeFit(D, D[D.length - 1].time + 3600); assert.ok(live.live && live.open === 100 && live.hiNow > live.loNow && live.n === done.n - 1);
  // 1 day in 4 / 1 in 10: the market's own adverse moves in units of the forecast come out near their 75th and 90th percentiles
  assert.ok(done.k90 > done.k75 * 1.1, 'the 1-in-10 stop is wider');
  assert.ok(done.hit(0.0001) > done.hit(0.006) && done.hit(0.006) > done.hit(0.03) && done.hit(0.5) === 0, 'the hit rate falls as the stop moves out');
  assert.equal(rangeFit(D.slice(0, 60), D[59].time + 2 * 86400), null, 'too little history: no forecast');
  assert.match(js, /Today\\'s expected range/); assert.match(js, /1 day in 4/); assert.match(js, /a planning aid, not a signal/);
});

test('Markets is open to every visitor: the guest page links to it and to the gold chart', () => {
  const d = fs.readFileSync('market-structure.html', 'utf8'), g = /<section class="view" id="v-guest"[\s\S]*?<\/section>/.exec(d)[0];
  assert.match(g, /<nav class="g-places" aria-label="Open"><a href="\/markets">/);
  assert.match(g, /<a href="\/pro\?s=xauusd">/);
  assert.doesNotMatch(d, /perms\.markets|MS_PERM_KEYS = \[[^\]]*'markets'/, 'no permission gates Markets');
});
