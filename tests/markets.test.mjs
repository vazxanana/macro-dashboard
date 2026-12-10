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
  assert.doesNotMatch(js, /localStorage\.setItem\('(?!mkLast|mkHz)/, 'only the last market and the horizon are kept in the browser');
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
