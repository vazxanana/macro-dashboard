// The currency heatmap and the exports of the Markets page's monitor (22 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const js = fs.readFileSync(new URL('../assets/markets.js', import.meta.url), 'utf8'), one = (n) => { const i = js.indexOf('  function ' + n + '('); return js.slice(i, js.indexOf('\n  }\n', i) + 4); }, line = (n) => js.slice(js.indexOf('  function ' + n + '('), js.indexOf('\n', js.indexOf('  function ' + n + '(')) + 1);
const MAJ = ['EUR', 'GBP', 'AUD', 'NZD', 'USD', 'CAD', 'CHF', 'JPY'], majors = 'eurusd gbpusd audusd nzdusd usdcad usdchf usdjpy';
const cross = new Function('FX', 'MAJ', one('fxCross') + 'return fxCross;')({ majors }, MAJ), R = {}; majors.split(' ').forEach((k) => { R[k] = [1, 1, 1].map((x) => ({ close: k === 'usdjpy' ? 150 : 1.1 })); });
test('each cell is the row against the column; the mirror cell is its inverse; strongest first', () => {
  R.eurusd = [{ close: 1.0 }, { close: 1.1 }]; for (const k in R) R[k] = R[k].slice(-2); R.usdjpy = [{ close: 100 }, { close: 110 }];
  const x = cross(R, 1), at = (a, b) => x.ch[x.cc.indexOf(a)][x.cc.indexOf(b)]; assert.equal(x.cc[0], 'EUR'); assert.equal(x.cc[7], 'JPY');
  assert.ok(Math.abs(at('EUR', 'USD') - 0.1) < 1e-12); assert.ok(Math.abs(at('EUR', 'JPY') - 0.21) < 1e-12); assert.ok(Math.abs((1 + at('JPY', 'EUR')) * 1.21 - 1) < 1e-12); assert.equal(at('USD', 'USD'), null);
  assert.ok(Math.abs(x.px[x.cc.indexOf('EUR')][x.cc.indexOf('JPY')] - 121) < 1e-9); assert.equal(cross(R, 5), null); assert.equal(cross({ ...R, usdcad: null }, 1), null); assert.equal(cross(undefined, 1), null);
});
test('the exports carry the visible rows: a missing number is empty or null, never 0; a quote or a tab cannot break a row', () => {
  const X = new Function('num', 'monSource', one('monCSV') + line('monTSV') + line('monJSON') + 'return { t: monTSV, j: monJSON };')((v) => v != null && isFinite(+v), () => 'OANDA');
  const L = [{ k: 'a', name: 'A "x"\t', tag: 'A', grp: 'G' }, { k: 'b', name: 'B', tag: 'B', grp: 'G' }], rows = { a: { at: 1766102400, last: 2, d1: 0.01 } };
  const t = X.t(L, rows).split('\n').map((r) => r.split('\t')); assert.equal(t.length, 3); assert.ok(t.every((r) => r.length === t[0].length)); assert.equal(t[1][0], 'A "x" '); assert.equal(t[2][4], 'pending');
  const j = JSON.parse(X.j(L, rows, 'now')); assert.equal(j.markets[0].day, 0.01); assert.equal(j.markets[0].week, null); assert.equal(j.markets[1].last, null); assert.equal(j.markets[1].lastDaily, null);
});
