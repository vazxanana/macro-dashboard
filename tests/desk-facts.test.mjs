// The market facts endpoint (9 Dec 2026): owner only, no model, quotes the knowledge layer and the news wire. Offline.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const H = require('../api/desk-facts.js');
const res = () => { const r = { code: 0, body: null, setHeader() {}, status(c) { r.code = c; return r; }, json(b) { r.body = b; return r; } }; return r; };
const read = async (p) => (p === 'macro/forecast.json' ? { press: [{ title: 'ECB holds rates', at: '2026-12-08T10:00:00Z', source: 'FT' }, { title: 'Fed speakers', at: '2026-12-07T10:00:00Z', source: 'FT' }] } : null);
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
test('bitcoin carries its halving reading; an unknown market is not known', async () => {
  const b = await run({ u: 'owner' }, { market: 'btcusd' }); assert.ok(b.body.currencies.find((c) => c.code === 'BTC').halving.last);
  assert.equal((await run({ u: 'owner' }, { market: 'zzz' })).body.known, false);
});
test('registered in the worker and linked on the charts page', () => {
  const w = fs.readFileSync(new URL('../cloudflare/src/worker.mjs', import.meta.url), 'utf8'); assert.match(w, /'desk-facts': deskFacts/);
  assert.match(fs.readFileSync(new URL('../charts-pro.html', import.meta.url), 'utf8'), /assets\/cp-fund\.js/);
});
