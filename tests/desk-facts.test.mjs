// The market facts endpoint (9 Dec 2026): owner only, no model, quotes the knowledge layer and the news wire. Offline.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const H = require('../api/desk-facts.js');
const res = () => { const r = { code: 0, body: null, setHeader() {}, status(c) { r.code = c; return r; }, json(b) { r.body = b; return r; } }; return r; };
const files = {
  'macro/events.json': [{ key: 'USD|Federal Funds Rate', at: '2026-12-09T19:00:00.000Z', forecast: '4.25%', previous: '4.00%', actual: null }, { key: 'USD|Federal Funds Rate', at: '2026-10-28T19:00:00.000Z', forecast: '4.00%', previous: '4.00%', actual: '4.00%' }, { key: 'USD|Federal Funds Rate', at: '2027-01-28T19:00:00.000Z', forecast: '4.25%', previous: '4.25%', actual: null }],
  'macro/cot.json': { markets: [{ k: 'eur', who: 'leveraged funds', asOf: '2026-12-01', net: -62701, long: 1, short: 2, pct: 4, pctWeeks: 156, chg1: -6478, quote: null }] },
  'macro/cache.json': { fred: { DGS2: [['2026-12-07', 3.5], ['2026-12-08', 3.57]], DGS10: [['2026-12-08', 4.16]] } } };
const read = async (p) => files[p] || (p === 'macro/forecast.json' ? { press: [{ title: 'ECB holds rates', at: '2026-12-08T10:00:00Z', source: 'FT' }, { title: 'Fed speakers', at: '2026-12-07T10:00:00Z', source: 'FT' }] } : null);
const run = async (who, q) => { const r = res(); await H.handle({ method: 'GET', query: q, headers: {} }, r, { env: {}, who: async () => who, read, now: () => Date.parse('2026-12-09T12:00:00Z') }); return r; };
test('owner only', async () => {
  assert.equal((await run(null, { market: 'eurusd' })).code, 401);
  assert.equal((await run({ u: 'bob' }, { market: 'eurusd' })).code, 403);
});
test('a pair gives both currencies, with its own headlines', async () => {
  const r = await run({ u: 'owner' }, { market: 'EURUSD' }); assert.equal(r.code, 200); assert.equal(r.body.known, true);
  assert.deepEqual(r.body.currencies.map((c) => c.code), ['EUR', 'USD']);
  assert.ok(r.body.currencies[0].drivers.length && r.body.currencies[0].institutions.length && r.body.currencies[0].releases.length);
  assert.match(JSON.stringify(r.body.currencies[0].headlines), /ECB/);
});
test('rates, positioning and yields come from the desk files', async () => {
  const r = await run({ u: 'owner' }, { market: 'EURUSD' }), eur = r.body.currencies[0], usd = r.body.currencies[1];
  assert.deepEqual(eur.rate, { name: 'Main Refinancing Rate', next: null, lastPrint: null }); assert.equal(eur.positioning.net, -62701); assert.deepEqual(eur.yields, []);
  assert.equal(usd.rate.next.at, '2026-12-09T19:00:00.000Z'); assert.equal(usd.rate.next.expected, '4.25%'); assert.equal(usd.rate.lastPrint.actual, '4.00%');
  assert.deepEqual(usd.yields.map((y) => y.value), [3.57, 4.16]);   // the newest row of each series; a missing series is left out
});
test('bitcoin carries its halving reading; an unknown market is not known', async () => {
  const b = await run({ u: 'owner' }, { market: 'btcusd' }); assert.ok(b.body.currencies.find((c) => c.code === 'BTC').halving.last);
  assert.equal((await run({ u: 'owner' }, { market: 'zzz' })).body.known, false);
});
test('a decision that has passed without a result is named, never "none on the calendar" (23 Dec 2026)', async () => {
  const f = { 'macro/events.json': [{ key: 'GBP|Official Bank Rate', at: '2026-11-05T12:00:00.000Z', forecast: '4.00%', previous: '3.75%', actual: '4.00%' }, { key: 'GBP|Official Bank Rate', at: '2026-12-08T12:00:00.000Z', forecast: '4.25%', previous: '4.00%', actual: null }, { key: 'JPY|BOJ Policy Rate', at: '2026-12-18T03:30:00.000Z', forecast: '<1.50%', previous: '<1.25%', actual: null }],
    'macro/cbrates.json': { rates: { GBP: { rate: 4, asOf: '2026-12-07', changed: '2026-11-05', prev: 3.75 }, JPY: { rate: 'x' } } } };
  const r = res(); await H.handle({ method: 'GET', query: { market: 'gbpjpy' }, headers: {} }, r, { env: {}, who: async () => ({ u: 'owner' }), read: async (p) => f[p] || null, now: () => Date.parse('2026-12-09T12:00:00Z') });
  const [gbp, jpy] = r.body.currencies; assert.equal(gbp.rate.lastPrint.at.slice(0, 10), '2026-12-08'); assert.equal(gbp.rate.lastPrint.actual, ''); assert.equal(gbp.rate.lastPrint.expected, '4.25%');
  assert.equal(gbp.policy.rate, 4); assert.equal(jpy.policy, null); assert.equal(jpy.rate.next.at.slice(0, 10), '2026-12-18');
});
test('the panel: a failed read is said and tried again; a late answer never lands on another market', () => {
  const p = fs.readFileSync(new URL('../assets/cp-fund.js', import.meta.url), 'utf8');
  assert.doesNotMatch(p, /draw\(null\)/); assert.match(p, /if \(k === cur && shown\) draw\(j\)/); assert.match(p, /k === cur && shown && !had\) lost\(\)/); assert.match(p, /'Try again'/);
});
test('registered in the worker and linked on the charts page', () => {
  const w = fs.readFileSync(new URL('../cloudflare/src/worker.mjs', import.meta.url), 'utf8'); assert.match(w, /'desk-facts': deskFacts/);
  assert.match(fs.readFileSync(new URL('../charts-pro.html', import.meta.url), 'utf8'), /assets\/cp-fund\.js/);
});
