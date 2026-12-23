// node --test tests/toolbox.test.mjs: the Toolbox's calculators (22 Dec 2026), each against a sum worked out by hand.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { createRequire } from 'node:module';
const T = createRequire(import.meta.url)('../assets/toolbox.js'), big = (id, v, at) => T.calc(id, v || {}, at).big, row = (id, v, k) => T.calc(id, v).rows.find((r) => r[0].startsWith(k))[1];

test('14 tools, each with an answer from its own example', () => {
  assert.equal(T.TOOLS.length, 14); assert.equal(new Set(T.TOOLS.map((t) => t.id)).size, 14);
  for (const t of T.TOOLS) { const r = T.calc(t.id, {}); assert.ok(!r.error && r.big && Array.isArray(r.rows), t.id); assert.doesNotMatch(JSON.stringify(r), /NaN|Infinity|undefined/, t.id); }
});
test('every tool draws a picture and compares, with finite numbers, and the marked row is yours', () => {
  for (const t of T.TOOLS) { const v = T.view(t.id, {}, new Date('2026-12-22T14:00:00Z')); assert.ok(v.chart && v.chart.title, t.id); if (v.chart.y) assert.ok(v.chart.y.every(Number.isFinite) && v.chart.x.length === v.chart.y.length, t.id); if (t.id !== 'clock') { assert.ok(v.table.rows.length >= 4, t.id); assert.ok(v.table.rows.every((r) => r.length === v.table.head.length)); assert.doesNotMatch(JSON.stringify(v.table), /NaN|Infinity|undefined/, t.id); } }
  const s = T.view('size', { account: 10000, risk: 0.7, entry: 100, stop: 99 }); assert.equal(s.table.rows[s.table.on][0], '0.7%'); assert.equal(s.chart.levels[0][0], 99); assert.equal(s.chart.levels[4][0], 103);
  assert.equal(T.view('size', { entry: 1, stop: 1 }), null); assert.equal(T.view('kelly', { win: 50, rr: 2 }).table.rows[3][3], 'about 50%');
});
test('position size never rounds up into more risk, and refuses a trade with no stop', () => {
  assert.equal(big('size', { account: 10000, risk: 1, entry: 2650, stop: 2640 }), '0.1 lots');
  assert.equal(big('size', { account: 10000, risk: 1, entry: 2650, stop: 2643 }), '0.14 lots');
  assert.equal(big('size', { market: 'usdjpy', account: 10000, risk: 1, entry: 150, stop: 149.5 }), '0.29 lots');   // 0.3 lots would lose $100.33 at the stop
  for (const [m, e, s] of [['usdjpy', 150, 149.5], ['usdjpy', 150, 150.5], ['usdcad', 1.4, 1.38], ['usdchf', 0.8, 0.79]]) { const l = parseFloat(big('size', { market: m, account: 10000, risk: 1, entry: e, stop: s })); assert.ok(l * 1e5 * Math.abs(e - s) / s <= 100.0001, m); }
  assert.equal(big('size', { account: 100, risk: 1, entry: 2650, stop: 2600 }), 'Under 0.01 lots');
  assert.match(T.calc('size', { entry: 2650, stop: 2650 }).error, /every trade needs a stop/);
});
test('a figure that rounds to nothing carries no minus sign', () => {
  for (const t of T.TOOLS) for (const win of [33.33, 50, 49.99]) { const o = { win, aw: 1, al: 1, rr: 1, cost: 0, risk: 0.01, add: 0, rate: 0 }; assert.doesNotMatch(JSON.stringify([T.calc(t.id, o), T.view(t.id, o)]), /−\$?0(\.0+)?(?![.\d,])/, t.id + ' ' + win); }
});
test('risk, pips, margin and average entry', () => {
  assert.equal(big('rr', { entry: 100, stop: 99, target: 102, cost: 0 }), '2R'); assert.equal(big('rr', { entry: 100, stop: 101, target: 97, cost: 0 }), '3R'); assert.match(T.calc('rr', { entry: 100, stop: 99, target: 98 }).error, /same side/);
  assert.equal(big('pip', { market: 'eurusd', lots: 1, price: 1.1 }), '$10'); assert.equal(big('margin', { market: 'xau', lots: 1, price: 3000, lev: 100 }), '$3,000');
  assert.equal(big('average', { l1: 1, p1: 100, l2: 1, p2: 110, stop: 95 }), '105');
});
test('break-even, expectancy, Kelly, recovery, growth, proof, challenge', () => {
  assert.equal(big('breakeven', { rr: 2, cost: 0 }), '33.3%'); assert.equal(big('expect', { win: 50, aw: 2, al: 1 }), '+0.5R'); assert.equal(big('kelly', { win: 50, rr: 2 }), '25%'); assert.equal(big('kelly', { win: 30, rr: 1 }), '0%');
  assert.equal(big('recover', { down: 50 }), '+100%'); assert.equal(big('grow', { start: 1000, rate: 10, add: 0, months: 2 }), '$1,210'); assert.equal(big('proof', { mean: 0.1, sd: 1, tries: 1 }), '400 trades'); assert.equal(big('proof', { mean: 0 }), 'Never');
  assert.equal(big('prop', { total: 10, run: 10, daily: 5, perday: 1 }), '0.9%'); assert.equal(row('prop', { total: 10, run: 10, daily: 1, perday: 5 }, 'What sets'), 'the daily limit');
});
test('the chance of a losing run matches counting every case', () => {
  const count = (N, k) => { let c = 0; for (let m = 0; m < 1 << N; m++) if (m.toString(2).includes('1'.repeat(k))) c++; return c / (1 << N); };
  for (const [N, k] of [[5, 2], [8, 3], [10, 4]]) assert.ok(Math.abs(T.runChance(0.5, k, N) - count(N, k)) < 1e-12);
  assert.equal(T.runChance(0.5, 6, 5), 0);
});
test('sessions follow each city’s own clock and its weekend', () => {
  const open = (d) => T.sessions(new Date(d)).filter((s) => s.open).map((s) => s.name).join();
  assert.equal(open('2026-12-22T14:00:00Z'), 'London,New York'); assert.equal(open('2026-07-01T07:30:00Z'), 'Tokyo,London'); assert.equal(open('2026-12-26T14:00:00Z'), '');
  assert.equal(T.sessions(new Date('2026-12-26T14:00:00Z')).find((s) => s.name === 'London').minutes, 42 * 60);
  assert.equal(open('2026-12-25T14:00:00Z'), '', 'Christmas Day'); assert.equal(T.sessions(new Date('2026-12-24T18:00:00Z')).find((s) => s.name === 'London').minutes, 86 * 60, 'next London open is Monday');
});
test('a wrong entry is named, and the page is reachable with no inline handlers', () => {
  assert.match(T.calc('size', { account: '' }).error, /Account/); assert.match(T.calc('size', { risk: '-1' }).error, /between/); assert.equal(big('size', { account: '10,000' }), '0.1 lots');
  const h = fs.readFileSync('toolbox.html', 'utf8'); assert.doesNotMatch(h, / on\w+="/); assert.ok(JSON.parse(fs.readFileSync('vercel.json', 'utf8')).rewrites.some((r) => r.source === '/toolbox'));
  assert.match(fs.readFileSync('assets/mx-nav.js', 'utf8'), /'\/toolbox', 'toolbox'/);
});

test('a decimal comma is read as one: "0,5" % is a half, never 5 (23 Dec 2026)', () => {
  const lots = (o) => T.calc('size', { market: 'eurusd', account: '10,000', risk: '1', entry: '1.085', stop: '1.075', _near: 1.09, ...o }).big;
  assert.equal(lots({ risk: '0,5' }), '0.05 lots'); assert.equal(lots({ risk: '0.5' }), '0.05 lots'); assert.equal(lots({ entry: '1,085', stop: '1,075' }), '0.1 lots'); assert.equal(lots({ account: '10.000,00' }), '0.1 lots');
  const m = (lev) => T.calc('margin', { market: 'xau', lots: '1', price: '2,650', lev, account: '10,000', _near: 2650 }).big; assert.equal(m('1,000'), m('1000')); assert.equal(T.calc('proof', { tries: '1,000' }).rows[1][1], T.calc('proof', { tries: '1000' }).rows[1][1]);
  assert.match(T.calc('size', { risk: 'x' }).error, /Risk/); assert.match(T.calc('size', { risk: '' }).error, /Risk/);
  const page = fs.readFileSync(new URL('../toolbox.html', import.meta.url), 'utf8'); assert.ok(page.indexOf('ms-num.js') > 0 && page.indexOf('ms-num.js') < page.indexOf('assets/toolbox.js'));
});
