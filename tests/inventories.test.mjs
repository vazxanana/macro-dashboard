// The weekly oil and gas inventories (11 Dec 2026): council/inventories.mjs (the EIA's history pages) and the Markets card's lines.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as I from '../council/inventories.mjs';

const NOW = new Date('2026-12-11T12:00:00Z');
// a page shaped like the EIA's: a row a month, up to five (week-ending, value) pairs
function page(weeks, extra = '') {
  const by = {}; for (const [iso, v] of weeks) { const [y, m] = iso.split('-'); const k = `${y}-${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+m - 1]}`; (by[k] = by[k] || []).push(`<td>${iso.slice(5).replace('-', '/')}</td><td>${v.toLocaleString('en-US')}</td>`); }
  return '<html><table>' + Object.entries(by).map(([k, c]) => `<tr><td class='B6'>&nbsp;&nbsp;${k}</td>${c.join('')}${'<td></td><td></td>'.repeat(5 - c.length)}</tr>`).join('') + '</table><tr><td>Release Date: 12/10/2026</td></tr><tr><td>Next Release Date: 12/17/2026</td></tr>' + extra + '</html>';
}
const weekly = (n, f) => Array.from({ length: n }, (_, i) => [new Date(Date.UTC(2026, 11, 4) - (n - 1 - i) * 7 * 864e5).toISOString().slice(0, 10), f(i)]);

test('the page parses to dated numbers, oldest first, with the commas out, and gives the release dates', () => {
  const p = I.parseHistory(page(weekly(8, (i) => 400000 + i * 1000)));
  assert.equal(p.rows.length, 8); assert.equal(p.rows[0][1], 400000); assert.equal(p.rows[7][0], '2026-12-04'); assert.equal(p.rows[7][1], 407000);
  assert.ok(p.rows.every((r, i, a) => i === 0 || a[i - 1][0] < r[0])); assert.equal(p.release, '2026-12-10'); assert.equal(p.next, '2026-12-17');
  assert.deepEqual(I.parseHistory('<html>nothing</html>').rows, []); assert.deepEqual(I.parseHistory(null).rows, []);
  assert.equal(I.parseHistory(page([['2026-12-04', 5]]).replace('>5<', '>NA<')).rows.length, 0, 'NA is no number');
});

test('the summary: latest week, change on the week and four weeks, a year ago, the five-year average for the same week', () => {
  const rows = I.parseHistory(page(weekly(300, (i) => 400000 + i * 100))).rows, s = I.summarize(I.SERIES.crude, rows, NOW);
  assert.equal(s.date, '2026-12-04'); assert.equal(s.v, 429.9); assert.equal(s.ch1, 0.1); assert.equal(s.ch2, 0.4);
  assert.ok(s.yago < s.v && s.avg5 < s.v && s.vsAvg > 0, 'a rising series is above its past'); assert.equal(s.pct, 100);
  assert.equal(I.summarize(I.SERIES.crude, rows.slice(0, 200), NOW), null, 'a page that stopped');
  assert.equal(I.summarize(I.SERIES.crude, rows.slice(-30), NOW), null, 'too short'); assert.equal(I.summarize(I.SERIES.crude, null, NOW), null);
  const g = I.summarize(I.SERIES.ngstor, I.parseHistory(page(weekly(300, () => 3500))).rows, NOW); assert.equal(g.v, 3500); assert.equal(g.vsAvg, 0); assert.equal(g.ch1, 0);
});

test('units are converted: thousand barrels to million, flows to million a day, per cent and Bcf as they are', () => {
  assert.equal(I.SERIES.crude.div, 1000); assert.equal(I.SERIES.util.div, 1); assert.equal(I.SERIES.ngstor.div, 1); assert.equal(I.SERIES.prod.unit, 'million bbl a day');
  assert.ok(Object.values(I.SERIES).every((x) => /^https:\/\/www\.eia\.gov\/dnav\//.test(x.url)));
  assert.ok(!/api[_-]?key|token|Bearer/i.test(fs.readFileSync(new URL('../council/inventories.mjs', import.meta.url), 'utf8')));
});

test('run writes the file atomically, keeps a fresh one, keeps a failed page\'s last entry and refuses a near-empty answer', async () => {
  const dir = fs.mkdtempSync('/tmp/inv-'), f = dir + '/macro/inventories.json', logs = [];
  const ok = async () => page(weekly(300, (i) => 400000 + i * 100));
  const out = await I.run({ dir, getImpl: ok, log: (x) => logs.push(x), now: NOW }); assert.equal(Object.keys(out.series).length, Object.keys(I.SERIES).length); assert.equal(out.release, '2026-12-10'); assert.ok(!fs.existsSync(f + '.tmp'));
  await I.run({ dir, getImpl: async () => { throw new Error('x'); }, log: (x) => logs.push(x), now: new Date(NOW.getTime() + 3600e3) }); assert.match(logs.join('\n'), /fresh, kept/);
  const later = new Date(NOW.getTime() + 8 * 3600e3), bad = async (u) => { if (/WCESTUS1/.test(u)) throw new Error('down'); return page(weekly(300, () => 5)); };
  const again = await I.run({ dir, getImpl: bad, log() {}, now: later }); assert.ok(again.series.crude, 'kept'); assert.equal(again.series.cushing.v, 0.01);
  await assert.rejects(() => I.run({ dir: fs.mkdtempSync('/tmp/inv-'), getImpl: async () => { throw new Error('x'); }, log() {}, now: NOW }), /only 0 series/);
});

// ---- the page's side
const js = fs.readFileSync(new URL('../assets/markets.js', import.meta.url), 'utf8');
const KD = new Function('return ' + js.slice(js.indexOf('var KD = {') + 9, js.indexOf('};', js.indexOf('var KD = {')) + 1))();
const one = (name) => { const i = js.indexOf('  function ' + name + '('); return js.slice(i, js.indexOf('\n', i)); };
test('oil and gas lead with their inventory, and the card words the five-year average', () => {
  assert.equal(KD.bco[0][0], 'crude'); assert.equal(KD.natgas[0][0], 'ngstor'); assert.ok(KD.CAD.some((x) => x[0] === 'crude') && KD.NOK.some((x) => x[0] === 'crude'));
  for (const k of ['bco', 'natgas', 'CAD', 'NOK']) for (const x of KD[k]) assert.ok(I.SERIES[x[0]] || /^(dollar|vix|gas|eugas|jpgas|hy|iron|copper|wheat)$/.test(x[0]), k + ' ' + x[0]);
  const w = new Function(one('kdFive') + '\nreturn kdFive;')();
  assert.equal(w({ vsAvg: -3.33, avg5: 427.89, unit: 'million bbl' }), '3.33 million bbl below the five-year average for the week (427.89)');
  assert.equal(w({ vsAvg: 177.4, avg5: 3633.6, unit: 'Bcf' }), '177 Bcf above the five-year average for the week (3,634)');
  assert.equal(w({ vsAvg: 5.16, avg5: 92.54, unit: '%' }), '5.2 points above the five-year average for the week (92.5)');
  assert.match(js, /cdata\('macro\/inventories\.json'\)/); assert.match(js, /Object\.assign\(\{\}, c\.kd && c\.kd\.series, c\.inv && c\.inv\.series\)/);
  const y = (fs.readFileSync(new URL('../.github/workflows/council.yml', import.meta.url), 'utf8') + fs.readFileSync(new URL('../council/markets-jobs.sh', import.meta.url), 'utf8')); assert.match(y, /i % 6\)\) -eq 0 \]; then timeout 120 node council\/inventories\.mjs data/);
});
