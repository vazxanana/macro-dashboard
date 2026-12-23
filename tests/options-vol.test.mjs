// Council · options market (council/options-vol.mjs, 11 Dec 2026): the few fields kept from CondorEdge's keyless feeds, the wrong-pair
// trap, the call-minus-put sign, a failed feed keeping its last entry, and the loop's line. Offline: small copies of the real shapes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as O from '../council/options-vol.mjs';

const NOW = new Date('2026-12-11T00:20:00Z');
const FX = { status: 'ok', pair: 'EURUSD', atm_vol_pct: 6.84, atm_vol_1m_pct: 6.85, rr_25d_pct: -0.34, rr_25d_1m_pct: -0.35, updated_at: '2026-12-11T00:16:14Z' };
const GOLD = { status: 'ok', asset: 'GOLD', atm_vol_pct: 28.85, rr_25d_pct: -1.85, vol_feed_freshness: 'rth_eod_settlement', timeliness: { as_of_utc: '2026-12-11T00:12:08Z' } };
const NDX = { symbol: 'NDX', atm_iv_pct: 29.2, active_expiry: '2027-01-15', updated_at: '2026-12-11T00:13:51Z', expiry_kpis: { atm_iv_pct: 29.2, iv_25d_put_pct: 32.63, iv_25d_call_pct: 26.68, skew_25d: 5.95 } };
const BTC = { asset: 'BTC', atm_iv_30d_pct: 67.77, rr_25d_pct: -15.9, updated_at_utc: '2026-12-11T00:16:06Z' };

test('each kind of feed is cut down to implied volatility, the risk reversal, tenor, time and basis', () => {
  assert.deepEqual(O.distil('fx', 'EURUSD', FX, NOW), { iv: 6.85, rr: -0.35, tenor: 'about a month out', at: '2026-12-11T00:16:14.000Z', basis: 'model' });
  assert.deepEqual(O.distil('commodity', 'GOLD', GOLD, NOW), { iv: 28.85, rr: -1.85, tenor: 'the nearest expiry', at: '2026-12-11T00:12:08.000Z', basis: 'settlement' });
  assert.deepEqual(O.distil('crypto', 'BTC', BTC, NOW), { iv: 67.77, rr: -15.9, tenor: '30 days out', at: '2026-12-11T00:16:06.000Z', basis: 'quotes' });
});

test('an index reports call minus put, so a fall-protection premium reads as a minus (the feed gives put minus call)', () => {
  const d = O.distil('index', 'NDX', NDX, NOW);
  assert.equal(d.rr, -5.95); assert.equal(d.iv, 29.2); assert.equal(d.tenor, '35 days out, to 15 Jan 2027'); assert.equal(d.basis, 'quotes');
});

test('a feed that answers for another market, or carries no volatility, is dropped (an unsupported FX pair answers with EUR/USD)', () => {
  assert.equal(O.distil('fx', 'USDCHF', FX, NOW), null);
  assert.equal(O.distil('commodity', 'SILVER', GOLD, NOW), null);
  assert.equal(O.distil('fx', 'EURUSD', { ...FX, status: 'error' }, NOW), null);
  assert.equal(O.distil('crypto', 'BTC', { asset: 'BTC' }, NOW), null);
  assert.equal(O.distil('crypto', 'BTC', { ...BTC, atm_iv_30d_pct: 9999 }, NOW), null);
  assert.equal(O.distil('index', 'SPX', null, NOW), null);
});

test('a failed feed keeps its last good entry; the file carries the credit line and a link per market', () => {
  const prev = { markets: { eur: { iv: 6, rr: -0.2, tenor: 'about a month', at: '2026-12-10T00:00:00.000Z', basis: 'model' }, xau: { iv: 27, rr: -1, tenor: 'x', at: 'y', basis: 'quotes' } } };
  const out = O.build({ xau: { iv: 28.85, rr: -1.85, tenor: 'the nearest expiry', at: 'z', basis: 'settlement' } }, prev, '2026-12-11T00:20:00Z');
  assert.equal(out.markets.xau.iv, 28.85, 'a fresh entry wins');
  assert.equal(out.markets.eur.iv, 6, 'the old entry stays');
  assert.equal(out.markets.btc, undefined, 'no entry and no old entry: no row');
  assert.match(out.credit, /Source: CondorEdge/);
  assert.equal(out.markets.xau.url, 'https://condoredge.com/commodities-options');
  assert.equal(out.markets.eur.name, 'EUR/USD');
});

test('every Markets key the job lists is one the page has, and the urls are the keyless feeds', () => {
  const js = fs.readFileSync(new URL('../assets/markets.js', import.meta.url), 'utf8');
  for (const k of Object.keys(O.FEEDS)) assert.ok(new RegExp(`'${k}'`).test(js) || ['eur', 'gbp', 'jpy', 'aud', 'cad'].includes(k), k);
  assert.equal(O.feedUrl('fx', 'EURUSD'), 'https://condoredge.com/api/options-surfaces/fx?pair=EURUSD');
  assert.equal(O.feedUrl('crypto', 'BTC'), 'https://condoredge.com/api/crypto-options/surface?asset=BTC');
  assert.ok(!/api[_-]?key|token|Bearer|apikey/i.test(fs.readFileSync(new URL('../council/options-vol.mjs', import.meta.url), 'utf8')), 'no key of any kind');
});

test('the loop runs it every sixth round, after the central bank rates, and a failure never stops the round', () => {
  const y = (fs.readFileSync(new URL('../.github/workflows/council.yml', import.meta.url), 'utf8') + fs.readFileSync(new URL('../council/markets-jobs.sh', import.meta.url), 'utf8'));
  const a = y.indexOf('node council/cbrates.mjs data'), b = y.indexOf('node council/options-vol.mjs data');
  assert.ok(a > 0 && b > a);
  assert.match(y.slice(b - 80, b + 140), /i % 6\)\) -eq 1.*options-vol\.mjs data \|\| echo/);
});

// ---- the Markets page's side (assets/markets.js, markets.html)
const js = fs.readFileSync(new URL('../assets/markets.js', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../markets.html', import.meta.url), 'utf8');
const optRead = (() => { const i = js.indexOf('  function optRead('); return new Function('num', js.slice(i, js.indexOf('\n  }\n', i) + 4) + '\nreturn optRead;')((v) => v != null && isFinite(+v)); })();

test('the expected day is the implied volatility over the square root of 252 days', () => {
  assert.equal(optRead({ iv: 15.87, rr: 0 }, 10, false).sig.toFixed(2), '1.00');
});

test('options against the last 20 days: rougher, calmer or level', () => {
  assert.equal(optRead({ iv: 30, rr: 0 }, 20, false).vs, 'rougher');
  assert.equal(optRead({ iv: 15, rr: 0 }, 20, false).vs, 'calmer');
  assert.equal(optRead({ iv: 21, rr: 0 }, 20, false).vs, 'level');
  assert.equal(optRead({ iv: 21, rr: 0 }, null, false).vs, null);
});

test('which side costs more: put-rich is a fall-protection premium, call-rich a rise premium, and a turned-round pair flips', () => {
  assert.match(optRead({ iv: 29, rr: -5.95 }, 18, false).skew, /^Protection against a fall costs clearly more/);
  assert.match(optRead({ iv: 28.85, rr: -1.85 }, 32, false).skew, /^Protection against a fall costs a little more/);
  assert.match(optRead({ iv: 60, rr: 3.5 }, 79, false).skew, /^Bets on a rise cost a little more/);
  assert.match(optRead({ iv: 64, rr: 3.14 }, 79, false).skew, /cost about the same/, 'natural gas today sits just under the line');
  assert.match(optRead({ iv: 6.8, rr: -0.1 }, 5, false).skew, /cost about the same/);
  // USD/JPY: puts on the pair (the dollar falling) are calls on the yen, so for the yen the sign turns round
  assert.match(optRead({ iv: 7.16, rr: -1.19 }, 7, true).skew, /^Bets on a rise cost clearly more/);
  assert.equal(optRead({ iv: 7.16, rr: -1.19 }, 7, true).rr, 1.19);
  assert.equal(optRead({ iv: 7, rr: null }, 7, false).skew, null);
});

test('the page loads the file with the council\'s files (members only), draws the card after them, hides it on a new pick, and credits the source', () => {
  assert.ok(js.includes("cdata('macro/options.json')") && js.includes('opt: x[6]'));
  assert.match(js, /drawCheck\(\); drawOptions\(c\);/);
  assert.match(js, /if \(\$\('opcard'\)\) \$\('opcard'\)\.hidden = true;/);
  assert.match(js, /Source: <a href="[^"]*" target="_blank" rel="noopener noreferrer">CondorEdge<\/a>\. A reading of option prices, not advice and not a tested edge\./);
  assert.match(html, /<section class="card glass c-opt" id="opcard"[^>]*hidden>/);
  for (const t of ['"news news news news" "opt opt corr corr"', '"news news" "opt corr"', '"news" "opt" "corr"']) assert.ok(html.includes(t), t); assert.match(html, /c-opt" id="opcard" data-t="nw"|c-opt" data-t="nw" id="opcard"|c-opt" data-t="nw"/);
  assert.ok(html.includes('Options market (members)'), 'named in the sources panel');
});

test('crypto trades every day, so its yearly volatility is spread over 365 days (23 Dec 2026)', () => {
  assert.equal(optRead({ iv: 59.05, rr: 0 }, 50, false, 365).sig.toFixed(2), '3.09');
  assert.match(js, /yearDays = function \(k\) \{ return isCry\(k\) \? 365 : 252; \}/); assert.match(js, /optRead\(o, rv, flip, yearDays\(S\.k\)\)/);
  assert.doesNotMatch(js, /v20 \* Math\.sqrt\(252\)/);
});
