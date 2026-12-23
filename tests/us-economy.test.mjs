// The US economy and the Treasury curve (22 Dec 2026): council/us-economy.mjs (FRED) and assets/us-economy.js on two pages.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import * as U from '../council/us-economy.mjs';
const E = createRequire(import.meta.url)('../assets/us-economy.js'), rd = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const fix = JSON.parse(rd('tests/fixtures/us-economy.json')), NOW = new Date('2026-12-22T12:00:00Z');
const months = (n, f, end = '2026-11-01') => Array.from({ length: n }, (_, i) => { const d = new Date(end + 'T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() - (n - 1 - i)); return [d.toISOString().slice(0, 10), f(i)]; });
const days = (n, f) => Array.from({ length: n }, (_, i) => [new Date(Date.UTC(2026, 11, 18) - (n - 1 - i) * 864e5).toISOString().slice(0, 10), f(i)]);

test('a yearly change is matched by date: a month nobody published does not shift the sum, and has no figure of its own', () => {
  const rows = months(40, (i) => 100 + i), gap = rows.filter((r) => r[0] !== '2025-10-01'), full = U.shape(U.ECON.cpi, rows), cut = U.shape(U.ECON.cpi, gap);
  assert.deepEqual(cut.at(-1), full.at(-1)); assert.equal(cut.at(-1)[1], +((139 / 127 - 1) * 100).toFixed(1));
  assert.ok(!cut.some((r) => r[0] === '2026-10-01'), 'October 2026 has no October 2025 to compare with');
  const pay = U.shape(U.ECON.payrolls, months(8, (i) => 1000 + i * 50).filter((r) => r[0] !== '2026-08-01')); assert.ok(!pay.some((r) => r[0] === '2026-09-01'), 'a two-month change is never shown as one month');
});
test('a series that stopped is left out; claims are read in thousands; the year-ago figure is the same month', () => {
  assert.equal(U.item(U.ECON.unemp, months(40, () => 4, '2026-06-01'), NOW), null); assert.equal(U.item(U.ECON.unemp, [], NOW), null);
  const x = U.item(U.ECON.unemp, months(40, (i) => i / 10), NOW); assert.equal(x.v, 3.9); assert.equal(x.y1, 2.7); assert.equal(x.hist.length, 25);
  const w = Array.from({ length: 80 }, (_, i) => [new Date(Date.UTC(2026, 11, 12) - (79 - i) * 7 * 864e5).toISOString().slice(0, 10), 200000 + i * 1000]); assert.equal(U.item(U.ECON.claims, w, NOW).v, 279);
});
test('the curve: a day every maturity has, the month and year before it, and the 10-year less 2-year gap', () => {
  const by = {}; U.TENORS.forEach(([, id], k) => { by[id] = days(500, (i) => 3 + k * 0.1 + i * 0.001); }); by.DGS30.pop();
  const c = U.curve(by, NOW); assert.equal(c.now.date, '2026-12-17'); assert.equal(c.m1.date, '2026-11-17'); assert.equal(c.y1.date, '2025-12-17'); assert.equal(c.gap.at(-1)[1], 40); assert.equal(c.gap.at(-1)[0], '2026-12-17');
  assert.equal(U.curve({}, NOW), null); assert.equal(U.curve(by, new Date('2027-02-01')), null, 'an old curve is not shown as today’s');
});
test('the writer: a failed series keeps its last entry, all failing keeps the file, a fresh file is not fetched again', async () => {
  const dir = fs.mkdtempSync('/tmp/usecon-'), f = dir + '/macro/us-economy.json'; fs.mkdirSync(dir + '/macro'); fs.writeFileSync(f, JSON.stringify(fix));
  const csv = (rows) => 'observation_date,X\n' + rows.map((r) => r.join(',')).join('\n'), get = async (u) => { if (/=UNRATE&/.test(u)) throw new Error('down'); return csv(/=(DGS|DFED)/.test(u) ? days(500, () => 4) : /ICSA/.test(u) ? days(700, () => 2e5) : /A191/.test(u) ? months(60, () => 2).filter((r, i) => i % 3 === 0) : months(60, (i) => 100 + i)); };
  assert.equal((await U.run({ dir, getImpl: () => assert.fail('fetched'), log() {}, now: new Date(Date.parse(fix.at) + 36e5) })).at, fix.at);
  const later = new Date(Date.parse(fix.at) + 6 * 36e5), o = await U.run({ dir, getImpl: get, log() {}, now: later }); assert.equal(o.at, later.toISOString()); assert.deepEqual(o.econ.unemp, fix.econ.unemp); assert.equal(o.econ.cpi.v !== fix.econ.cpi.v, true);
  const before = fs.readFileSync(f, 'utf8'); await assert.rejects(() => U.run({ dir, getImpl: async () => { throw new Error('x'); }, log() {}, now: new Date(+later + 9 * 36e5) }), /only 0 series/); assert.equal(fs.readFileSync(f, 'utf8'), before);
  assert.ok(!/api[_-]?key|token|Bearer/i.test(rd('council/us-economy.mjs')));
});
test('the reading in words comes from the numbers', () => {
  const r = Object.fromEntries(E.read(fix)); assert.match(r['The Fed'], /4\.00% to 4\.25%, in force since 10 Dec 2026 \(\+25 bp\)/); assert.match(r.Inflation, /Core PCE 3\.3%, 1\.3 points above the 2% goal/);
  assert.match(r.Jobs, /payrolls −6k in Nov 2026.*0\.50 marked the start of past recessions/); assert.match(r.Curve, /17 bp more than the 2-year: nearly flat/); assert.match(E.one(fix), /unemployment <b>4\.0%<\/b>/);
  const c = { t: ['3M', '2Y', '10Y'], now: { y: [5, 4.5, 4] }, m1: { y: [5, 4.5, 4.4] } }, k = E.curveRead(c); assert.equal(k.shape, 'inverted'); assert.deepEqual(k.inv, ['3M to 2Y', '2Y to 10Y']); assert.match(k.move, /flatter, mostly through the 10-year \(−40 bp\)/);
  assert.deepEqual(E.read(null), []); assert.equal(E.mount(null, fix), false); assert.equal(E.mount({}, { econ: {} }), false);
  assert.equal(E.when({ f: 'q' }, '2026-07-01'), 'Q3 2026'); assert.equal(E.val({ unit: 'k', label: 'Payrolls' }, 144), '+144k'); assert.equal(E.val({ unit: 'm' }, 7.74), '7.74m');
});
test('the drawing: the stretches that slope down are marked, and what the file says is escaped', () => {
  const s = E.curveSvg(fix.curve, 700); assert.equal((s.match(/class="ue-h"/g) || []).length, 11); assert.equal((s.match(/ue-inv/g) || []).length, 1, '20Y to 30Y'); assert.ok(!/NaN|undefined/.test(s + E.econTable(fix) + E.curveSvg(fix.curve, 300)));
  assert.match(E.econTable({ econ: { a: { ...fix.econ.cpi, label: '<img>' } } }), /&lt;img&gt;/);
});
test('both pages show it, the loop writes it, and no function of the Markets page is defined twice', () => {
  for (const p of ['markets.html', 'macro-desk.html']) { assert.match(rd(p), /us-economy\.js" defer/); assert.match(rd(p), /us-economy\.css"/); }
  assert.match(rd('council/markets-jobs.sh'), /node council\/us-economy\.mjs data/); assert.match(rd('macro-desk.html'), /href="#s-econ">US economy</); assert.match(rd('markets.html'), /id="mon-us"[^>]*hidden/);
  const names = [...rd('assets/markets.js').matchAll(/^ {2}function (\w+)\(/gm)].map((m) => m[1]); assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), [], 'a second function of the same name silently replaces the first');
});

test('a month with no figure is not passed over in silence (23 Dec 2026)', () => {
  const E = createRequire(import.meta.url)('../assets/us-economy.js'), x = (prevDate) => ({ econ: { cpi: { g: 'Inflation', label: 'CPI', sub: 'over a year', unit: '%', f: 'm', v: 3.7, date: '2026-11-01', prev: 3.7, prevDate, y1: 2.7, hist: [[prevDate, 3.7], ['2026-11-01', 3.7]] } } });
  assert.match(E.econTable(x('2026-09-01')), /Sep 2026, no change/); assert.match(E.econTable(x('2026-09-01')), /not collected in October 2025/);
  assert.doesNotMatch(E.econTable(x('2026-10-01')), /Oct 2026,|has no figure/);
});
