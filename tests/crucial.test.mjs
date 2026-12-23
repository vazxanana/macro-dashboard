// The crucial numbers (11 Dec 2026): council/crucial.mjs (FRED series, one reading each) and the Markets card.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as C from '../council/crucial.mjs';
import * as INV from '../council/inventories.mjs';

const NOW = new Date('2026-12-11T12:00:00Z');
const day = (n) => new Date(Date.UTC(2026, 11, 10) - n * 864e5).toISOString().slice(0, 10);
const csv = (n, f) => 'observation_date,X\n' + Array.from({ length: n }, (_, i) => `${day(n - 1 - i)},${f(i)}`).join('\n');

test('a FRED csv gives dated numbers, oldest first, and a missing day is dropped', () => {
  assert.deepEqual(C.parse('observation_date,X\n2026-12-08,3.0\n2026-12-09,.\n2026-12-10,3.2'), [['2026-12-08', 3], ['2026-12-10', 3.2]]);
  assert.deepEqual(C.parse(''), []); assert.deepEqual(C.parse('<html>x</html>'), []);
});

test('the summary: latest, changes in points for rates and in per cent for prices, the place in the year; stale or short series give nothing', () => {
  const rows = C.parse(csv(300, (i) => 100 + i)), px = C.summarize(C.SERIES.dollar, rows, NOW), rate = C.summarize(C.SERIES.real10, rows, NOW);
  assert.equal(px.v, 399); assert.equal(px.date, '2026-12-10'); assert.equal(px.ch1, Math.round((399 / 394 - 1) * 1e5) / 1e3); assert.equal(rate.ch1, 5); assert.equal(rate.ch2, 21); assert.equal(rate.ch4, 252);
  assert.equal(px.pct, 100); assert.equal(px.hi, 399); assert.ok(px.lo < px.hi);
  assert.equal(C.summarize(C.SERIES.vix, rows.slice(0, 200), NOW), null, 'a series that stopped months ago');
  assert.equal(C.summarize(C.SERIES.vix, rows.slice(-5), NOW), null); assert.equal(C.summarize(C.SERIES.vix, null, NOW), null);
});

test('every series has an id, a label and a known kind and frequency; none carries a key', () => {
  for (const [k, s] of Object.entries(C.SERIES)) { assert.match(s.id, /^[A-Z0-9]+$/, k); assert.ok(s.label.length >= 5); assert.ok(['diff', 'pct'].includes(s.kind)); assert.ok(['d', 'w', 'm'].includes(s.freq)); }
  assert.ok(Object.keys(C.SERIES).length >= 15); assert.match(C.url('DFII10'), /fredgraph\.csv\?id=DFII10$/);
  assert.ok(!/api[_-]?key|token|Bearer/i.test(fs.readFileSync(new URL('../council/crucial.mjs', import.meta.url), 'utf8')));
});

test('run writes the file atomically, keeps a fresh one, keeps a failed series\' last entry and refuses a near-empty answer', async () => {
  const dir = fs.mkdtempSync('/tmp/crucial-'), f = dir + '/macro/crucial.json', logs = [];
  const ok = async (u) => csv(300, (i) => 50 + i / 10);
  const out = await C.run({ dir, getImpl: ok, log: (x) => logs.push(x), now: NOW }); assert.ok(Object.keys(out.series).length >= 15 || Object.keys(out.series).length >= 8); assert.ok(fs.existsSync(f)); assert.ok(!fs.existsSync(f + '.tmp'));
  await C.run({ dir, getImpl: async () => { throw new Error('x'); }, log: (x) => logs.push(x), now: new Date(NOW.getTime() + 3600e3) }); assert.match(logs.join('\n'), /fresh, kept/);
  const later = new Date(NOW.getTime() + 8 * 3600e3), bad = async (u) => { if (/id=VIXCLS/.test(u)) throw new Error('down'); return csv(300, () => 20); };
  const again = await C.run({ dir, getImpl: bad, log: () => {}, now: later }); assert.ok(again.series.vix, 'the failed series keeps its last entry'); assert.equal(again.series.dollar.v, 20);
  await assert.rejects(() => C.run({ dir: fs.mkdtempSync('/tmp/crucial-'), getImpl: async () => { throw new Error('x'); }, log() {}, now: NOW }), /only 0 series/);
});

// ---- the page's side
const js = fs.readFileSync(new URL('../assets/markets.js', import.meta.url), 'utf8'), html = fs.readFileSync(new URL('../markets.html', import.meta.url), 'utf8');
const KD = new Function('return ' + js.slice(js.indexOf('var KD = {') + 9, js.indexOf('};', js.indexOf('var KD = {')) + 1))();
const grab = (name) => { const i = js.indexOf('  function ' + name + '('); return js.slice(i, js.indexOf('\n  }\n', i) + 4) || ''; };
const one = (name) => { const i = js.indexOf('  function ' + name + '('); return js.slice(i, js.indexOf('\n', i)); };

test('every market of the page that has a list names only series the job writes, with a reason, and every currency has one', () => {
  for (const [k, L] of Object.entries(KD)) { assert.ok(L.length >= 1); for (const x of L) { assert.ok(C.SERIES[x[0]] || INV.SERIES[x[0]], k + ' names ' + x[0]); assert.ok(x[1].length > 8); } }
  for (const c of ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF', 'MXN', 'ZAR', 'SEK', 'NOK', 'SGD', 'HKD', 'CNH', 'TRY', 'PLN']) assert.ok(KD[c], c);
  for (const k of ['xau', 'xag', 'xpt', 'xpd', 'xcu', 'bco', 'natgas', 'btc', 'index']) assert.ok(KD[k], k);
  assert.ok(KD.xau.some((x) => x[0] === 'real10') && KD.AUD.some((x) => x[0] === 'iron') && KD.natgas.some((x) => x[0] === 'gas'));
});

test('the words and numbers on the card', () => {
  const f = new Function(one('kdWord') + '\n' + one('kdFmt') + '\n' + one('kdChg') + '\nreturn { kdWord: kdWord, kdFmt: kdFmt, kdChg: kdChg };')();
  assert.match(f.kdWord(95), /top/); assert.match(f.kdWord(5), /bottom/); assert.match(f.kdWord(50), /middle/);
  assert.equal(f.kdFmt({ kind: 'diff', v: 2.81, unit: '%' }), '2.81%'); assert.equal(f.kdFmt({ kind: 'pct', v: 14507.97, unit: '$/t' }), '14,508 $/t');
  assert.equal(f.kdChg({ kind: 'diff' }, -0.123), '−0.12'); assert.equal(f.kdChg({ kind: 'pct' }, 7.14), '+7.1%'); assert.equal(f.kdChg({ kind: 'pct' }, null), '');
});

test('the card is on the page in the grid right under the hero and the read, after the backdrop in the source, loaded from the file, hidden until a market has numbers, and in the loop', () => {
  assert.ok(html.indexOf('id="kdcard"') > html.indexOf('id="bdcard"')); assert.match(html, /id="kdcard"[^>]*hidden/); assert.match(js, /cdata\('macro\/crucial\.json'\)/);
  assert.match(js, /function drawCouncil\(c\) \{[^\n]*drawBackdrop\(c\); drawCrucial\(c\); drawPos\(c\); \}/); assert.match(js, /council\(\)\.then\(function \(c\) \{ if \(my === S\.seq\) drawCouncil\(c\); \}\);/); assert.match(js, /if \(\$\('kdcard'\)\) \$\('kdcard'\)\.hidden = true;/);
  assert.ok(/c-kd"[^>]*data-t="ov"/.test(html) && html.includes('"tabs tabs tabs tabs" "kd kd kd kd" "chart chart chart chart"') && html.includes('"tabs tabs" "kd kd"') && html.includes('"read" "tabs" "kd"'));
  const y = (fs.readFileSync(new URL('../.github/workflows/council.yml', import.meta.url), 'utf8') + fs.readFileSync(new URL('../council/markets-jobs.sh', import.meta.url), 'utf8')); assert.match(y, /i % 6\)\) -eq 0 \]; then timeout 120 node council\/crucial\.mjs data/);
});
