// The account chips and the Journal while cTrader does not answer (23 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const js = fs.readFileSync(new URL('../assets/ms-tj.js', import.meta.url), 'utf8');

test('a first read that fails is said, and old figures carry their time', () => {
  assert.match(js, /BAL\.err \? `<a class="tj-chip" href="#journal"[^`]*cTrader not answering<\/a>` : `<span class="tj-chip" aria-busy="true">Accounts…/);
  const src = /const oldAt = (\(\) => [^\n]*);/.exec(js)[1], old = (BAL, on) => new Function('BAL', 'LIVE', 'return (' + src + ')()')(BAL, { on });
  const at = Date.now() - 10 * 60e3; assert.match(old({ err: 1, at }, false), /^\d\d:\d\d$/); assert.equal(old({ err: null, at }, false), ''); assert.equal(old({ err: 1, at }, true), '', 'the stream is running'); assert.equal(old({ err: 1, at: Date.now() - 60e3 }, false), '', 'one missed read'); assert.equal(old({ err: 1, at: 0 }, false), '');
  assert.match(js, /J\.off \? '<b>Your cTrader trades are not shown\.<\/b>/);
});
test('a number that cannot be read is said, never saved as empty', () => { assert.match(js, /const bad = \[\['lots'[^\n]*'entry'[^\n]*'exit'[^\n]*'net'[^\n]*'stop'/); });
test('no lookbehind in the pages\' own scripts: a Safari before 16.4 drops the whole script', () => {
  const dir = new URL('../', import.meta.url), files = fs.readdirSync(new URL('assets/', dir)).filter((f) => /^(ms|cp|mx|studio|markets|mosha|desk|companion|pet-tasks|global|challenge|soft|pwa|bt|charts)[\w-]*\.js$/.test(f)).map((f) => 'assets/' + f).concat(['market-structure.html', 'macro-desk.html', 'markets.html', 'studio.html', 'charts-pro.html', 'live.html']);
  for (const f of files) assert.doesNotMatch(fs.readFileSync(new URL(f, dir), 'utf8').replace(/\/\/ [^\n]*/g, ''), /\(\?<[!=]/, f);
});
