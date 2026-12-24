// The exit lab, the journal's lessons, "is this losing run normal?" and the true cost (24 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const L = createRequire(import.meta.url)('../assets/trade-lab.js');
const T0 = Date.parse('2026-12-01T10:00:00Z') / 1000, b = (i, open, high, low, close) => ({ time: T0 + i * 300, open, high, low, close });
const R = (r) => Object.fromEntries(r.map((v) => [v.k, v.R]));

test('exits: up to 2.5R, back to the entry and out at the stop; the sell is the mirror image', () => {
  const up = [b(0, 100, 101, 99.5, 100.8), b(1, 100.8, 102.5, 100.7, 102.4), b(2, 102.4, 102.4, 99.8, 99.9), b(3, 99.9, 100, 98.5, 98.6)], x = { side: 'buy', entry: 100, stop: 99, exit: 101.5, t: T0 };
  const got = R(L.exits(x, up)); assert.deepEqual(got, { mine: 1.5, r1: 1, r2: 2, r3: -1, r5: -1, be: 0, half: .5, trail: 1.4, swing: -1, day: -1, hold: -1 });
  const dn = up.map((k) => ({ time: k.time, open: 200 - k.open, high: 200 - k.low, low: 200 - k.high, close: 200 - k.close })); assert.deepEqual(R(L.exits({ side: 'sell', entry: 100, stop: 101, exit: 98.5, t: T0 }, dn)), got);
});
test('exits: the stop counts first, a gap is closed at the open, no stop means no replay, a candle before the entry is not used', () => {
  const x = { side: 'buy', entry: 100, stop: 99, exit: 100, t: T0 };
  assert.equal(R(L.exits(x, [b(0, 100, 103, 98.9, 102), b(1, 102, 103, 101, 102)])).r1, -1);
  assert.equal(R(L.exits(x, [b(0, 100, 100.5, 99.5, 100), b(1, 97, 98, 96, 97)])).r2, -3);
  assert.equal(L.exits({ ...x, stop: null }, [b(0, 100, 101, 99, 100), b(1, 100, 101, 99.5, 100)]), null); assert.equal(L.exits({ ...x, stop: 101 }, [b(0, 1, 1, 1, 1), b(1, 1, 1, 1, 1)]), null);
  assert.equal(R(L.exits(x, [b(-1, 100, 100, 90, 100), b(0, 100, 100.5, 99.5, 100), b(1, 100, 101.2, 99.9, 101)])).r1, 1);
  const o = L.exits(x, [b(0, 100, 100.4, 99.5, 100.2), b(1, 100.2, 100.6, 100, 100.5)]).find((v) => v.k === 'hold'); assert.equal(o.R, .5); assert.equal(o.open, true);
  const day = [b(143, 100, 100.2, 99.8, 100.1), b(144, 100.1, 105, 100, 104)].map((k) => k); assert.equal(R(L.exits({ ...x, t: T0 }, [b(0, 100, 100.4, 99.6, 100.2), ...day])).day, .1, 'New York closes at 17:00, 22:00 UTC in winter');
  const av = L.average([L.exits(x, day), L.exits(x, day)]); assert.equal(av.n, 2); assert.equal(av.rows.length, 11); assert.equal(L.average([null]), null);
  assert.equal(L.span(0, 3600).tf, '1m'); assert.equal(L.span(0, 5 * 86400).tf, '5m'); assert.equal(L.span(0, 30 * 86400).to, 30 * 86400);
});
test('lessons: the best setup needs five trades; a habit is shown when it lost money', () => {
  const t = (i, net, o = {}) => ({ net, closedAt: new Date((T0 + i * 86400) * 1000).toISOString(), openedAt: new Date((T0 + i * 86400 - 7200) * 1000).toISOString(), ...o });
  const rows = [...[50, 60, -20, 40, 70].map((n, i) => t(i, n, { setup: i ? 'QM' : 'qm ', R: 1 })), ...[-10, -20, -30, 5, 5].map((n, i) => t(i + 10, n, { setup: 'Chase', plan: 'no', mood: 'revenge' })), t(20, 500, { setup: 'Once' })];
  const l = L.lessons(rows); assert.equal(l.best.name, 'QM'); assert.equal(l.best.n, 5); assert.equal(l.worst.name, 'Chase'); assert.deepEqual(l.costly.map((h) => [h.name, h.n, h.net]), [['You went off your plan', 5, -50], ['You wanted the money back', 5, -50]]);
  const few = L.lessons(rows.slice(0, 3)); assert.equal(few.best, null); assert.equal(few.near.n, 3); assert.equal(L.lessons([]), null);
  const at = (h, net) => ({ net, openedAt: new Date((T0 + h * 600) * 1000).toISOString(), closedAt: new Date((T0 + h * 600 + 300) * 1000).toISOString() });
  assert.deepEqual(L.lessons([0, 1, 2, 3, 4, 5].map((h) => at(h, -5))).costly.map((h) => [h.name, h.n]), [['Opened within 30 minutes of a loss', 5], ['Your fourth trade of a day, or later', 3]]);
});
test('streak: the record against its own results in another order', () => {
  const v = Array.from({ length: 120 }, (_, i) => (i % 5 < 2 ? 2 : -1)), r = L.streak(v); assert.equal(r.now, 3); assert.equal(r.odd, false); assert.ok(r.lo >= 4 && r.hi <= 16 && r.lo < r.hi, r.lo + ' ' + r.hi); assert.match(L.streakLine(r), /^Normal: 3 losses in a row now/);
  assert.deepEqual(L.streak(v), r, 'the same answer each time');
  const bad = L.streak([...v, ...Array(25).fill(-1)]); assert.equal(bad.now, 28); assert.equal(bad.odd, true); assert.match(L.streakLine(bad), /^Not normal/);
  assert.match(L.streakLine(L.streak([1, -1, -1])), /too few/); assert.equal(L.streakLine(L.streak([])), ''); assert.match(L.streakLine(L.streak([...v, 2])), /^No losing run now/);
});
test('cost: money from the risk alone, and as a share of it', () => {
  const c = L.cost({ mk: 'xau', side: 'buy', entry: 3600, stop: 3590, risk: 100 }); assert.ok(Math.abs(c.spread - .6) < 1e-9 && Math.abs(c.commission - .864) < 1e-9 && Math.abs(c.night - 5.624) < 1e-9 && Math.abs(c.total - 7.088) < 1e-9);
  assert.match(L.costLine(c), /^Costs about \$1\.46 \(1\.5% of the risk\), plus \$5\.62 a night$/); assert.match(L.costLine(L.cost({ mk: 'xau', side: 'sell', entry: 3600, stop: 3610, risk: 100 })), /earns \$2\.64 a night/);
  const n = L.cost({ mk: 'nas100', side: 'buy', entry: 25000, stop: 24950, risk: 50 }); assert.ok(Math.abs(n.night - 25000 * .0644 / 360) < 1e-9); assert.ok(Math.abs(n.spread - .8) < 1e-9);
  assert.equal(L.cost({ mk: 'xpt', entry: 1, stop: 2, risk: 1 }), null); assert.equal(L.cost({ mk: 'xau', entry: 3600, stop: 3600, risk: 1 }), null);
});
const P = createRequire(import.meta.url)('../assets/pet-desk.js');
test('the companion argues against a trade with the figures it has, and only those', async () => {
  const now = Date.parse('2026-12-23T13:20:00Z'), day = (i, c, r = 20) => ({ time: now / 1000 - (30 - i) * 86400, open: c - 2, high: c + r / 2, low: c - r / 2, close: c });
  const down = Array.from({ length: 31 }, (_, i) => day(i, 3700 - i * 5)), ev = [{ id: 'cpi', key: 'USD|CPI m/m', at: '2026-12-23T13:30:00Z' }], held = [['xau', 'buy'], ['eurusd', 'buy']];
  const L = P.against({ market: 'xau', side: 'buy', entry: 3550, stop: 3549, target: 3550.5 }, down, ev, held, now), t = L.join('\n');
  assert.match(L[0], /CPI m\/m comes out in 10 min/); for (const w of [/daily trend is the other way/, /already hold this trade/, /same bet as your buy in EUR\/USD/, /ordinary noise can take it/, /risk more than you aim to win/]) assert.match(t, w);
  assert.doesNotMatch(P.against({ market: 'xau', side: 'sell' }, down, [], [], now).join(' '), /daily trend/); assert.deepEqual(P.against({ market: 'xau', side: 'buy' }, null, null, [], now), []);
  assert.deepEqual(P.parse('argue against buying gold'), { intent: 'argue', market: 'xau', side: 'buy' }); assert.equal(P.parse('talk me out of selling eurusd').side, 'sell'); assert.equal(P.parse('should i buy gold').intent, 'advice');
  const deps = { now: () => now, bars: async () => ({ bars: down }), json: async () => ev, held: () => held };
  assert.match(await P.run({ intent: 'argue', market: 'xau', side: null }, deps), /^The case against buying gold:\n• /); assert.match(await P.run({ intent: 'argue', market: 'xag', side: null }, { ...deps, held: () => [] }), /Against which side/);
  const h = P.headsUp(ev, now, held); assert.match(h.text, /CPI m\/m in 10 min\. You hold Gold and EUR\/USD/); assert.match(h.detail, /Moving the stop away is never the answer/); assert.doesNotMatch(P.headsUp(ev, now, [['de40', 'buy']]).text, /hold/);
});
