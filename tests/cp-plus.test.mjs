// node --test tests/cp-plus.test.mjs: news on the candles, the member's trades, similar moves (assets/cp-plus.js, 22 Dec 2026). Offline.
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const P = createRequire(import.meta.url)('../assets/cp-plus.js'), T0 = Date.parse('2026-01-05T00:00:00Z') / 1000;
const bar = (i, p, s = 3600) => ({ time: T0 + i * s, open: p, high: p + 1, low: p - 1, close: p });
// a repeatable random walk
const walk = (n, seed = 7) => { let s = seed, p = 1000; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; return Array.from({ length: n }, (_, i) => { const o = p; p += (r() - 0.5) * 4; return { time: T0 + i * 900, open: o, high: Math.max(o, p) + r(), low: Math.min(o, p) - r(), close: p }; }); };

test('news: the study and the calendar are one list, a release is not shown twice, other currencies only on their markets', () => {
  const at = '2026-01-13T13:30:00.000Z', rf = { study: { CPI: { rows: [{ at, goldDay: 1, fields: [{ name: 'Core CPI m/m', unit: '%', exp: '0.3%', actual: 0.2, prev: 0.1, surprise: -0.1 }] }] } } };
  const ev = [{ key: 'USD|Core CPI m/m', at, forecast: '0.3%', actual: '0.2%' }, { key: 'GBP|Official Bank Rate', at: '2026-01-15T12:00:00Z' }, { key: 'USD|Non-Farm Payrolls', at: '2026-02-06T13:30:00Z', forecast: '50K' }, { key: 'USD|Unemployment Rate', at: '2026-02-06T13:30:00Z' }];
  const g = P.newsList(rf, ev, 'xau'); assert.deepEqual(g.map((x) => x.type), ['CPI', 'NFP']); assert.equal(g[0].rows[0].res, '0.2%'); assert.equal(g[1].rows.length, 2, 'the jobs report is one flag');
  assert.deepEqual(P.newsList(rf, ev, 'gbpusd').map((x) => x.ccy), ['USD', 'GBP', 'USD']); assert.deepEqual(P.newsList(null, null, 'xau'), []);
});
test('what gold did: only releases before the moment asked about, so a replay learns nothing of its future', () => {
  const rows = Array.from({ length: 40 }, (_, i) => ({ at: new Date((T0 + i * 30 * 86400) * 1000).toISOString(), goldDay: i % 2 ? -0.5 : 1, fields: [{ name: 'CPI', surprise: i % 2 ? 0.1 : -0.1 }] })), rf = { study: { CPI: { rows } } };
  const p = P.past(rf, 'CPI', T0 + 20 * 30 * 86400); assert.equal(p.n, 20); assert.equal(p.above.n, 10); assert.equal(p.above.mean, -0.5); assert.equal(p.below.mean, 1); assert.equal(P.past(rf, 'PPI', 9e9).n, 0);
});
test('a moment lands on its candle, across a weekend and beyond the last one', () => {
  const B = [bar(0, 1), bar(1, 1), bar(50, 1), bar(51, 1)]; assert.equal(P.place(B, T0 + 3700, 3600), 1); assert.equal(P.place(B, T0 - 1, 3600), null); assert.equal(P.place(B, T0 + 51 * 3600 + 10, 3600), 3); assert.equal(P.place(B, T0 + 54 * 3600, 3600), 6);
  const M = Array.from({ length: 10 }, (_, i) => bar(i, 100 + i, 900)); assert.ok(Math.abs(P.hour(M, T0 + 900, 900).net - 100 * (104 / 101 - 1)) < 1e-9); assert.equal(P.hour(M, T0 + 8 * 900, 900), null, 'the hour is not over'); assert.equal(P.hour(M, T0, 3600), null);
});
test('trades: broker names, the journal\'s copy wins, a position closed in parts is one trade, R from the stop', () => {
  const has = (k) => ['xau', 'nas100', 'eurusd'].includes(k); assert.deepEqual(['XAUUSD', 'XAUUSD.m', 'US100', 'EURUSDm', 'Gold', 'APPLE'].map((s) => P.marketOf(s, has)), ['xau', 'xau', 'nas100', 'eurusd', 'xau', null]);
  const br = P.byPosition([{ positionId: '5', symbol: 'XAUUSD', side: 'buy', lots: 1, entry: 10, exit: 12, net: 5, closedAt: '2026-01-06T10:00:00Z' }, { positionId: '5', symbol: 'XAUUSD', side: 'buy', lots: 1, entry: 10, exit: 14, net: 7, closedAt: '2026-01-06T11:00:00Z' }], { id: '9', currency: 'USD' });
  assert.equal(br.length, 1); assert.equal(br[0].net, 12); assert.equal(br[0].exit, 13, 'the average of its two parts'); assert.equal(br[0].lots, 2);
  const q = P.byPosition([{ positionId: '6', side: 'sell', lots: 0.03, exit: 100, net: 1, closedAt: '2026-01-06T12:00:00Z' }, { positionId: '6', side: 'sell', lots: 0.01, exit: 104, net: 1, closedAt: '2026-01-06T11:00:00Z' }], { id: '9' })[0]; assert.equal(q.exit, 101, 'weighted by lots, whatever the order'); assert.ok(!('xw' in q));
  const t = P.trades([{ key: '9:5', symbol: 'XAUUSD', side: 'buy', entry: 10, exit: 14, stop: 8, net: 12, ccy: 'USD', closedAt: '2026-01-06T11:00:00Z' }], br, has); assert.equal(t.length, 1); assert.equal(t[0].R, 2);
  const s = P.trades([{ symbol: 'XAUUSD', side: 'sell', entry: 10, exit: 12, stop: 11, net: -2, closedAt: '2026-01-06T11:00:00Z' }], [], has)[0]; assert.equal(s.R, -2);
});
test('the review never calls a small or lucky group a result', () => {
  const mkT = (n, f) => Array.from({ length: n }, (_, i) => ({ mk: 'xau', sym: 'XAUUSD', side: 1, open: null, close: T0 + i * 86400, net: f(i), ccy: 'USD', setup: '', R: null })), sess = () => 'london';
  assert.deepEqual(P.review(mkT(10, () => 5 + Math.random()), sess).sure, []); assert.deepEqual(P.review(mkT(60, (i) => (i % 2 ? 1 : -1)), sess).sure, []);
  assert.ok(P.review(mkT(60, (i) => 5 + (i % 3)), sess).sure.length); const r = P.review([...mkT(3, () => 1), { ...mkT(1, () => 9)[0], ccy: 'EUR' }], sess); assert.equal(r.other, 1); assert.equal(r.all.net, 3); assert.equal(P.review([], sess).all, null);
});
test('similar moves: only earlier, finished, non-overlapping stretches; a random walk gives no result', () => {
  const B = walk(4000), L = 30, h = 20, a = B.length - L, r = P.similar(B, a, B.length - 1, h, { floor: 0.8 }); assert.ok(r.n > 5);
  for (const q of r.hits) { assert.ok(q.end + h < a, 'its outcome is over before the move starts'); assert.ok(q.r >= 0.8); } const E = r.hits.map((q) => q.i).sort((x, y) => x - y); for (let i = 1; i < E.length; i++) assert.ok(E[i] - E[i - 1] >= L);
  // the future of the move is not read: another ending after it changes nothing
  const C = [...B, ...walk(50, 3).map((b, i) => ({ ...b, time: B[B.length - 1].time + (i + 1) * 900, close: 5000 }))]; assert.deepEqual(P.similar(C, a, B.length - 1, h, { floor: 0.8 }).hits, r.hits);
  let sure = 0; for (let s = 1; s <= 20; s++) { const W = walk(3000, s * 13), z = P.similar(W, W.length - L, W.length - 1, h, { floor: 0.8 }); if (z.n && P.verdict(z)[0] === 'good') sure++; } assert.ok(sure <= 4, sure + ' of 20 random walks called a result');
  assert.match(P.similar(B, 3990, 3995, 20).error, /10 to 300/); assert.match(P.similar(B, 50, 90, 20).error, /too few earlier/); assert.equal(P.verdict({ n: 0 })[0], 'neutral'); assert.equal(P.verdict({ n: 8, t: 9 })[0], 'warn');
});
test('similar moves: a planted pattern is found with its outcome', () => {
  const B = []; let p = 1000; const add = (d) => { const o = p; p += d; B.push({ time: T0 + B.length * 900, open: o, high: Math.max(o, p) + 0.2, low: Math.min(o, p) - 0.2, close: p }); };
  const w = walk(6000, 11).map((b, i, A) => (i ? b.close - A[i - 1].close : 0)); let n = 0; for (let k = 0; k < 40; k++) { for (let i = 0; i < 60; i++) add(w[n++]); for (let i = 0; i < 12; i++) add(2); for (let i = 0; i < 8; i++) add(-3); for (let i = 0; i < 10; i++) add(1.5); } B.splice(B.length - 10);
  const r = P.similar(B, B.length - 20, B.length - 1, 10); assert.ok(r.n >= 30, 'found ' + r.n); assert.ok(r.up > 0.9 && r.t > 2); assert.equal(P.verdict(r)[0], 'good');
});
