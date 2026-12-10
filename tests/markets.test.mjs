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
