// gold-bos-london-exec: the limit-entry passes at the broker's ticks (offline, synthetic data)
import test from 'node:test';
import assert from 'node:assert/strict';
import { placeOf, entryQueries, fillOf, firstHit, deadOf, exitQueries, tickOrder, monthT } from '../research/edge/gold-bos-london-exec/run.mjs';
import { G, KEY } from '../research/edge/gold-bos-london-exec/orders.mjs';

const T0 = Date.UTC(2025, 2, 4, 8, 0) / 1000;   // a Tuesday, 08:00 UTC
const buy = { id: 'b0001', side: 1, tPlace: T0, open1: 3000, L: 2995, D: 30, rr: 2, expiry: T0 + 6 * 1800 };
const sell = { ...buy, id: 'b0002', side: -1, L: 3005 };

test('the rule is the search survivor', () => {
  assert.equal(KEY, '30m|bo2bos|noctx|none|lim|atr3|rr2|7-12');
  assert.deepEqual([G.tf, G.trig[0].kind, G.trig[0].P, G.trig[0].bo, G.entry.kind, G.entry.k, G.entry.wait, G.stop, G.rr, G.hold], ['30m', 'bo', 2, 'bos', 'lim', 0.5, 6, 3, 2, 48]);
  assert.deepEqual(G.hours, [7, 12]);
});

test('the broker limit moves by the basis, to the cent away from the market', () => {
  const P = new Map([[T0, [T0, 3000.2, 3000.6, 3, 0.4]]]);   // broker mid 3000.4 = candle open + 0.4
  const b = placeOf({ ...buy, L: 2995.003 }, P), s = placeOf({ ...sell, L: 3004.997 }, P);
  assert.equal(b.Lb, 2995.4); assert.equal(s.Lb, 3005.4);
  assert.equal(placeOf(buy, new Map([[T0, [T0, 3000, 3000.4, 61, 0.4]]])), null);   // older than 60 s
});

test('entry windows: candles near the limit, in the alive window, dir -2 for a buy and 2 for a sell', () => {
  const M5 = []; for (let k = -2; k < 40; k++) M5.push({ t: T0 + k * 300, o: 3000, h: 3001, l: k === 5 || k === 6 ? 2995.3 : 2999, c: 3000 });
  const q = entryQueries(buy, 2995.4, M5);
  assert.deepEqual(q, [['b0001|e0', T0 + 1500, T0 + 2100, 2995.4, -2]]);
  const M5s = M5.map((b) => ({ ...b, h: b.t === T0 + 300 * 37 ? 3004.8 : 3001 }));
  assert.deepEqual(entryQueries(sell, 3005.4, M5s), []);              // candle 37 is past the 6-candle expiry
  const q2 = entryQueries(sell, 3005.4, M5s.map((b) => ({ ...b, h: b.t === T0 ? 3004.6 : b.h })));
  assert.deepEqual(q2, [['b0002|e0', T0, T0 + 300, 3005.4, 2]]);
});

test('the fill is the first hit; a buy fills at the ask, a sell at the bid', () => {
  const F = new Map([['b0001|e0', ['b0001|e0', (T0 + 1600) * 1000, 2995.0, 2995.3]], ['b0001|e1', ['b0001|e1', (T0 + 1500) * 1000, 2995.1, 2995.38]]]);
  assert.deepEqual(fillOf({ ...buy, ne: 2 }, F), { A: 2995.38, ms: (T0 + 1500) * 1000, at: T0 + 1500, spread: 2995.38 - 2995.1 });
  assert.deepEqual(fillOf({ ...buy, ne: 0 }, F), { none: true });
  assert.equal(fillOf({ ...buy, ne: 3 }, F), undefined);   // a window not read
  assert.equal(firstHit(new Map([['x0', ['x0', null]]]), 'x', 1), null);
});

test('the time limit is the close of the 48th M30 candle after the fill candle', () => {
  const t = []; for (let k = 0; k < 120; k++) t.push(T0 + k * 1800);
  const D30 = { t, n: t.length, sec: 1800 };
  assert.equal(deadOf(D30, T0 + 1800 * 3 + 100), T0 + 1800 * 51 + 1800);
  assert.equal(deadOf(D30, T0 + 1800 * 3), T0 + 1800 * 51 + 1800);
});

test('a trade at the ticks: stop, target, time, costs and financing', () => {
  const o = { ...buy, ne: 1, fillAt: T0 + 1500, deadEnd: T0 + 1800 * 50, ns: 1, nt: 1 };
  const P = new Map([[T0, [T0, 3000.2, 3000.6, 3, 0.4]]]), fill = ['b0001|e0', (T0 + 1500) * 1000, 2995.0, 2995.3];
  const stopHit = ['b0001|s0', (T0 + 4000) * 1000, 2965.2, 2965.6], tgtHit = ['b0001|t0', (T0 + 5000) * 1000, 3055.4, 3055.7];
  let b = tickOrder(o, P, new Map([['b0001|e0', fill], ['b0001|s0', stopHit], ['b0001|t0', tgtHit]]), new Map());
  assert.equal(b.ex, 'stop'); assert.ok(Math.abs(b.R - (2965.2 - 2995.3) / 30) < 1e-9); assert.equal(b.nights, 0);
  assert.ok(Math.abs(b.net - (b.R - 2 * 0.000024 * 2995.3 / 30)) < 1e-9);
  b = tickOrder(o, P, new Map([['b0001|e0', fill], ['b0001|s0', ['b0001|s0', null]], ['b0001|t0', tgtHit]]), new Map());
  assert.equal(b.ex, 'target'); assert.equal(b.R, 2);
  const MD = new Map([[o.deadEnd, [o.deadEnd, 3000.3, 3000.7, 10, 0.4]]]);
  b = tickOrder(o, P, new Map([['b0001|e0', fill], ['b0001|s0', ['b0001|s0', null]], ['b0001|t0', ['b0001|t0', null]]]), MD);
  assert.equal(b.ex, 'time'); assert.ok(Math.abs(b.R - (3000.3 - 2995.3) / 30) < 1e-9);
  assert.equal(b.nights, 1);   // held over Tuesday 22:00 UTC
  assert.ok(Math.abs(b.fin - 0.000148 * 2995.3 / 30) < 1e-12);
  assert.deepEqual(tickOrder({ ...o, ne: 0 }, P, new Map(), MD), { noFill: true });
  assert.deepEqual(tickOrder(o, new Map(), new Map(), MD), { placeUnresolved: true });
});

test('exit windows start at the fill second', () => {
  const M5 = []; for (let k = 0; k < 30; k++) M5.push({ t: T0 + k * 300, o: 3000, h: 3001, l: k === 5 ? 2965 : 2999, c: 3000 });
  const o = { ...buy, fillAt: T0 + 1400.7, deadEnd: T0 + 9000 };
  const r = exitQueries(o, 2995.3, M5, 0, 0.4);
  assert.equal(r.ns, 1); assert.equal(r.nt, 0);
  assert.deepEqual(r.q[0], ['b0001|s0', T0 + 1500, T0 + 1800, 2965.3, -1]);
  const o2 = { ...o, fillAt: T0 + 1600.2 };
  assert.deepEqual(exitQueries(o2, 2995.3, M5, 0, 0.4).q[0].slice(1, 3), [T0 + 1600, T0 + 1800]);
});

test('calendar-month t counts empty months as zero', () => {
  const m = (y, mo) => Date.UTC(y, mo, 10) / 1000;
  const r = monthT([{ ts: m(2025, 0), v: 1 }, { ts: m(2025, 2), v: 2 }], Date.UTC(2025, 0, 1) / 1000, Date.UTC(2025, 3, 1) / 1000);
  assert.equal(r.months, 3);
  const mu = 1, sd = 1; assert.ok(Math.abs(r.t - mu / (sd / Math.sqrt(3))) < 1e-9);
});
