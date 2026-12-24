// The Aureum Desk chatbot's knowledge layer (9 Dec 2026): pure, offline.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const K = createRequire(import.meta.url)('../api/_desk-knowledge.js');

test('every currency has a full profile, no current figure, and a central bank only where one exists', () => {
  assert.deepEqual(K.ORDER, Object.keys(K.CURRENCIES));
  for (const c of K.ORDER) { const p = K.profile(c);
    assert.ok(p.name && p.drivers.length >= 4 && p.institutions.length >= 3 && p.releases.length >= 3 && p.cycle, c);
    assert.ok(p.asset === 'currency' ? !!p.bank && p.meets >= 4 : p.bank === null, c + ' bank only for a currency');
    assert.doesNotMatch(JSON.stringify(p), /\d+\.\d+\s?%|\$\s?\d/, c + ' holds no price or rate'); }
  assert.equal(K.profile('nope'), null);
});

test('the halving cycle is calendar arithmetic and says it is a small sample', () => {
  const c = K.cycleOf('2026-12-09');
  assert.equal(c.last.n, 4); assert.equal(c.last.date, '2024-04-20'); assert.equal(c.daysSince, 963); assert.equal(c.monthsSince, 32);
  assert.equal(c.next.estimated, true); assert.equal(c.next.estimate, '2028-04-17'); assert.ok(c.next.daysAway > 400 && c.next.daysAway < 500);
  assert.match(c.stage, /after the halving/); assert.match(c.note, /small sample/);
  assert.deepEqual(c.pastHighs.map((h) => Math.round(h.daysAfterHalving / 30.44)), [12, 17, 18]);
  assert.equal(K.cycleOf('2024-04-20').daysSince, 0); assert.equal(K.cycleOf('2011-01-01').before, true); assert.equal(K.cycleOf('2026-12-9'.replace('-9', '-x')), null);
  assert.deepEqual(K.HALVINGS.map((h) => h.reward), [25, 12.5, 6.25, 3.125]);
});

test('a question names its currencies by code, name or shorthand; a pair names two', () => {
  assert.deepEqual(K.aboutQuestion('What moves EUR/USD after the ECB?'), ['EUR', 'USD']);
  assert.deepEqual(K.aboutQuestion('why did the yen rally on the BoJ'), ['JPY']);
  assert.deepEqual(K.aboutQuestion('is gold or bitcoin the better haven'), ['XAU', 'BTC']);
  assert.deepEqual(K.aboutQuestion('how is the weather'), []);
  assert.equal(K.aboutQuestion('USD EUR GBP JPY AUD').length, 3);
});

test('headlines go to the currencies they are about, newest first, capped', () => {
  const rows = [{ title: 'Fed holds rates as payrolls beat', at: '2026-12-09T10:00:00Z' }, { title: 'ECB signals a pause, euro slips', at: '2026-12-09T11:00:00Z' },
    { title: 'Gold climbs as the dollar eases', at: '2026-12-09T12:00:00Z', source: 'wire' }, { title: 'Bitcoin ETF flows turn positive', at: '2026-12-08T09:00:00Z' }, { title: 'Nothing here' }, null, { at: 'x' }];
  const h = K.headlinesBy(rows, 2);
  assert.deepEqual(h.USD.map((x) => x.title), ['Gold climbs as the dollar eases', 'Fed holds rates as payrolls beat']);
  assert.equal(h.EUR.length, 1); assert.equal(h.XAU[0].source, 'wire'); assert.equal(h.BTC.length, 1); assert.equal(h.CHF.length, 0);
  assert.deepEqual(K.currenciesIn('Bank of Japan and the Bank of England'), ['GBP', 'JPY']);
  assert.deepEqual(K.currenciesIn('a federation of reds'), [], 'no match inside another word');
});

test('only bitcoin carries the halving reading in its profile', () => {
  assert.ok(K.profile('btc', '2026-12-09').halving.daysSince > 0); assert.equal(K.profile('USD').halving, undefined);
});

test('a name counts only as a whole word: France is not the franc, Goldman is not gold', () => {
  for (const t of ['France budget vote fails', 'San Francisco opens a new port', 'Franchise sales slump', 'Goldman Sachs cuts its target', 'Golden Globes', 'Pounded by storms']) assert.deepEqual(K.currenciesIn(t), [], t);
  const on = { 'Swiss franc firms': 'CHF', "Japan's exports rise": 'JPY', 'Japanese wages rise': 'JPY', 'Australian jobs beat': 'AUD', 'German Ifo falls': 'EUR', 'UK CPI rises': 'GBP', 'U.K. wages cool': 'GBP', 'U.S. inflation cools': 'USD', 'US inflation cools': 'USD', 'Gilts sell off': 'GBP', 'Gold ETF flows turn negative': 'XAU', 'San Francisco Fed president speaks': 'USD', 'Treasuries rally': 'USD' };
  for (const [t, c] of Object.entries(on)) assert.deepEqual(K.currenciesIn(t), [c], t);
});

test('a pair written as one word names both of its currencies', () => {
  assert.deepEqual(K.aboutQuestion('What moves EURUSD?'), ['EUR', 'USD']); assert.deepEqual(K.aboutQuestion('why is gbpjpy falling'), ['GBP', 'JPY']);
  assert.deepEqual(K.aboutQuestion('xauusd this week'), ['XAU', 'USD']); assert.deepEqual(K.aboutQuestion('btcusd'), ['BTC', 'USD']); assert.deepEqual(K.aboutQuestion('nas100 today'), ['USD']);
});
