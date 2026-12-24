// node --test tests/first-prints.test.mjs : the first print of a US release from the FRED series on file (24 Dec 2026)
import test from 'node:test';
import assert from 'node:assert/strict';
import { build, printOf, printed1 } from '../council/redfolder.mjs';
import { attachPrints, releaseCheck } from '../council/veteran.mjs';
import { releaseSeries } from '../council/macro.mjs';
import * as PR from '../council/prep-record.mjs';
const T = (s) => Date.parse(s) / 1000, t = T('2026-12-23T13:30:00Z');
const rel = (at, more = {}) => ({ day: at.slice(0, 10), at, series: { PCEPILFE: [['2026-10-01', 131.387], ['2026-11-01', 131.71]], PAYEMS: [['2026-10-01', 159000], ['2026-11-01', 159150]],
  A191RL1Q225SBEA: [['2026-04-01', 2.2], ['2026-07-01', 4.3]], DFEDTARU: [['2026-12-08', 4], ['2026-12-09', 4], ['2026-12-10', 4.25]] }, ...more });
test('a print is read only after its release, in the calendar\'s own form', () => {
  const r = rel('2026-12-23T15:10:00Z');
  assert.equal(printOf(r, 'Core PCE Price Index m/m', 'USD', t), '0.2%'); assert.equal(printOf(r, 'Final GDP q/q', 'USD', t), '4.3%');
  assert.equal(printOf(r, 'Non-Farm Employment Change', 'USD', T('2026-12-04T13:30:00Z')), '150K'); assert.equal(printOf(r, 'Federal Funds Rate', 'USD', T('2026-12-09T19:00:00Z')), '4.25%');
  assert.equal(printOf(rel('2026-12-23T00:05:00Z'), 'Final GDP q/q', 'USD', t), null, 'last month\'s estimate is not this one\'s print');
  assert.equal(printOf(rel('2026-12-23T15:10:00Z', { kept: { A191RL1Q225SBEA: '2026-12-22T15:00:00Z' } }), 'Final GDP q/q', 'USD', t), null, 'a series that failed keeps its own time');
  const early = rel('2026-12-09T21:00:00Z'); early.series.DFEDTARU.pop(); assert.equal(printOf(early, 'Federal Funds Rate', 'USD', T('2026-12-09T19:00:00Z')), null, 'the old rate is not the decision');
  assert.equal(printOf(r, 'GDP m/m', 'GBP', t), null); assert.equal(printOf(r, 'Unemployment Rate', 'AUD', t), null);
});
test('the first print is attached once, inside its 48 hours', () => {
  const rec = (event) => ({ event, country: 'USD', scheduledUtc: new Date(t * 1000).toISOString(), expectation: { consensus: '0.3%', capturedAtUtc: '2026-12-20T00:00:00Z' }, firstPrint: null });
  const r = rel('2026-12-23T15:10:00Z'), a = attachPrints([rec('Core PCE Price Index m/m')], r, t + 7200)[0]; assert.equal(a.firstPrint.value, '0.2%'); assert.equal(releaseCheck(a, {}, t + 7200).surprise, -0.1);
  const later = rel('2026-12-24T15:10:00Z'); later.series.PCEPILFE[1][1] = 140; assert.equal(attachPrints([a], later, t + 9e4)[0], a, 'a revision never replaces it');
  assert.equal(attachPrints([rec('Core PCE Price Index m/m')], r, t + 49 * 3600)[0].firstPrint, null); assert.equal(attachPrints([rec('Final GDP q/q')], r, t - 60)[0].firstPrint, null);
  const jobs = { ...rec('Non-Farm Employment Change'), scheduledUtc: '2026-12-04T13:30:00.000Z', expectation: { consensus: '120K', capturedAtUtc: '2026-12-01T00:00:00Z' } };
  const j = releaseCheck(attachPrints([jobs], rel('2026-12-04T15:10:00Z'), T('2026-12-04T16:00:00Z'))[0]); assert.equal(j.surprise, 30); assert.equal(j.unit, 'K');
});
test('GDP: the second and third estimates are read from the quarter they estimate', () => {
  const cap = (title, at) => ({ title, country: 'USD', at, consensus: '3.5%', previous: '3.4%' });
  const R = build({ inputs: {}, rel: rel('2026-12-24T00:05:00Z'), captured: [cap('Prelim GDP q/q', '2026-11-25T13:30:00Z'), cap('Final GDP q/q', '2026-12-23T13:30:00Z')], now: t + 86400 }).study.GDP.rows;
  assert.deepEqual(R.map((r) => [r.day, r.fields[0].actual, r.fields[0].prev]), [['2026-12-23', 4.3, 3.4], ['2026-11-25', 4.3, 3.4]]);
});
test('a 0.25 rounded from 0.2458 is the published 0.2, not 0.3', () => {
  const r = rel('2026-12-24T00:05:00Z'); assert.equal(printed1(0.25, r, 'PCE', true, '2026-11'), 0.2); assert.equal(printed1(0.24, r, 'PCE', true, '2026-11'), 0.2);
  assert.equal(printed1(0.25, null, 'PCE', true, '2026-11'), 0.3); assert.equal(printed1(0.35, r, 'PCE', true, '2026-11'), 0.4, 'a revised index does not decide');
  const x = { id: 'PCE:2026-11:core', type: 'PCE', core: true, month: '2026-11', t, consensus: 0.2, side: 'above', actual: 0.25, print: 0.3, actualSide: 'above', hit: true };
  const y = PR.resolve([x], null, t + 9e4, r)[0]; assert.equal(y.print, 0.2); assert.equal(y.hit, null); assert.equal(y.actual, 0.25); assert.deepEqual(PR.resolve([y], null, t + 9e4, r)[0], y);
});
test('the release series are read twice a day: once early, once after the US releases', async () => {
  let n = 0; const f = async () => { n++; return { ok: true, status: 200, text: async () => 'observation_date,X\n2026-10-01,1\n2026-11-01,2\n' }; };
  const a = await releaseSeries(f, T('2026-12-23T00:10:00Z'), null, true), k = n; assert.equal(await releaseSeries(f, T('2026-12-23T14:59:00Z'), a, true), a); assert.equal(n, k);
  const b = await releaseSeries(f, T('2026-12-23T15:01:00Z'), a, true); assert.equal(b.late, true); assert.equal(n, 2 * k); assert.equal(await releaseSeries(f, T('2026-12-23T23:00:00Z'), b, true), b);
});
