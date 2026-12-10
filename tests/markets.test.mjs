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
  const fx = [...js.matchAll(/(majors|crosses|exotics): '([a-z ]+)'/g)].flatMap((m) => m[2].split(' '));
  const other = [...js.matchAll(/\['([a-z0-9]+)', '[^']+', \d, '(?:Metals|Indices|Energy)'/g)].map((m) => m[1]);
  assert.ok(fx.length >= 30 && other.length >= 15);
  for (const k of [...fx, ...other]) assert.ok(SYM[k], k + ' is not an OANDA key');
});

test('honest words: a reading, not advice, not a tested edge; members-only data through /cdata', () => {
  const h = src('markets.html'), js = src('assets/markets.js');
  assert.match(h, /not advice and not a tested edge/);
  assert.match(js, /neither is a tested edge on its own/);
  assert.match(js, /did not find an edge/);
  assert.match(js, /fetch\('\/cdata\/' \+ p, \{ credentials: 'same-origin'/);
  assert.match(js, /window\.MX_ME/);
  assert.doesNotMatch(js, /localStorage\.setItem\('(?!mkLast|mkHz|mkSp)/, 'only the last market, the horizon and the strength period are kept in the browser');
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
  assert.match(js, /'expected for the ' \+ day\(x\.past\.t\)/);
});

test('currency strength: the eight majors from the seven dollar pairs, each against the other seven (10 Dec 2026)', async () => {
  const h = src('markets.html'), js = src('assets/markets.js');
  assert.match(h, /id="st-t"><span class="h-ico" aria-hidden="true">⇅<\/span>Currency strength/);
  assert.match(h, /"fund fund fund fund" "ck ck ck ck" "str str str str" "chart chart chart chart"/);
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
  assert.match(js, /'Forex majors', 'Metals', 'Indices', 'Crypto'/);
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
  assert.match(h, /"fund fund fund fund" "ck ck ck ck" "str str str str"/);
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
  const nav = /<nav class="hdr-sw" data-mx-members hidden aria-label="Site sections">([\s\S]*?)<\/nav>/.exec(h)[1];
  assert.deepEqual([...nav.matchAll(/<span>([^<]+)<\/span>/g)].map((m) => m[1]), ['Desk', 'Charts', 'Markets', 'Macro', 'ChronosTrade', 'Live', 'Profile']);
  assert.match(nav, /<a href="\/markets" class="hdr-mk on" aria-current="page"/, 'Markets is the current place');
  assert.match(nav, /<a href="\/pro" id="lk-chart"/, 'Charts opens the chosen market');
  assert.doesNotMatch(h, /#d4f24a|class="backdrop"|class="blob|backdrop-filter: blur\(var\(--blur\)\)/, 'no Liquid Glass leftovers');
  assert.doesNotMatch(h + js, /rgba\(255, ?255, ?255|#d4f24a|#7ee2a8|#ff8f8f/, 'every colour from the shared tokens');
  assert.match(js, /function theme\(\) \{/, 'the chart reads its colours from the tokens');
  assert.doesNotMatch(h, /class="[^"]*\btile\b/, 'no .tile: the Haze sheet lifts every .tile like a card');
});
