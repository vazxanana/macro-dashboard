// Who is positioned (11 Dec 2026): council/positioning.mjs and the Markets card built from macro/positioning.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as P from '../council/positioning.mjs';

const wk = (i) => new Date(Date.UTC(2023, 0, 3) + i * 7 * 86400e3).toISOString().slice(0, 10);
const row = (code, name, i, L, S, oi, ds = 'dis') => ({ cftc_contract_market_code: code, contract_market_name: name, report_date_as_yyyy_mm_dd: wk(i) + 'T00:00:00.000',
  [ds === 'dis' ? 'm_money_positions_long_all' : 'lev_money_positions_long_all']: String(L), [ds === 'dis' ? 'm_money_positions_short_all' : 'lev_money_positions_short_all']: String(S), open_interest_all: String(oi) });
const series = (code, name, n, f, ds) => Array.from({ length: n }, (_, i) => row(code, name, i, 100000 + f(i), 50000, 500000, ds));
const wti = P.MARKETS.find((m) => m.k === 'wtico');

test('rows keep the contract the code names and drop another one under the same code', () => {
  const good = series('067651', 'WTI-PHYSICAL', 60, (i) => i * 100), wrong = series('067651', 'SOMETHING ELSE', 60, () => 0);
  assert.equal(P.rowsFor(wti, good).length, 60); assert.equal(P.rowsFor(wti, wrong).length, 0); assert.equal(P.rowsFor(wti, series('999999', 'WTI-PHYSICAL', 60, () => 0)).length, 0);
  assert.equal(P.rowsFor(wti, null).length, 0);
  assert.ok(P.rowsFor(wti, good).every((r, i, a) => i === 0 || a[i - 1].t < r.t));
});

test('the summary gives net, share of open interest, percentile and the changes; too little history gives nothing', () => {
  const rows = P.rowsFor(wti, series('067651', 'WTI-PHYSICAL', 80, (i) => i * 1000)), s = P.summarize(wti, rows);
  assert.equal(s.k, 'wtico'); assert.equal(s.who, 'managed money'); assert.equal(s.net, 100000 + 79000 - 50000); assert.equal(s.oi, 500000); assert.equal(s.pctOI, Math.round(s.net / 500000 * 1000) / 10);
  assert.equal(s.pct, 100); assert.equal(s.chg1, 1000); assert.equal(s.chg4, 4000); assert.equal(s.hist.length, 26); assert.deepEqual(s.also, ['bco']);
  assert.equal(P.summarize(wti, rows.slice(0, 20)), null); assert.equal(P.summarize(wti, []), null);
});

test('financial futures read leveraged funds, and the build lists only markets that had rows', () => {
  const btc = P.MARKETS.find((m) => m.k === 'btc'), r = P.rowsFor(btc, series('133741', 'BITCOIN - CHICAGO MERCANTILE EXCHANGE', 60, () => 0, 'tff'));
  const o = P.build({ btc: r, wtico: [] }, '2026-12-11T00:00:00Z'); assert.deepEqual(Object.keys(o.markets), ['btc']); assert.equal(o.markets.btc.who, 'leveraged funds');
  assert.match(o.src, /CFTC/); assert.ok(!/api[_-]?key|token|Bearer/i.test(fs.readFileSync(new URL('../council/positioning.mjs', import.meta.url), 'utf8')));
});

test('run keeps a fresh file, writes the new one atomically, keeps an old entry whose report failed, and refuses a near-empty answer', async () => {
  const dir = fs.mkdtempSync('/tmp/pos-'); const f = dir + '/macro/positioning.json';
  const fake = (ok) => async (url) => ({ ok, status: ok ? 200 : 500, json: async () => {
    const dis = /72hh-3qpy/.test(url);
    return dis ? [].concat(...P.MARKETS.filter((m) => m.ds === 'dis').map((m) => series(m.code, m.label.toUpperCase().replace('CRUDE OIL', 'CRUDE OIL'), 60, (i) => i * 10))) : [].concat(...P.MARKETS.filter((m) => m.ds === 'tff').map((m) => series(m.code, m.label.toUpperCase().replace('US DOLLAR INDEX', 'U.S. DOLLAR INDEX').replace('DOW JONES', 'DJIA'), 60, (i) => i * 10, 'tff')));
  } });
  const logs = []; const out = await P.run({ dir, fetchImpl: fake(true), log: (x) => logs.push(x) });
  assert.ok(Object.keys(out.markets).length >= 10, JSON.stringify(Object.keys(out.markets))); assert.ok(fs.existsSync(f)); assert.ok(!fs.existsSync(f + '.tmp'));
  const again = await P.run({ dir, fetchImpl: fake(false), log: (x) => logs.push(x) }); assert.match(logs.join('\n'), /fresh, kept/); assert.equal(again.at, out.at);
  const dir2 = fs.mkdtempSync('/tmp/pos-'); await assert.rejects(() => P.run({ dir: dir2, fetchImpl: fake(false), log() {} }), /only 0 markets/);
});

// ---- the page's side
const js = fs.readFileSync(new URL('../assets/markets.js', import.meta.url), 'utf8'), html = fs.readFileSync(new URL('../markets.html', import.meta.url), 'utf8');
test('the card is on the page after the drivers, loaded from the file, hidden until a market has an entry, and in the loop', () => {
  assert.ok(html.indexOf('id="pscard"') > html.indexOf('id="drcard"')); assert.match(html, /id="pscard"[^>]*hidden/); assert.match(js, /cdata\('macro\/positioning\.json'\)/);
  assert.match(js, /function drawCouncil\(c\) \{[^\n]*drawPos\(c\); \}/); assert.match(js, /council\(\)\.then\(function \(c\) \{ if \(my === S\.seq\) drawCouncil\(c\); \}\);/); assert.match(js, /if \(\$\('pscard'\)\) \$\('pscard'\)\.hidden = true;/);
  assert.ok(/c-ps"[^>]*data-t="fu"/.test(html) && html.includes('"ps ps ps ps"') && html.includes('"ps ps"') && html.includes('"ps"'));
  const y = (fs.readFileSync(new URL('../.github/workflows/council.yml', import.meta.url), 'utf8') + fs.readFileSync(new URL('../council/markets-jobs.sh', import.meta.url), 'utf8')); assert.match(y, /node council\/positioning\.mjs data/);
});

test('the words: the sentence names the side once and the percentile has an ordinal', () => {
  assert.ok(!/net <b>long<\/b>, (long|short)/.test(js)); assert.match(js, /ord\(e\.pct\) \+ ' percentile'/);
  const g = (name) => { const i = js.indexOf('  function ' + name + '('); return js.slice(i, js.indexOf('\n', i)); };
  const w = new Function(g('posWord') + '\nreturn posWord;')();
  assert.match(w(95), /most long/); assert.match(w(5), /most short/); assert.match(w(50), /middle/); assert.match(w(null), /too little/);
});

test('a week\'s change says what it did to the position, long or short', () => {
  const i = js.indexOf('  function posTurn('), f = new Function(js.slice(i, js.indexOf('\n  }\n', i) + 4) + 'return posTurn;')();
  assert.equal(f(-2942, -253), 'the net short grew'); assert.equal(f(-645, 7030), 'the net short shrank');
  assert.equal(f(500, 100), 'the net long grew'); assert.equal(f(500, -100), 'the net long shrank');
  assert.equal(f(-1775, -17559), 'turned from net long to net short'); assert.equal(f(10, 40), 'turned from net short to net long'); assert.equal(f(5, 0), 'no change');
});
