// Central bank rates (council/cbrates.mjs, the Markets page): offline, with a small SDMX-JSON message shaped like the BIS answer.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { AREAS, url, parse, summarize, build } from '../council/cbrates.mjs';

const days = ['2024-11-29', '2024-12-02', '2025-09-16', '2025-09-17', '2025-12-09'];
const msg = {
  data: {
    dataSets: [{ series: {
      '0:0': { observations: { 0: ['4.625'], 1: ['4.625'], 2: ['4.125'], 3: ['3.875'], 4: ['3.875'] } },
      '0:1': { observations: { 0: ['3.25'], 1: ['3'], 2: ['2'], 3: ['2'], 4: [''] } },
      '0:2': { observations: { 0: ['NaN'] } }
    } }],
    structure: { dimensions: {
      series: [{ id: 'FREQ', values: [{ id: 'D' }] }, { id: 'REF_AREA', values: [{ id: 'US' }, { id: 'XM' }, { id: 'GB' }] }],
      observation: [{ id: 'TIME_PERIOD', values: days.map((d) => ({ id: d })) }]
    } }
  }
};

test('cbrates: the request names every area and a start date', () => {
  const u = url(new Date('2026-12-10T00:00:00Z'));
  assert.match(u, /^https:\/\/stats\.bis\.org\/api\/v2\/data\/dataflow\/BIS\/WS_CBPOL\/1\.0\/D\./);
  for (const a of Object.keys(AREAS)) assert.ok(u.includes(a), a);
  assert.match(u, /ge:2024-10-01$/);
  assert.equal(new Set(Object.values(AREAS).map((x) => x[0])).size, Object.keys(AREAS).length);
});

test('cbrates: parse keeps numbers in date order and skips blanks', () => {
  const s = parse(msg);
  assert.deepEqual(Object.keys(s).sort(), ['US', 'XM']);
  assert.equal(s.US.length, 5);
  assert.equal(s.XM.length, 4);
  assert.deepEqual(s.XM[3], ['2025-09-17', 2]);
  assert.throws(() => parse({}), /SDMX/);
});

test('cbrates: summarize finds the last change, the year-ago rate and month-ends', () => {
  const r = summarize(parse(msg).US);
  assert.equal(r.rate, 3.875);
  assert.equal(r.asOf, '2025-12-09');
  assert.equal(r.changed, '2025-09-17');
  assert.equal(r.prev, 4.125);
  assert.equal(r.chg, -25);
  assert.equal(r.y1, 4.625);
  assert.deepEqual(r.hist.map((x) => x[0]), ['2024-11', '2024-12', '2025-09', '2025-12']);
  const flat = summarize([['2025-01-01', 1], ['2025-02-01', 1]]);
  assert.equal(flat.changed, null);
  assert.equal(flat.chg, null);
});

test('cbrates: build maps areas to currencies and gives the Fed its range', () => {
  const o = build(parse(msg), '2026-12-10T00:00:00Z');
  assert.equal(o.v, 1);
  assert.deepEqual(Object.keys(o.rates).sort(), ['EUR', 'USD']);
  assert.deepEqual(o.rates.USD.range, [3.75, 4]);
  assert.equal(o.rates.EUR.bank, 'European Central Bank');
  assert.equal(o.rates.EUR.range, undefined);
  assert.match(o.src, /BIS/);
});

test('cbrates: the loop runs it and the Markets page reads it', () => {
  const loop = fs.readFileSync('.github/workflows/council.yml', 'utf8') + fs.readFileSync('council/markets-jobs.sh', 'utf8');
  assert.match(loop, /node council\/cbrates\.mjs data/);
  const js = fs.readFileSync('assets/markets.js', 'utf8');
  assert.ok(js.includes("cdata('macro/cbrates.json')"));
  assert.ok(js.includes("'Central bank rate'"));
  assert.ok(js.includes('Rate gap: '));
  assert.ok(js.includes("% mid)"));
  assert.ok(js.includes('Singapore has no policy rate'));
  const html = fs.readFileSync('markets.html', 'utf8');
  assert.match(html, /\.wr\b/);
});
