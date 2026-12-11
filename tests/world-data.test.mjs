// The country's numbers (11 Dec 2026): council/world-data.mjs (BIS inflation and effective exchange rates, FRED yields and
// unemployment) and the tiles the Markets page builds from macro/world.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as W from '../council/world-data.mjs';

const NOW = new Date('2026-12-11T00:00:00Z');
const bisCsv = (rows) => 'FREQ,REF_AREA,UNIT_MEASURE,TIME_PERIOD,OBS_VALUE\n' + rows.map((r) => `M,${r[0]},771,${r[1]},${r[2]}`).join('\n');

test('a BIS csv becomes a list a month per area, oldest first, and a month with no number is dropped', () => {
  const o = W.byArea(bisCsv([['US', '2026-10', 'NaN'], ['US', '2026-09', '3.7'], ['US', '2026-08', '3.5'], ['MX', '2026-10', '3.75']]));
  assert.deepEqual(o.US, [['2026-08', 3.5], ['2026-09', 3.7]]); assert.deepEqual(o.MX, [['2026-10', 3.75]]);
  assert.deepEqual(W.fredRows('observation_date,X\n2026-09-01,4.4\n2026-10-01,.\n2026-11-01,4.0'), [['2026-09', 4.4], ['2026-11', 4]]);
  assert.deepEqual(W.byArea(''), {});
});

test('inflation keeps the latest month, the one before and three months back, and drops a series gone stale', () => {
  const L = [['2026-06', 3.0], ['2026-07', 3.1], ['2026-08', 3.2], ['2026-09', 3.4], ['2026-10', 3.6]];
  assert.deepEqual(W.cpiOf(L, NOW), { v: 3.6, month: '2026-10', prev: 3.4, ago3: 3.1 });
  assert.equal(W.cpiOf([['2025-04', 37.8]], NOW), null); assert.equal(W.cpiOf([], NOW), null); assert.equal(W.cpiOf(null, NOW), null);
});

test('the real effective rate is set against the mean of its last ten years, and needs eight of them', () => {
  const L = []; for (let i = 0; i < 125; i++) { const d = new Date(Date.UTC(2016, 5 + i, 1)); L.push([d.toISOString().slice(0, 7), i === 124 ? 120 : 100]); }
  const q = W.eerOf(L, NOW); assert.equal(q.month, '2026-10'); assert.equal(q.v, 120); assert.ok(q.vs > 18 && q.vs < 20); assert.equal(q.years, 10);
  assert.equal(W.eerOf(L.slice(-60), NOW), null);
  assert.equal(W.eerOf(L.slice(0, 100), NOW), null);
});

test('the build keeps what a source gave and leaves a currency with nothing out', () => {
  const cpi = { US: [['2026-09', 3.7]], MX: [['2026-10', 3.75]] }, eer = {}, y = { MX: [['2026-09', 9.0], ['2026-10', 9.25]] }, u = { US: [['2026-11', 4.0]] };
  const o = W.build(cpi, eer, y, u, '2026-12-11T00:00:00Z', NOW);
  assert.deepEqual(Object.keys(o.ccys).sort(), ['MXN', 'USD']); assert.equal(o.ccys.MXN.y10.prev, 9); assert.equal(o.ccys.USD.unemp.v, 4); assert.equal(o.ccys.MXN.reer, undefined);
  assert.match(o.src, /BIS/); assert.ok(!/api[_-]?key|token|Bearer/i.test(fs.readFileSync(new URL('../council/world-data.mjs', import.meta.url), 'utf8')));
});

test('every currency of the page has an area, the urls name them all, and the euro reads Germany\'s yield', () => {
  assert.deepEqual(Object.values(W.AREAS).map((x) => x[0]).sort(), ['AUD', 'CAD', 'CHF', 'CNH', 'EUR', 'GBP', 'HKD', 'JPY', 'MXN', 'NOK', 'NZD', 'PLN', 'SEK', 'SGD', 'TRY', 'USD', 'ZAR']);
  assert.match(W.cpiUrl(), /WS_LONG_CPI.*XM.*\.771/); assert.match(W.eerUrl(), /WS_EER.*M\.R\.B\./);
  assert.equal(W.yieldId('XM'), 'IRLTLT01DEM156N'); assert.equal(W.yieldId('US'), 'IRLTLT01USM156N'); assert.equal(W.unempId('US'), 'UNRATE'); assert.equal(W.unempId('MX'), 'LRHUTTTTMXM156S');
});

// ---- the page's side
const js = fs.readFileSync(new URL('../assets/markets.js', import.meta.url), 'utf8');
const grab = (name) => { const i = js.indexOf('  function ' + name + '('); return js.slice(i, js.indexOf('\n  }\n', i) + 4); };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const head = js.slice(js.indexOf('  var ymLabel'), js.indexOf('  function worldTiles('));
const cbOf = (cc, c) => c.cbr.rates[cc] || null;
const T = new Function('MON', 'cbOf', head + grab('worldTiles') + '\nreturn worldTiles;')(MON, cbOf);
const C = (cc) => ({ cbr: { rates: { MXN: { rate: 6.25 }, JPY: { rate: 1.25 }, USD: { rate: 3.875 } } }, wd: { ccys: { USD: { y10: { v: 5.13, month: '2026-10' } }, MXN: { cpi: { v: 3.75, month: '2026-10', prev: 3.45, ago3: 3.1 }, reer: { v: 132.3, month: '2026-10', avg10: 116.3, vs: 13.8, years: 10 }, y10: { v: 9.25, month: '2026-10' }, unemp: { v: 2.6, month: '2026-09' } }, JPY: { cpi: { v: 2.1, month: '2026-09' }, reer: { v: 66.8, month: '2026-10', avg10: 85.5, vs: -21.8, years: 10 } } } } });

test('the tiles: inflation, real rate, dear or cheap, yield against the US, unemployment', () => {
  const t = T('MXN', C(), []), by = Object.fromEntries(t.map((x) => [x[0], x]));
  assert.equal(by['Inflation (CPI, year)'][1], '3.8%'); assert.match(by['Inflation (CPI, year)'][2], /Oct 2026; 3\.5% the month before/);
  assert.equal(by['Real policy rate'][1], '2.5%'); assert.match(by['Real policy rate'][2], /earns above inflation/);
  assert.equal(by['Dear or cheap'][1], '14% dear'); assert.equal(by['10-year yield'][1], '9.25%'); assert.match(by['10-year yield'][2], /4\.12 points above the US 10-year \(5\.13%\)/);
  assert.equal(by.Unemployment[1], '2.6%');
  assert.equal(T('JPY', C(), [])[2][1], '22% cheap'); assert.match(T('JPY', C(), []).find((x) => x[0] === 'Real policy rate')[2], /loses value/);
});

test('a tile the calendar already gives is not shown twice, and a currency with no file gets none', () => {
  const have = [['Inflation (CPI, year)', '3.8%', ''], ['Unemployment', '2.6%', ''], ['10-year yield', '9%', '']];
  const t = T('MXN', C(), have).map((x) => x[0]); assert.ok(!t.includes('Inflation (CPI, year)') && !t.includes('Unemployment') && !t.includes('10-year yield')); assert.ok(t.includes('Real policy rate'));
  assert.deepEqual(T('CHF', C(), []), []); assert.deepEqual(T('MXN', { cbr: {}, wd: null }, []), []);
});

test('the job is in the loop and the page loads the file', () => {
  const y = (fs.readFileSync(new URL('../.github/workflows/council.yml', import.meta.url), 'utf8') + fs.readFileSync(new URL('../scripts/markets-jobs.sh', import.meta.url), 'utf8'));
  assert.match(y, /i % 6\)\) -eq 3 \]; then timeout 150 node council\/world-data\.mjs data/); assert.match(js, /cdata\('macro\/world\.json'\)/);
});
