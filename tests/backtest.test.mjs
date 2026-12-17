// node --test tests/backtest.test.mjs — the Backtest lab engine (assets/backtest-engine.js): fills, stops, stats, prop-firm rules
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const BT = createRequire(import.meta.url)('../assets/backtest-engine.js');
const bar = (time, o, h, l, c) => ({ time, open: o, high: h, low: l, close: c });
const H = 3600, T0 = Date.UTC(2026, 0, 5, 8) / 1000;   // Mon 5 Jan 2026 08:00 UTC

test('a market buy with stop and target: sized by risk, closed at the target, R and net right', () => {
  const a = BT.newAccount(100000, { commission: 5 });
  const u = BT.units(1000, 100, 99); assert.equal(u, 1000);
  const p = BT.place(a, { side: 'buy', type: 'market', price: 100, stop: 99, target: 102, units: u }, T0);
  assert.equal(a.positions.length, 1); assert.equal(p.entry, 100);
  assert.deepEqual(BT.onBar(a, bar(T0 + H, 100.2, 101, 99.5, 100.8)), []);
  const ev = BT.onBar(a, bar(T0 + 2 * H, 100.8, 102.5, 100.6, 102.2));
  assert.equal(ev[0].kind, 'close'); assert.equal(ev[0].trade.reason, 'target'); assert.equal(ev[0].trade.R, 2); assert.equal(ev[0].trade.net, 1995); assert.equal(a.balance, 101995);
  assert.equal(ev[0].trade.mfe, 2.5); assert.equal(ev[0].trade.mae, 0.5);
});
test('never without a stop; stop on the wrong side refused; worst case when stop and target sit in one bar; a gap fills at the open', () => {
  const a = BT.newAccount(10000);
  assert.throws(() => BT.place(a, { side: 'sell', type: 'market', price: 50, units: 10 }, T0), /stop/);
  assert.throws(() => BT.place(a, { side: 'sell', type: 'market', price: 50, stop: 49, units: 10 }, T0), /losing side/);
  BT.place(a, { side: 'sell', type: 'market', price: 50, stop: 51, target: 48, units: 10 }, T0);
  let ev = BT.onBar(a, bar(T0 + H, 50, 51.5, 47.5, 49)); assert.equal(ev[0].trade.reason, 'stop (both in one bar)'); assert.equal(ev[0].trade.net, -10);
  const b = BT.newAccount(10000, { slFirst: false }); BT.place(b, { side: 'sell', type: 'market', price: 50, stop: 51, target: 48, units: 10 }, T0);
  ev = BT.onBar(b, bar(T0 + H, 50, 51.5, 47.5, 49)); assert.equal(ev[0].trade.reason, 'target (both in one bar)'); assert.equal(ev[0].trade.net, 20);
  const c = BT.newAccount(10000); BT.place(c, { side: 'buy', type: 'market', price: 50, stop: 49, target: 55, units: 10 }, T0);
  ev = BT.onBar(c, bar(T0 + H, 47, 48, 46, 47.5)); assert.equal(ev[0].trade.reason, 'stop (gap)'); assert.equal(ev[0].trade.exit, 47); assert.equal(ev[0].trade.net, -30);
});
test('limit and stop orders fill when touched or gapped through; spread is paid on entry; cancel works', () => {
  const a = BT.newAccount(10000, { spread: 0.1 });
  const lim = BT.place(a, { side: 'buy', type: 'limit', price: 98, stop: 97, target: 101, units: 10 }, T0); assert.equal(a.orders.length, 1);
  assert.deepEqual(BT.onBar(a, bar(T0 + H, 100, 101, 99, 100.5)), []);
  let ev = BT.onBar(a, bar(T0 + 2 * H, 99, 99.5, 97.8, 99.2)); assert.equal(ev[0].kind, 'fill'); assert.equal(ev[0].pos.entry, 98.1); assert.equal(a.orders.length, 0);
  const b = BT.newAccount(10000); BT.place(b, { side: 'sell', type: 'stop', price: 95, stop: 96, target: 90, units: 10 }, T0);
  ev = BT.onBar(b, bar(T0 + H, 94, 94.5, 92, 93)); assert.equal(ev[0].kind, 'fill'); assert.equal(ev[0].pos.entry, 94, 'gapped through: filled at the open');
  const c = BT.newAccount(10000); const o = BT.place(c, { side: 'buy', type: 'limit', price: 90, stop: 89, units: 1 }, T0); BT.cancel(c, o.id); assert.equal(c.orders.length, 0);
});
test('stats: win rate, profit factor, expectancy, drawdown, streaks, by weekday', () => {
  const closed = [{ net: 200, R: 2, openedAt: T0, closedAt: T0 + H, side: 'buy', reason: 'target', mfe: 2, mae: 0.3 }, { net: -100, R: -1, openedAt: T0 + 2 * H, closedAt: T0 + 3 * H, side: 'sell', reason: 'stop', mfe: 0.2, mae: 1 },
    { net: -100, R: -1, openedAt: T0 + 86400, closedAt: T0 + 86400 + H, side: 'buy', reason: 'stop', mfe: 0.5, mae: 1 }, { net: 300, R: 3, openedAt: T0 + 2 * 86400, closedAt: T0 + 2 * 86400 + H, side: 'buy', reason: 'manual', mfe: 3.2, mae: 0.1 }];
  const s = BT.stats(closed, 10000);
  assert.equal(s.n, 4); assert.equal(s.winRate, 0.5); assert.equal(s.net, 300); assert.equal(s.netR, 3); assert.equal(s.profitFactor, 2.5); assert.equal(s.expectancy, 75);
  assert.equal(s.maxDD, 200); assert.equal(s.bestStreak, 1); assert.equal(s.worstStreak, 2); assert.equal(s.byWeekday[1].n, 2); assert.equal(s.returnPct, 3);
  assert.deepEqual(BT.byDay(closed), { '2026-01-05': 100, '2026-01-06': -100, '2026-01-07': 300 });
});
test('FTMO rules: daily loss fails, max loss fails, target needs the minimum days, two phases then funded', () => {
  const F = BT.FIRMS.find((f) => f.id === 'ftmo2');
  // daily loss: 5% of 100k = 5,000 in one day
  let a = BT.newAccount(100000), ch = BT.newChallenge(F);
  BT.evaluate(ch, a, 100, T0); a.balance = 95000; BT.evaluate(ch, a, 100, T0 + H);
  assert.equal(ch.status, 'failed'); assert.match(ch.reason, /daily loss/);
  // max loss: 2,500 a day over 4 days -> at 90,000 fails
  a = BT.newAccount(100000); ch = BT.newChallenge(F);
  for (let d = 0; d < 4; d++) { BT.evaluate(ch, a, 100, T0 + d * 86400); a.balance -= 2500; BT.evaluate(ch, a, 100, T0 + d * 86400 + H); }
  assert.equal(ch.status, 'failed'); assert.match(ch.reason, /maximum loss/);
  // target in 2 days: waits for 4 trading days, then phase 2, then funded
  a = BT.newAccount(100000); ch = BT.newChallenge(F);
  const tradeDay = (d, net) => { const t = T0 + d * 86400; BT.evaluate(ch, a, 100, t); a.balance = BT.r2(a.balance + net); a.closed.push({ net, closedAt: t + H, openedAt: t }); BT.evaluate(ch, a, 100, t + H); };
  tradeDay(0, 6000); tradeDay(1, 4500); assert.equal(ch.status, 'live'); assert.match(ch.progress.waiting, /2 more trading days/);
  tradeDay(2, 100); tradeDay(3, 100); assert.equal(ch.status, 'live'); assert.equal(ch.phase, 1, 'phase 2 begins'); assert.equal(a.balance, 100000, 'the verification account starts fresh');
  for (let d = 4; d < 8; d++) tradeDay(d, 1500);
  assert.equal(ch.status, 'funded'); assert.equal(ch.history.filter((h) => h.event === 'passed').length, 2);
});
test('Topstep rules: trailing EOD drawdown locks at the start balance; consistency holds the pass', () => {
  const F = BT.FIRMS.find((f) => f.id === 'ts50'); let a = BT.newAccount(50000), ch = BT.newChallenge(F);
  // day 1 ends at 51,000: the floor trails to 49,000 next day; a drop to 49,000 then fails
  BT.evaluate(ch, a, 100, T0); a.balance = 51000; BT.evaluate(ch, a, 100, T0 + H);
  BT.evaluate(ch, a, 100, T0 + 86400); assert.equal(ch.progress.floor, 49000);
  a.balance = 49000; BT.evaluate(ch, a, 100, T0 + 86400 + H); assert.equal(ch.status, 'failed'); assert.match(ch.reason, /trailing drawdown/);
  // the floor never rises above the start balance
  a = BT.newAccount(50000); ch = BT.newChallenge(F); BT.evaluate(ch, a, 100, T0); a.balance = 54000; BT.evaluate(ch, a, 100, T0 + H); BT.evaluate(ch, a, 100, T0 + 86400); assert.equal(ch.progress.floor, 50000);
  // consistency: one day with 2,900 of a 3,000 profit is 97% > 50%: target reached but not passed
  a = BT.newAccount(50000); ch = BT.newChallenge(F);
  const day = (d, net) => { const t = T0 + d * 86400; BT.evaluate(ch, a, 100, t); a.balance += net; a.closed.push({ net, closedAt: t + H, openedAt: t }); BT.evaluate(ch, a, 100, t + H); };
  day(0, 2900); day(1, 150); assert.equal(ch.status, 'live'); assert.match(ch.progress.waiting, /best day/);
  for (let d = 2; d < 6; d++) day(d, 800); assert.equal(ch.status, 'funded');
});

test('partial close books its own record and leaves the rest running; a trailing stop follows the highs and never retreats', () => {
  const a = BT.newAccount(10000); const p = BT.place(a, { side: 'buy', type: 'market', price: 100, stop: 99, target: 104, units: 100 }, T0);
  const c = BT.closePartial(a, p, 101, T0 + H, 0.5); assert.equal(c.net, 50); assert.equal(c.R, 0.5, 'half the size at +1R'); assert.equal(c.Rmove, 1); assert.equal(p.units, 50); assert.equal(a.balance, 10050); assert.equal(a.positions.length, 1); assert.match(c.note, /50% closed/);
  p.trail = 1.5; BT.onBar(a, bar(T0 + 2 * H, 101, 102.5, 100.8, 102)); assert.equal(p.stop, 101, 'stop trails to high - 1.5');
  BT.onBar(a, bar(T0 + 3 * H, 102, 102.2, 101.5, 101.8)); assert.equal(p.stop, 101, 'never backwards');
  const ev = BT.onBar(a, bar(T0 + 4 * H, 101.8, 101.9, 100.5, 100.7)); assert.equal(ev[0].trade.reason, 'stop'); assert.equal(ev[0].trade.exit, 101); assert.equal(ev[0].trade.net, 50);
  const s = BT.stats(a.closed, 10000); assert.equal(s.n, 1, 'one trade'); assert.equal(s.netR, 1); assert.equal(s.holdAvg, 3); assert.deepEqual(s.rDist, { '1..2R': 1 });
});

test('Monte Carlo: a winning edge passes often, a losing one fails; daily loss and trailing rules bite; seeded and stable', () => {
  const good = [2, -1, 2, -1, 2, -1, -1, 3, -1, 2], bad = [1, -1, -1, -1, 1, -1, -1, 2, -1, -1];
  const g = BT.monteCarlo(good, { risk: 0.01, target: 0.10, maxLoss: 0.10, dailyLoss: 0.05, perDay: 2, n: 1500, seed: 3 });
  const b = BT.monteCarlo(bad, { risk: 0.01, target: 0.10, maxLoss: 0.10, dailyLoss: 0.05, perDay: 2, n: 1500, seed: 3 });
  assert.ok(g.pass > 0.8, `good passes ${g.pass}`); assert.ok(b.fail > 0.8, `bad fails ${b.fail}`); assert.equal(g.pass + g.fail + g.unfinished, 1);
  assert.deepEqual(BT.monteCarlo(good, { seed: 3, n: 500 }), BT.monteCarlo(good, { seed: 3, n: 500 }), 'same seed, same answer');
  const big = BT.monteCarlo(good, { risk: 0.03, target: 0.10, maxLoss: 0.10, dailyLoss: 0.05, perDay: 3, n: 1500, seed: 3 });
  assert.ok(big.failDaily > 0, 'three 3% losers in a day breach a 5% daily limit');
  const trail = BT.monteCarlo(good, { risk: 0.01, target: 0.06, maxLoss: 0.03, dd: 'eod', perDay: 2, n: 1500, seed: 3 }), stat = BT.monteCarlo(good, { risk: 0.01, target: 0.06, maxLoss: 0.03, dd: 'static', perDay: 2, n: 1500, seed: 3 });
  assert.ok(trail.fail >= stat.fail, 'a trailing floor never fails less than a static one');
  assert.equal(BT.monteCarlo([1, 2], {}), null, 'too few trades');
  const br = BT.bestRisk(good, { target: 0.10, maxLoss: 0.10, dailyLoss: 0.05, perDay: 2, seed: 3 }); assert.ok(br.risk > 0 && br.pass >= g.pass - 0.05);
});
test('Monte Carlo fan and risk curve are recording only: same answer with or without them', () => {
  const R = [2, -1, -1, 1.5, -1, 2, -1, 0.5, -1, 3], o = { risk: 0.01, target: 0.10, maxLoss: 0.10, dailyLoss: 0.05, perDay: 2, n: 1200, seed: 11 };
  const plain = BT.monteCarlo(R, o), { fan, ...rest } = BT.monteCarlo(R, { ...o, fan: 60 });
  assert.deepEqual(rest, plain, 'the fan does not change the simulation');
  assert.equal(fan.steps, 60); for (const p of [5, 25, 50, 75, 95]) assert.equal(fan.p[p].length, 60);
  for (let i = 0; i < 60; i++) { assert.ok(fan.p[5][i] <= fan.p[25][i] && fan.p[25][i] <= fan.p[50][i] && fan.p[50][i] <= fan.p[75][i] && fan.p[75][i] <= fan.p[95][i], 'percentiles ordered'); if (i) assert.ok(fan.done[i] >= fan.done[i - 1], 'finished share only grows'); }
  assert.ok(fan.p[5][59] >= -10.5 - 3 && fan.p[95][59] <= 10 + 3, 'paths stop at the floor / target (plus one trade)');
  assert.ok([-1, 0.5].includes(fan.p[50][0]), 'after one trade the median is one draw at 1% risk');
  const br = BT.bestRisk(R, { ...o, n: 600 }); assert.equal(br.curve.length, 9);
  assert.equal(br.pass, Math.max(...br.curve.map((c) => c.pass)), 'the best risk is the top of the curve');
  assert.equal(br.fan, undefined, 'no fan in the scan');
});
test('stats split by trading session and by mistake tag', () => {
  const H = 3600, d = Date.UTC(2026, 0, 6) / 1000;
  const closed = [{ net: 100, R: 1, openedAt: d + 8 * H, closedAt: d + 9 * H, side: 'buy', mistakes: [] }, { net: -100, R: -1, openedAt: d + 14 * H, closedAt: d + 15 * H, side: 'sell', mistakes: ['FOMO'] },
    { net: -50, R: -0.5, openedAt: d + 2 * H, closedAt: d + 3 * H, side: 'buy', mistakes: ['FOMO', 'Moved stop'] }];
  const s = BT.stats(closed, 10000);
  assert.equal(s.bySession.London.n, 1); assert.equal(s.bySession['New York'].net, -100); assert.equal(s.bySession.Asia.n, 1);
  assert.equal(s.byMistake.FOMO.n, 2); assert.equal(s.byMistake.FOMO.R, -1.5); assert.equal(s.byMistake.none.n, 1); assert.equal(s.byMistake['Moved stop'].n, 1);
});

// ---- correctness audit (9 Nov 2026): hand-computed expectations ------------------------------------------------------
test('stop and target in one bar that opened through the stop: exit at the open (worse than the stop)', () => {
  const a = BT.newAccount(10000); BT.place(a, { side: 'buy', type: 'market', price: 100, stop: 99, target: 102, units: 10 }, T0);
  const ev = BT.onBar(a, bar(T0 + H, 98, 102.5, 97, 101)); // opened 98 under the 99 stop, then ran to 102.5
  assert.equal(ev[0].trade.exit, 98); assert.equal(ev[0].trade.net, -20); assert.equal(ev[0].trade.R, -2);
});
test('a bar that opens beyond the target takes the target even if it later reaches the stop (the order is known)', () => {
  const a = BT.newAccount(10000); BT.place(a, { side: 'buy', type: 'market', price: 100, stop: 99, target: 102, units: 10 }, T0);
  const ev = BT.onBar(a, bar(T0 + H, 103, 103.5, 98.5, 99)); assert.equal(ev[0].trade.exit, 102); assert.equal(ev[0].trade.net, 20);
});
test('commission is charged once per trade, split across partial closes', () => {
  const a = BT.newAccount(10000, { commission: 10 }); const p = BT.place(a, { side: 'buy', type: 'market', price: 100, stop: 99, units: 100 }, T0);
  assert.equal(BT.closePartial(a, p, 101, T0 + H, 0.5).net, 45); assert.equal(BT.close(a, p, 101, T0 + 2 * H, 'manual').net, 45);
  assert.equal(a.balance, 10090);
});
test('a scaled-out trade counts once in the stats and its R is size-weighted (half at +2R, half at -1R = +0.5R)', () => {
  const a = BT.newAccount(10000); const p = BT.place(a, { side: 'buy', type: 'market', price: 100, stop: 99, units: 100 }, T0);
  BT.closePartial(a, p, 102, T0 + H, 0.5); BT.onBar(a, bar(T0 + 2 * H, 101, 101.2, 98.5, 99));
  assert.equal(a.balance, 10050); const s = BT.stats(a.closed, 10000);
  assert.equal(s.n, 1); assert.equal(s.netR, 0.5); assert.equal(s.net, 50); assert.equal(s.winRate, 1);
  assert.deepEqual(BT.trades(a.closed).map((t) => t.R), [0.5]);
});
test('daily loss counts a drop on the first bar of a new day (reference = previous day-end equity)', () => {
  const F = BT.FIRMS.find((f) => f.id === 'ftmo2'), a = BT.newAccount(100000), ch = BT.newChallenge(F);
  BT.evaluate(ch, a, 100, T0); a.balance = 95000; BT.evaluate(ch, a, 100, T0 + 86400);
  assert.equal(ch.status, 'failed'); assert.match(ch.reason, /daily loss/);
});
test('the rules see the worst equity inside the bar, not only the close', () => {
  const F = BT.FIRMS.find((f) => f.id === 'ftmo2'), a = BT.newAccount(100000), ch = BT.newChallenge(F);
  BT.evaluate(ch, a, 100, T0); BT.place(a, { side: 'buy', type: 'market', price: 100, stop: 90, units: 1000 }, T0);
  BT.evaluate(ch, a, 99, T0 + H, bar(T0 + H, 100, 100.5, 94.9, 99));   // low 94.9: equity 94,900, down 5,100
  assert.equal(ch.status, 'failed'); assert.match(ch.reason, /daily loss/);
});
test('phase 2 does not inherit phase-1 trades closed on the same day', () => {
  const F = BT.FIRMS.find((f) => f.id === 'ftmo2'), a = BT.newAccount(100000), ch = BT.newChallenge(F);
  const tradeDay = (d, net) => { const t = T0 + d * 86400; BT.evaluate(ch, a, 100, t); a.balance = BT.r2(a.balance + net); a.closed.push({ net, closedAt: t + H, openedAt: t }); BT.evaluate(ch, a, 100, t + H); };
  tradeDay(0, 6000); tradeDay(1, 4500); tradeDay(2, 100); tradeDay(3, 100); assert.equal(ch.phase, 1);
  BT.evaluate(ch, a, 100, T0 + 3 * 86400 + 2 * H); const d = Object.values(ch.days)[0];
  assert.equal(d.trades, 0); assert.equal(d.net, 0); assert.equal(ch.progress.tradingDays, 0);
});

// ---- changing the replay's timeframe in the middle of a session (11 Nov 2026) --------------------------------------------
// One-minute candles from a seeded walk (with a weekend-like hole), every other timeframe aggregated from them the way the
// candle proxy serves them: UTC-aligned, a candle of `sec` seconds covers [time, time + sec).
const M = 60, D0 = Date.UTC(2026, 0, 5) / 1000;   // Mon 5 Jan 2026 00:00 UTC
function walk(n, seed = 7, hole = null) { let a = seed >>> 0; const rnd = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = []; let px = 2000; for (let i = 0; i < n; i++) { const time = D0 + i * M; const o = px, c = +(o + (rnd() - 0.5) * 1.6).toFixed(2), h = +(Math.max(o, c) + rnd() * 0.5).toFixed(2), l = +(Math.min(o, c) - rnd() * 0.5).toFixed(2); px = c; if (hole && time >= hole[0] && time < hole[1]) continue; out.push({ time, open: o, high: h, low: l, close: c, volume: 1 + Math.floor(rnd() * 9) }); } return out; }
function agg(m1, sec) { const out = []; for (const b of m1) { const t = Math.floor(b.time / sec) * sec, k = out[out.length - 1]; if (k && k.time === t) { k.high = Math.max(k.high, b.high); k.low = Math.min(k.low, b.low); k.close = b.close; k.volume += b.volume; } else out.push({ time: t, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume }); } return out; }
const SECS = { '1m': 60, '2m': 120, '5m': 300, '10m': 600, '15m': 900, '30m': 1800, '1h': 3600, '2h': 7200, '4h': 14400, '1d': 86400 };
const M1 = walk(6 * 1440, 11, [D0 + 20 * 3600, D0 + 22 * 3600]), SER = Object.fromEntries(Object.entries(SECS).map(([k, s]) => [k, agg(M1, s)]));
// what the page does at a switch, with the candles of every timeframe at hand: seat the moment T on the new series
function seatOn(tf, T, series = SER) { const sec = SECS[tf], bars = series[tf].map((b) => ({ ...b })), plan = BT.tfPlan(bars, sec, T); let seat = { idx: plan.closed, part: null };
  if (plan.straddle >= 0) { const full = bars[plan.straddle], g = BT.tfFineSec(sec, full.time, T), gtf = Object.keys(SECS).find((k) => SECS[k] === g); seat = BT.tfPart(full, plan.straddle, sec, T, series[gtf].filter((b) => b.time >= full.time && b.time < full.time + sec), g); }
  BT.tfSeat(bars, seat.part); return { tf, sec, bars, idx: seat.idx, part: seat.part }; }
// one step, as the page's step(): the rest of a forming candle, else the next bar
function stepOn(V, a, ch = null) { const seq = BT.tfNext(V.bars, V.idx, V.part); if (!seq.length) return []; const ev = BT.advance(a, ch, seq); if (V.part) { BT.tfUnseat(V.bars, V.part); V.part = null; } else V.idx++; return ev; }
const visible = (V) => V.bars.slice(0, V.idx);
const m1Range = (from, to) => M1.filter((b) => b.time >= from && b.time < to);
const hiLo = (bs) => ({ high: Math.max(...bs.map((b) => b.high)), low: Math.min(...bs.map((b) => b.low)), open: bs[0].open, close: bs[bs.length - 1].close });

test('timeframe switch: the moment is the end of the last replayed bar; the plan counts the bars that ended by it', () => {
  const b15 = SER['15m'], T = BT.tfMoment(b15, 40, 900, null); assert.equal(T, b15[39].time + 900);
  for (const tf of Object.keys(SECS)) { const p = BT.tfPlan(SER[tf], SECS[tf], T), bars = SER[tf];
    assert.ok(bars.slice(0, p.closed).every((b) => b.time + SECS[tf] <= T), tf + ': closed bars ended by the moment');
    assert.ok(bars.slice(p.closed + (p.straddle >= 0 ? 1 : 0)).every((b) => b.time >= T), tf + ': the rest starts at or after it');
    if (p.straddle >= 0) { const s = bars[p.straddle]; assert.ok(s.time < T && s.time + SECS[tf] > T, tf + ': the forming bar contains the moment'); } }
  assert.equal(BT.tfPlan(b15, 900, T).straddle, -1); assert.equal(BT.tfPlan(b15, 900, T).closed, 40);
  assert.equal(BT.tfMoment(b15, 40, 900, { T: 123 }), 123, 'a forming candle carries its own moment');
});

test('timeframe switch: the finer timeframe tiles both halves of the cut candle', () => {
  assert.equal(BT.tfFineSec(3600, D0, D0 + 900), 900); assert.equal(BT.tfFineSec(3600, D0, D0 + 1500), 300); assert.equal(BT.tfFineSec(600, D0 + 600, D0 + 900), 300);
  assert.equal(BT.tfFineSec(300, D0, D0 + 120), 60, '2m to 5m is cut on one-minute candles'); assert.equal(BT.tfFineSec(86400, D0, D0 + 13 * 3600 + 25 * 60), 300);
  assert.equal(BT.tfFineSec(86400, D0, D0 + 4 * 3600), 14400); assert.equal(BT.tfFineSec(60, D0, D0 + 30), 30, 'a minute cut at half past is cut on 30 s candles (18 Nov 2026)'); assert.equal(BT.tfFineSec(30, D0, D0 + 15), 15); assert.equal(BT.tfFineSec(15, D0, D0 + 5), 0, 'nothing finer than 15 seconds');
  for (const [k, sec] of Object.entries(SECS)) for (let T = D0 + 60; T < D0 + 86400; T += 60 * 7) { const s = Math.floor(T / sec) * sec; if (s === T) continue; const g = BT.tfFineSec(sec, s, T); assert.ok(g >= 60 && sec % g === 0 && (T - s) % g === 0, k); }
});

test('timeframe switch to a HIGHER timeframe mid-candle: the candle shows as forming from replayed prices only; no future data', () => {
  for (const [lo, hi, n] of [['5m', '15m', 200], ['5m', '1h', 500], ['15m', '4h', 70], ['1m', '5m', 333], ['2m', '5m', 501], ['10m', '15m', 100], ['15m', '1d', 150], ['1m', '1d', 2000]]) {
    const T = BT.tfMoment(SER[lo], n, SECS[lo], null), V = seatOn(hi, T), sec = SECS[hi];
    assert.ok(V.part, `${lo} → ${hi}: a candle is forming`); const f = V.bars[V.idx - 1], seen = hiLo(m1Range(V.part.full.time, T));
    assert.equal(f.forming, true); assert.equal(f.time, V.part.full.time); assert.deepEqual({ open: f.open, high: f.high, low: f.low, close: f.close }, seen, `${lo} → ${hi}: the forming candle is exactly what was replayed`);
    assert.equal(f.close, SER[lo][n - 1].close, 'the last price does not move at a switch');
    assert.ok(visible(V).every((b) => b.forming || b.time + sec <= T), 'every other visible candle ended by the moment');
    assert.ok(V.part.rest.every((b) => b.time >= T && b.time < f.time + sec) && V.part.rest[0].time >= T, 'what is left to process starts at the moment');
    // the proof: change every price from the moment on and the screen is the same
    const fut = Object.fromEntries(Object.keys(SECS).map((k) => [k, agg(M1.map((b) => (b.time >= T ? { ...b, open: b.open + 500, high: b.high + 900, low: b.low + 100, close: b.close + 500 } : b)), SECS[k])]));
    assert.deepEqual(visible(seatOn(hi, T, fut)), visible(V), `${lo} → ${hi}: nothing on screen depends on a price after the moment`);
  }
});

test('timeframe switch to a LOWER timeframe: only candles that closed by the moment; no future data; unaligned pairs form honestly', () => {
  for (const [hi, lo, n] of [['15m', '5m', 77], ['1h', '1m', 30], ['4h', '15m', 9], ['1d', '1h', 2], ['15m', '10m', 51], ['5m', '2m', 301], ['15m', '2m', 33]]) {
    const T = BT.tfMoment(SER[hi], n, SECS[hi], null), V = seatOn(lo, T), sec = SECS[lo];
    assert.ok(visible(V).every((b) => b.forming || b.time + sec <= T), `${hi} → ${lo}: closed candles only`);
    assert.equal(visible(V)[V.idx - 1].close, SER[hi][n - 1].close, `${hi} → ${lo}: the last price does not move`);
    if (T % sec === 0) { assert.equal(V.part, null, `${hi} → ${lo}: aligned, nothing forming`); assert.equal(V.bars[V.idx].time >= T, true); }
    else { assert.ok(V.part && V.part.T === T, `${hi} → ${lo}: the lower candle that contains the moment is forming`); const seen = hiLo(m1Range(V.part.full.time, T)), f = V.part.formed; assert.deepEqual({ open: f.open, high: f.high, low: f.low, close: f.close }, seen); }
    const fut = Object.fromEntries(Object.keys(SECS).map((k) => [k, agg(M1.map((b) => (b.time >= T ? { ...b, open: 1, high: 2, low: 0.5, close: 1 } : b)), SECS[k])]));
    assert.deepEqual(visible(seatOn(lo, T, fut)), visible(V), `${hi} → ${lo}: nothing on screen depends on a price after the moment`);
  }
});

test('timeframe switch: the account is untouched, and stepping the forming candle equals stepping the lower timeframe (each price once)', () => {
  const lo = '5m', hi = '1h', n = SER['5m'].findIndex((b, i) => i > 400 && (b.time + 300) % 3600 === 300) + 1, T = BT.tfMoment(SER[lo], n, 300, null), px = SER[lo][n - 1].close;
  const mk = () => { const a = BT.newAccount(100000, { commission: 2 }); BT.place(a, { side: 'buy', type: 'market', price: px, stop: px - 1.1, target: px + 2.2, units: 100 }, SER[lo][n - 1].time); BT.place(a, { side: 'sell', type: 'market', price: px, stop: px + 0.9, target: px - 3, units: 50 }, SER[lo][n - 1].time).trail = 0.9;
    BT.place(a, { side: 'buy', type: 'limit', price: px - 0.6, stop: px - 2, target: px + 2, units: 10 }, SER[lo][n - 1].time); BT.place(a, { side: 'sell', type: 'stop', price: px - 0.8, stop: px + 1, target: px - 4, units: 10 }, SER[lo][n - 1].time); return a; };
  const A = mk(), B = mk(), chA = BT.newChallenge(BT.FIRMS[0]), chB = BT.newChallenge(BT.FIRMS[0]), before = JSON.stringify(B);
  const V = seatOn(hi, T); assert.equal(JSON.stringify(B), before, 'seating the moment on another timeframe changes nothing in the account');
  assert.ok(V.part && V.part.g === 300);
  // A stays on 5m and steps to the end of the hour; B is on the hour and takes ONE step
  const VA = { bars: SER[lo], idx: n, part: null }, end = V.part.full.time + 3600; const evA = []; while (VA.idx < VA.bars.length && VA.bars[VA.idx].time < end) evA.push(...stepOn(VA, A, chA));
  const evB = stepOn(V, B, chB);
  assert.deepEqual(JSON.parse(JSON.stringify(B)), JSON.parse(JSON.stringify(A)), 'same positions, orders, stops, targets, MFE / MAE, hold, closed trades and balance');
  assert.deepEqual(JSON.parse(JSON.stringify(chB)), JSON.parse(JSON.stringify(chA)), 'same challenge state');
  assert.equal(evB.length, evA.length); assert.ok(evB.length > 0, 'the path really did something (fills or exits)');
  assert.equal(V.part, null); assert.equal(V.bars[V.idx - 1].forming, undefined, 'the full candle took the forming one\'s place');
  assert.deepEqual(V.bars[V.idx - 1], SER[hi][V.idx - 1]); assert.equal(BT.tfMoment(V.bars, V.idx, 3600, V.part), end, 'the moment is now the end of that candle');
  assert.equal(BT.tfMoment(V.bars, V.idx, 3600, null), BT.tfMoment(VA.bars, VA.idx, 300, null));
});

test('timeframe switch: a stop hit in the rest of the forming candle is taken once; one hit before the switch is not taken again', () => {
  // find a 15m bar in the middle of an hour and a stop that only the REST of the hour reaches
  const b15 = SER['15m']; let done = 0;
  for (let n = 30; n < b15.length - 8 && done < 12; n++) { const T = BT.tfMoment(b15, n, 900, null); if (T % 3600 !== 900) continue; const V = seatOn('1h', T); if (!V.part) continue;
    const px = b15[n - 1].close, restLow = Math.min(...V.part.rest.map((b) => b.low)), stop = +(restLow + 0.05).toFixed(2); if (!(stop < px - 0.2)) continue; done++;
    const a = BT.newAccount(100000); BT.place(a, { side: 'buy', type: 'market', price: px, stop, units: 10 }, b15[n - 1].time);
    const ev = stepOn(V, a).filter((e) => e.kind === 'close'); assert.equal(ev.length, 1, 'closed once'); assert.match(ev[0].trade.reason, /^stop/); assert.ok(ev[0].trade.exit <= stop);
    assert.ok(ev[0].trade.closedAt >= T, 'the exit is stamped inside the rest of the candle, never before the moment');
    for (let k = 0; k < 5; k++) assert.equal(stepOn(V, a).filter((e) => e.kind === 'close').length, 0); assert.equal(a.closed.length, 1); assert.equal(a.positions.length, 0);
    // switching straight back down after the stop: nothing left to take, nothing re-opened
    const V2 = seatOn('15m', BT.tfMoment(V.bars, V.idx, 3600, V.part)); for (let k = 0; k < 4; k++) stepOn(V2, a); assert.equal(a.closed.length, 1); }
  assert.ok(done >= 3, 'cases found: ' + done);
  // a low made BEFORE the moment (inside the formed part) must not fill an order placed at the moment, nor stop a position opened at it
  let seen = 0;
  for (let n = 30; n < b15.length - 8 && seen < 12; n++) { const T = BT.tfMoment(b15, n, 900, null); if (T % 3600 !== 2700) continue; const V = seatOn('1h', T); if (!V.part) continue;
    const f = V.part.formed, restLow = Math.min(...V.part.rest.map((b) => b.low)), px = f.close; if (!(f.low < restLow - 0.3 && f.low < px - 0.3)) continue; seen++;
    const level = +(f.low + 0.1).toFixed(2); assert.ok(level < restLow && level < px);
    const a = BT.newAccount(100000); BT.place(a, { side: 'buy', type: 'limit', price: level, stop: level - 5, units: 1 }, f.time); BT.place(a, { side: 'buy', type: 'market', price: px, stop: level, units: 1 }, f.time);
    const ev = stepOn(V, a); assert.equal(ev.length, 0, 'the earlier low is in the full candle but was replayed before the order existed'); assert.equal(a.orders.length, 1); assert.equal(a.positions.length, 1);
    assert.ok(V.bars[V.idx - 1].low <= level, 'the full candle does hold that low: processing it whole would have been wrong'); }
  assert.ok(seen >= 2, 'cases found: ' + seen);
});

test('timeframe switch: stops are never dropped or loosened; a chain of switches up and down keeps one account and one moment', () => {
  const order = ['15m', '5m', '1h', '10m', '4h', '2m', '15m', '1d', '1m', '30m', '2h', '5m']; let V = { tf: '15m', sec: 900, bars: SER['15m'].map((b) => ({ ...b })), idx: 120, part: null };
  const a = BT.newAccount(100000), ch = BT.newChallenge(BT.FIRMS[0]); let px = V.bars[V.idx - 1].close; BT.place(a, { side: 'buy', type: 'market', price: px, stop: px - 40, target: px + 60, units: 5 }, V.bars[V.idx - 1].time).trail = 40; BT.place(a, { side: 'sell', type: 'limit', price: px + 30, stop: px + 70, units: 2 }, V.bars[V.idx - 1].time);
  let Tprev = BT.tfMoment(V.bars, V.idx, V.sec, V.part);
  for (const tf of order) { const T = BT.tfMoment(V.bars, V.idx, V.sec, V.part); assert.ok(T >= Tprev, 'the moment never goes back'); Tprev = T;
    const snap = JSON.stringify(a), stops = a.positions.map((p) => p.stop).concat(a.orders.map((o) => o.stop));
    V = seatOn(tf, T); assert.equal(JSON.stringify(a), snap, tf + ': the switch itself changes nothing'); assert.equal(BT.tfMoment(V.bars, V.idx, V.sec, V.part), T, tf + ': same moment after the switch');
    assert.ok(visible(V).every((b) => b.forming || b.time + V.sec <= T)); assert.equal(V.bars[V.idx - 1].close, m1Range(0, T).pop().close, tf + ': the last price is the last replayed price');
    assert.deepEqual(a.positions.map((p) => p.stop).concat(a.orders.map((o) => o.stop)), stops); assert.ok(a.positions.every((p) => p.stop > 0) && a.orders.every((o) => o.stop > 0), 'every trade keeps its stop');
    const s0 = a.positions[0] ? a.positions[0].stop : null; for (let k = 0; k < 3; k++) stepOn(V, a, ch); if (s0 != null && a.positions[0]) assert.ok(a.positions[0].stop >= s0, 'a trailed stop only tightens'); }
  assert.equal(a.closed.length + a.positions.length + a.orders.length, 2, 'no trade lost, none doubled');
});

test('timeframe switch: a hole in the data (weekend) never makes a candle form from nothing or lose its rest', () => {
  const holeFrom = D0 + 20 * 3600, holeTo = D0 + 22 * 3600, b5 = SER['5m'];
  // moment = the last 5m bar before the hole ends at 20:00; on 4h (16:00-20:00) that is the bar's edge: nothing forms
  const n = b5.findIndex((b) => b.time >= holeFrom), T = BT.tfMoment(b5, n, 300, null); assert.equal(T, holeFrom); assert.equal(seatOn('4h', T).part, null);
  // on 1d the day is forming, and its rest starts after the hole
  const Vd = seatOn('1d', T); assert.ok(Vd.part && Vd.part.rest[0].time >= T && Vd.part.rest[0].open === m1Range(holeTo, holeTo + 60)[0].open, 'the rest opens with the first trade after the hole');
  // a moment inside a 2h candle whose first half is the hole (20:00-22:00 missing, 22:00-24:00 traded): 30 minutes in
  const T2 = holeTo + 1800, V4 = seatOn('4h', T2); assert.ok(V4.part); assert.equal(V4.part.formed.open, m1Range(holeTo, T2)[0].open);
  // rest empty → the candle is complete; formed empty → it is wholly ahead
  const full = { time: D0, open: 1, high: 2, low: 0.5, close: 1.5 }, f = (t) => ({ time: t, open: 1, high: 1, low: 1, close: 1 });
  assert.deepEqual(BT.tfPart(full, 7, 3600, D0 + 1800, [f(D0), f(D0 + 900)], 900), { idx: 8, part: null }); assert.deepEqual(BT.tfPart(full, 7, 3600, D0 + 1800, [f(D0 + 1800)], 900), { idx: 7, part: null });
  assert.throws(() => BT.tfPart(full, 7, 3600, D0 + 1000, [f(D0), f(D0 + 900)], 900), /crosses the replay moment/);
  assert.throws(() => BT.tfEnter(SER['1h'], 3600, D0 + 5400), /finer candles/, 'a forming candle is never guessed without finer candles');
});

test('timeframe switch: too many candles is refused with a count; saved sessions from before the switch still load', () => {
  const st = D0 + 86400, W = BT.tfWindow(st, st + 10 * 86400, 60, 40000); assert.equal(W.ok, true); assert.equal(W.from, st - 300 * 60); assert.equal(W.n, 14700);
  const W2 = BT.tfWindow(st, st + 30 * 86400, 60, 40000); assert.equal(W2.ok, false); assert.equal(W2.n, 43500); assert.equal(BT.tfWindow(st, st + 120 * 86400, 300, 40000).ok, true);
  const b15 = SER['15m'];
  // an old session: { idx } and no moment → the same index as before, capped at what was fetched
  assert.deepEqual(BT.tfResume({ idx: 44, tf: '15m' }, b15, 900), { idx: 44, straddle: -1, T: b15[43].time + 900 }); assert.equal(BT.tfResume({ idx: 99999 }, b15, 900).idx, b15.length);
  // a new one saved on a full bar: the moment gives the same index; saved while a candle was forming: the forming bar is named
  assert.equal(BT.tfResume({ idx: 44, mom: b15[43].time + 900 }, b15, 900).idx, 44);
  const r = BT.tfResume({ idx: 9, mom: D0 + 9 * 3600 + 1500 }, SER['1h'], 3600); assert.equal(r.straddle, 9); assert.equal(r.idx, 9);
  const V = seatOn('1h', D0 + 9 * 3600 + 1500); assert.equal(V.idx, 10); assert.equal(V.part.g, 300); assert.equal(V.part.rest.length, 7);
});

test('advance: one bar through it equals onBar + evaluate + the breach close the page has always done', () => {
  const b15 = SER['15m'], px = b15[99].close, mk = () => { const a = BT.newAccount(100000); BT.place(a, { side: 'buy', type: 'market', price: px, stop: px - 0.5, target: px + 1, units: 20000 }, b15[99].time); BT.place(a, { side: 'buy', type: 'market', price: px, stop: px - 30, units: 20000 }, b15[99].time); return a; };
  const A = mk(), B = mk(), chA = BT.newChallenge(BT.FIRMS[0]), chB = BT.newChallenge(BT.FIRMS[0]);
  for (let i = 100; i < 260; i++) { const b = b15[i], ev = BT.onBar(A, b); BT.evaluate(chA, A, b.close, b.time, b); if (chA.status === 'failed' && (A.positions.length || A.orders.length)) { for (const q of A.positions.slice()) BT.close(A, q, b.close, b.time, 'challenge breach'); A.orders = []; }
    const evB = BT.advance(B, chB, [b]); assert.equal(evB.filter((e) => !e.breach).length, ev.length); }
  assert.deepEqual(JSON.parse(JSON.stringify(B)), JSON.parse(JSON.stringify(A))); assert.deepEqual(JSON.parse(JSON.stringify(chB)), JSON.parse(JSON.stringify(chA))); assert.ok(A.closed.length >= 1);
});

// ---- polish pass after the timeframe switch (11 Nov 2026) ----------------------------------------------------------------
test('hold is shown as time: from each trade\'s own stamps, the same on any timeframe, and it reads records saved before this', () => {
  assert.deepEqual([0, 20, 59, 2700, 3600, 8100, 86400, 90000, 3 * 86400 + 4 * 3600 + 1700].map(BT.durText), ['under 1 m', 'under 1 m', '1 m', '45 m', '1 h', '2 h 15 m', '1 d', '1 d 1 h', '3 d 4 h']);
  assert.equal(BT.durText(null), '—'); assert.equal(BT.durText(NaN), '—');
  // the same price path replayed on 5m and on 1h: the count of bars differs twelvefold, the time held is the same hour
  const run = (tf) => { const a = BT.newAccount(100000), sec = SECS[tf], bars = SER[tf], i0 = bars.findIndex((b) => b.time === D0 + 3 * 3600), e = bars[i0 - 1].close; BT.place(a, { side: 'buy', type: 'market', price: e, stop: e - 500, units: 1 }, bars[i0 - 1].time);
    let i = i0; for (; bars[i].time < D0 + 7 * 3600; i++) BT.onBar(a, bars[i]); BT.close(a, a.positions[0], bars[i - 1].close, bars[i - 1].time, 'manual'); return { t: a.closed[0], s: BT.stats(a.closed, 100000), sec }; };
  const lo = run('5m'), hi = run('1h'); assert.equal(lo.t.holdBars, 48); assert.equal(hi.t.holdBars, 4); assert.equal(lo.s.holdAvg, 48); assert.equal(hi.s.holdAvg, 4);
  assert.equal(BT.holdSec(lo.t), 4 * 3600); assert.equal(BT.holdSec(hi.t), 4 * 3600); assert.equal(BT.durText(hi.s.holdAvgSec), '4 h'); assert.equal(BT.durText(lo.s.holdAvgSec), '4 h');
  // a record saved before this pass (holdBars only, stamps as ever): still read; partial closes of one trade count once, to the last exit
  const old = [{ id: 1, side: 'buy', net: 100, R: 1, openedAt: T0, closedAt: T0 + 2 * H + 900, holdBars: 9 }, { id: 2, side: 'sell', net: -50, R: -0.5, partial: true, openedAt: T0, closedAt: T0 + H, holdBars: 4 }, { id: 2, side: 'sell', net: -50, R: -0.5, openedAt: T0, closedAt: T0 + 3 * H, holdBars: 12 }];
  const s = BT.stats(old, 100000); assert.equal(s.n, 2); assert.equal(s.holdAvgSec, Math.round((2 * H + 900 + 3 * H) / 2)); assert.equal(BT.durText(s.holdAvgSec), '2 h 38 m'); assert.equal(s.holdAvg, 10.5, 'the bar count is still there for anything that read it');
  assert.equal(BT.stats([], 100000).holdAvgSec, null); assert.equal(BT.holdSec({ openedAt: T0, closedAt: T0 - 5 }), 0); assert.equal(BT.holdSec({}), 0);
});

test('the session name follows the timeframe only when the page made the name; a typed name and the stored name are never changed', () => {
  assert.equal(BT.sessionName('XAU 15m from 2026-10-27', 'xau', '5m'), 'XAU 5m from 2026-10-27'); assert.equal(BT.sessionName('NAS100 5m from 2026-11-01', 'nas100', '1d'), 'NAS100 1d from 2026-11-01');
  assert.equal(BT.sessionName('XAU 15m from 2026-10-27', 'xau', '15m'), 'XAU 15m from 2026-10-27');
  for (const typed of ['Gold NY opens, Oct', 'my 15m scalps', 'XAU 15m from 2026-10-27 (retry)', 'XAU 15m', '15m from 2026-10-27']) assert.equal(BT.sessionName(typed, 'xau', '5m'), typed);
  assert.equal(BT.sessionName('EURUSD 15m from 2026-10-27', 'xau', '5m'), 'EURUSD 15m from 2026-10-27', 'another market\'s words are a typed name');
  assert.equal(BT.sessionName('', 'xau', '5m'), ''); assert.equal(BT.sessionName(undefined, 'xau', '5m'), ''); assert.equal(BT.sessionName('XAU 15m from 2026-10-27', 'xau', undefined), 'XAU 15m from 2026-10-27');
  const s = { name: 'XAU 15m from 2026-10-27', sym: 'xau', tf: '1h' }, before = JSON.stringify(s); BT.sessionName(s.name, s.sym, s.tf); assert.equal(JSON.stringify(s), before);
});

test('a trade taken while a candle forms is stamped with the last finer candle replayed, not with the forming candle\'s start', () => {
  const T = D0 + 13 * 3600 + 35 * 60, V = seatOn('1d', T); assert.ok(V.part && V.part.g === 300); assert.equal(V.bars[V.idx - 1].time, D0, 'the day candle itself starts at midnight');
  assert.equal(BT.tfStamp(V.bars, V.idx, V.part), T - 300); assert.equal(BT.tfStamp(SER['5m'], 10, null), SER['5m'][9].time, 'no forming candle: the last bar, as it has always been');
  // the same stamp a session on the finer timeframe would give at that moment, so hour / session statistics and the firm's day are right
  const F = seatOn('5m', T); assert.equal(BT.tfStamp(F.bars, F.idx, F.part), BT.tfStamp(V.bars, V.idx, V.part));
  const a = BT.newAccount(100000), e = V.bars[V.idx - 1].close, p = BT.place(a, { side: 'buy', type: 'market', price: e, stop: e - 50, units: 1 }, BT.tfStamp(V.bars, V.idx, V.part));
  assert.equal(new Date(p.openedAt * 1000).getUTCHours(), 13); assert.ok(p.openedAt < V.part.rest[0].time, 'it was open before the rest of the candle, so the rest counts against it');
  const ch = BT.newChallenge(BT.FIRMS.find((f) => f.id === 'ftmo2')); stepOn(V, a, ch); assert.ok(a.positions[0].mae > 0 || a.positions[0].mfe > 0);
});

test('a forming candle that completes over its slot: each finer candle goes through the engine before it is on the candle; nothing after the moment is ever in it', () => {
  const T = D0 + 9 * 3600 + 300, V = seatOn('1h', T), P = V.part; assert.equal(P.rest.length, 11); assert.equal(P.g, 300);
  assert.equal(BT.tfProgress(P, 0), P); assert.equal(BT.tfProgress(P, 11), null); assert.equal(BT.tfProgress(P, 99), null); assert.equal(BT.tfProgress(null, 3), null);
  for (let k = 1; k < 11; k++) { const q = BT.tfProgress(P, k), seen = hiLo(m1Range(P.full.time, q.T));
    assert.equal(q.T, T + k * 300); assert.equal(q.rest.length, 11 - k); assert.equal(q.rest[0].time, q.T); assert.equal(q.formed.forming, true); assert.equal(q.formed.time, P.full.time);
    assert.deepEqual({ open: q.formed.open, high: q.formed.high, low: q.formed.low, close: q.formed.close }, { open: seen.open, high: seen.high, low: seen.low, close: seen.close }, 'the candle is exactly the minutes that ended by the moment');
    assert.equal(BT.tfMoment(V.bars, V.idx, 3600, q), q.T); assert.equal(BT.tfStamp(V.bars, V.idx, q), q.T - 300);
    // no look-ahead: change every price from the moment on, the candle on screen does not move
    const P2 = { ...P, rest: P.rest.map((b, i) => (i < k ? b : { ...b, open: 1, high: 9e6, low: 0.5, close: 7 })) }; assert.deepEqual(BT.tfProgress(P2, k).formed, q.formed);
    assert.equal(P.rest.length, 11, 'the candle it grew from is not changed (Undo keeps it)'); }
  // any way of cutting the rest into pieces gives the account of the whole rest at once, and of the lower timeframe
  const mk = () => { const a = BT.newAccount(100000), e = P.formed.close; BT.place(a, { side: 'sell', type: 'market', price: e, stop: e + 1.2, target: e - 2, units: 500 }, T - 300); BT.place(a, { side: 'buy', type: 'limit', price: e - 0.8, stop: e - 3, target: e + 4, units: 300 }, T - 300); return a; };
  const whole = mk(), chW = BT.newChallenge(BT.FIRMS[0]); BT.advance(whole, chW, P.rest);
  for (const cuts of [[1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [3, 5, 3], [10, 1], [2, 9], [4, 4, 2, 1]]) { const a = mk(), ch = BT.newChallenge(BT.FIRMS[0]); let q = P, bars = V.bars.slice();
    for (const k of cuts) { BT.advance(a, ch, q.rest.slice(0, k)); const n = BT.tfProgress(q, k); if (n) { BT.tfSeat(bars, n); assert.equal(bars[P.i], n.formed); } else { BT.tfUnseat(bars, q); assert.deepEqual(bars[P.i], P.full, 'the full candle comes back at the end'); } q = n; }
    assert.equal(q, null); assert.deepEqual(a, whole, cuts.join('+')); assert.deepEqual(ch, chW, cuts.join('+')); }
  // paused in the middle and saved: the moment in the file seats the same forming candle again
  const mid = BT.tfProgress(P, 4), again = seatOn('1h', mid.T); assert.deepEqual(again.part.formed, mid.formed); assert.equal(again.part.T, mid.T);
});

// A prop-firm challenge across timeframe switches. Three statements, each as strong as it can honestly be:
//  (1) a switch by itself changes nothing: switching away and back between steps gives the account AND the challenge of the
//      session that never switched, field by field, breach included;
//  (2) stepping on other timeframes feeds the engine every price once: it equals the engine run over each step's own interval;
//  (3) against the session that never left its timeframe, a session that also stepped on finer candles agrees on everything
//      that does not depend on how finely a candle is cut (balance, each trade's exit and result, each day's start, low and
//      end, the trailing floor, pass / fail and the rule that failed, the candle the breach fell in). What may differ is
//      what a finer candle knows better: bar counts, MFE / MAE timing, and the price a breach closes at (the close of the
//      finer candle it happened in, not of the whole coarse candle).
const firm = (id, o = {}) => ({ ...JSON.parse(JSON.stringify(BT.FIRMS.find((f) => f.id === id))), ...o });
const M1C = walk(8 * 1440, 23), SERC = Object.fromEntries(Object.entries(SECS).map(([k, s]) => [k, agg(M1C, s)]));   // no hole: no gaps between candles
function session(tf, start, F) { const sec = SECS[tf], T = D0 + start, V = seatOn(tf, T, SERC), a = BT.newAccount(F.size), ch = BT.newChallenge(F); BT.evaluate(ch, a, V.bars[V.idx - 1].close, BT.tfStamp(V.bars, V.idx, V.part)); return { V, a, ch }; }
const momOf = (V) => BT.tfMoment(V.bars, V.idx, V.sec, V.part);
const switchTo = (S, tf) => { S.V = seatOn(tf, momOf(S.V), SERC); };
const enter = (S, side, riskPct, stopDist, tgtR) => { const e = S.V.bars[S.V.idx - 1].close, d = side === 'buy' ? 1 : -1; BT.place(S.a, { side, type: 'market', price: e, stop: e - d * stopDist, target: tgtR ? e + d * stopDist * tgtR : null, units: BT.units(S.a.balance * riskPct, e, e - d * stopDist) }, BT.tfStamp(S.V.bars, S.V.idx, S.V.part)); };

test('challenge across switches (1): switching away and back between steps is the session that never switched, breach included', () => {
  for (const [id, o, risk] of [['ftmo2', {}, 0.02], ['ts50', {}, 0.012], ['custom', { dd: 'intraday', dailyLoss: 0.03, maxLoss: 0.04 }, 0.007]]) {
    const A = session('5m', 2 * 3600, firm(id, o)), B = session('5m', 2 * 3600, firm(id, o)), others = ['1m', '15m', '1h', '2m', '4h', '1d', '30m', '10m', '2h']; let n = 0, sw = 0;
    for (let i = 0; i < 1500 && A.ch.status === 'live'; i++) {
      if (!A.a.positions.length && i % 7 === 0) { const side = (i / 7) % 2 ? 'sell' : 'buy'; enter(A, side, risk, 3, 2); enter(B, side, risk, 3, 2); }
      const m = momOf(B.V), was = JSON.stringify([B.a, B.ch]); switchTo(B, others[i % others.length]); assert.equal(momOf(B.V), m); if (i % 3 === 0) { switchTo(B, others[(i + 4) % others.length]); sw++; } switchTo(B, '5m'); sw += 2;
      assert.equal(momOf(B.V), m); assert.equal(B.V.part, null); assert.equal(JSON.stringify([B.a, B.ch]), was, 'a switch does not touch the account or the challenge');
      stepOn(A.V, A.a, A.ch); stepOn(B.V, B.a, B.ch); n++; assert.deepEqual(B.a, A.a, `${id} step ${i}`); assert.deepEqual(B.ch, A.ch, `${id} step ${i}`); }
    assert.ok(n >= 25 && sw >= 50, `${id}: ${n} steps, ${sw} switches`); assert.equal(A.ch.status, 'failed', id + ': the run ends on a breach, so the breach is compared too'); assert.equal(B.ch.reason, A.ch.reason); assert.equal(B.a.positions.length, 0);
    assert.ok(Object.keys(A.ch.days).length >= 1); }
});

test('challenge across switches (2): steps on any timeframe, forming candles included, feed the engine each price once', () => {
  for (const [id, o] of [['ftmo2', {}], ['ts50', {}], ['custom', { dd: 'intraday', maxLoss: 0.06, dailyLoss: 0.03 }]]) {
    const S = session('5m', 2 * 3600 + 300, firm(id, o)), ref = { a: BT.newAccount(S.ch.firm.size), ch: BT.newChallenge(firm(id, o)) }; BT.evaluate(ref.ch, ref.a, S.V.bars[S.V.idx - 1].close, BT.tfStamp(S.V.bars, S.V.idx, S.V.part));
    const plan = [['5m', 5], ['15m', 9], ['1m', 7], ['1h', 14], ['5m', 3], ['4h', 5], ['2m', 11], ['1d', 2], ['30m', 9], ['10m', 6], ['2h', 4], ['5m', 40]]; let formed = 0, n = 0;
    for (const [tf, cnt] of plan) { switchTo(S, tf); for (let i = 0; i < cnt; i++) {
      if (S.ch.status === 'live' && !S.a.positions.length && n % 4 === 0) { const side = n % 8 ? 'sell' : 'buy', e = S.V.bars[S.V.idx - 1].close, d = side === 'buy' ? 1 : -1, o2 = { side, type: 'market', price: e, stop: e - d * 2.5, target: e + d * 4, units: BT.units(S.a.balance * 0.006, e, e - d * 2.5) }, t = BT.tfStamp(S.V.bars, S.V.idx, S.V.part); BT.place(S.a, o2, t); BT.place(ref.a, o2, t); }
      const m0 = momOf(S.V), g = S.V.part ? S.V.part.g : S.V.sec; if (S.V.part) formed++; stepOn(S.V, S.a, S.ch); const m1 = momOf(S.V); n++;
      BT.advance(ref.a, ref.ch, SERC[Object.keys(SECS).find((k) => SECS[k] === g)].filter((b) => b.time >= m0 && b.time < m1));   // the candles of that interval, taken apart from the session
      assert.deepEqual(S.a, ref.a, `${id} ${tf} #${i}`); assert.deepEqual(S.ch, ref.ch, `${id} ${tf} #${i}`); } }
    assert.ok(formed >= 4, id + ': forming candles were completed on the way: ' + formed); assert.ok(Object.keys(S.ch.days).length >= 3 || S.ch.status !== 'live', id + ': several firm days');
    assert.ok(S.a.closed.length >= 5); assert.ok(S.a.closed.every((t) => t.stop > 0), 'every trade had its stop'); }
});

test('challenge across switches (3): against the session that never left its timeframe, everything that does not depend on the cut of a candle is the same', () => {
  // no target (a stop and a target inside one coarse candle is settled worst-case on the coarse candle and in true order on finer
  // ones: a known, honest difference kept out of this comparison), one position at a time, the firm's day on the hour
  const kind = (r) => (/daily loss/.test(r || '') ? 'daily' : /maximum loss/.test(r || '') ? 'max' : /trailing/.test(r || '') ? 'trail' : /time limit/.test(r || '') ? 'time' : r || null);
  const dayView = (ch) => Object.fromEntries(Object.entries(ch.days).map(([k, d]) => [k, { start: d.start, startEq: d.startEq, low: d.low, endBalance: d.endBalance, endEq: d.endEq, trades: d.trades, net: d.net }]));
  let breaches = 0, clean = 0, cases = 0;
  for (const [id, o, risk, stopDist] of [['ftmo2', {}, 0.004, 4], ['ts50', {}, 0.004, 4], ['ftmo2', {}, 0.045, 6], ['ts50', {}, 0.03, 6], ['custom', { dailyLoss: 0.01, maxLoss: 0.05 }, 0.02, 9]]) for (const off of [2, 5, 9]) { cases++;
    const A = session('1h', off * 3600, firm(id, o)), B = session('1h', off * 3600, firm(id, o)), fine = ['5m', '15m', '1m', '30m']; let failA = null, failB = null;
    for (let h = 0; h < 110; h++) { assert.equal(momOf(A.V), momOf(B.V)); assert.equal(B.V.part, null);
      if (A.ch.status === 'live' && B.ch.status === 'live' && !A.a.positions.length && !B.a.positions.length && h % 5 === 0) { const side = (h / 5) % 2 ? 'buy' : 'sell'; enter(A, side, risk, stopDist, 0); enter(B, side, risk, stopDist, 0); assert.deepEqual(B.a.positions[0].entry, A.a.positions[0].entry); }
      stepOn(A.V, A.a, A.ch);                                   // A: one 1h candle
      const tf = fine[h % fine.length], end = momOf(B.V) + 3600; if (h % 3 !== 2) { switchTo(B, tf); while (momOf(B.V) < end) stepOn(B.V, B.a, B.ch); switchTo(B, '1h'); } else stepOn(B.V, B.a, B.ch);   // B: the same hour on finer candles, two hours out of three
      if (A.ch.status === 'failed' && !failA) failA = h; if (B.ch.status === 'failed' && !failB) failB = h;
      if (failA != null || failB != null) break;
      assert.equal(B.a.balance, A.a.balance, `${id} hour ${h}`); assert.deepEqual(B.a.closed.map((t) => [t.id, t.exit, t.net, t.R, t.reason]), A.a.closed.map((t) => [t.id, t.exit, t.net, t.R, t.reason]), `${id} hour ${h}`);
      assert.deepEqual(B.a.positions.map((p) => [p.id, p.entry, p.stop, p.units, +p.mfe.toFixed(9), +p.mae.toFixed(9)]), A.a.positions.map((p) => [p.id, p.entry, p.stop, p.units, +p.mfe.toFixed(9), +p.mae.toFixed(9)]));
      assert.deepEqual(dayView(B.ch), dayView(A.ch), `${id} hour ${h}: each firm day's start, low and end`); if (B.ch.firm.dd !== 'intraday') assert.equal(B.ch.eodHigh, A.ch.eodHigh, 'the trailing floor');
      assert.equal(B.ch.status, A.ch.status); assert.deepEqual([B.ch.progress.floor, B.ch.progress.balance, B.ch.progress.tradingDays], [A.ch.progress.floor, A.ch.progress.balance, A.ch.progress.tradingDays]); }
    // a breach: both fail, on the same rule, in the same hour; every position is closed in both and no order is left
    assert.equal(failA, failB, `${id} +${off}h: the breach falls in the same 1h candle`);
    if (failA != null) { breaches++; assert.equal(kind(B.ch.reason), kind(A.ch.reason)); assert.equal(A.a.positions.length + A.a.orders.length + B.a.positions.length + B.a.orders.length, 0); assert.ok(B.ch.failedAt >= A.ch.failedAt && B.ch.failedAt < A.ch.failedAt + 3600); } else clean++; }
  assert.ok(breaches >= 3 && clean >= 3, `both kinds of run are in the comparison: ${breaches} breached, ${clean} of ${cases} ran clean`);
});

test('the page: orders and manual closes carry the moment\'s stamp and a stop; hold is time; the name follows the timeframe; phone toolbar rules', async () => {
  const { readFileSync } = await import('node:fs'); const html = readFileSync(new URL('../backtest.html', import.meta.url), 'utf8');
  const places = html.match(/BT\.place\(S\.acct, \{[^}]*\}, [^)]*\)/g) || []; assert.equal(places.length, 2, 'the two places the page opens a trade');
  for (const p of places) { assert.match(p, /\bstop\b/, 'every order the page places names its stop'); assert.match(p, /\}, nowT\(\)$/, 'and is stamped with the moment\'s stamp'); }
  assert.match(html, /const nowT = \(\) => BT\.tfStamp\(S\.bars, S\.idx, S\.part\)/); assert.match(html, /BT\.close\(a, p, px\(\), nowT\(\), 'manual'\)/); assert.match(html, /BT\.closePartial\(a, p, px\(\), nowT\(\), 0\.5\)/);
  assert.doesNotMatch(html, /Avg hold \(bars\)/); assert.match(html, /\['Avg hold', BT\.durText\(s\.holdAvgSec\)\]/);
  assert.match(html, /const sName = \(\) => BT\.sessionLabel\(S\.name, S\.sym, S\.tf\)/); assert.match(html, /setH\('sess-sum', `<b>\$\{esc\(sName\(\)\)\}<\/b>/); assert.match(html, /name: S\.name, sym: S\.sym, tf: S\.tf/, 'the stored name is the one the session was given');
  // a timeframe switch never reads or writes the account: setTf's body has no S.acct in it
  const body = html.slice(html.indexOf('async function setTf(tf)'), html.indexOf('function tfStep(d)')); assert.ok(body.length > 500); assert.doesNotMatch(body, /S\.acct|S\.ch\b|BT\.(place|close|advance|onBar|evaluate)/);
  // a forming candle grows only through step(): the engine first (BT.advance), then the candle (BT.tfProgress); no interpolated price is drawn for it
  const fr = html.slice(html.indexOf('function frame(ts)'), html.indexOf('function stop()')); assert.match(fr, /if \(LAY\.anim && S\.part\) \{[^]*?step\(false, k, !first\)/); assert.match(fr, /else if \(LAY\.anim\) \{[^]*?drawForming\(b, p\)/, 'the drawn-ahead animation is only for a candle that is not forming by a switch');
  const stp = html.slice(html.indexOf('function step(quiet, k, keep)'), html.indexOf('const chGo')); assert.ok(stp.indexOf('BT.advance(S.acct, S.ch, seq)') > 0 && stp.indexOf('BT.advance(S.acct, S.ch, seq)') < stp.indexOf('BT.tfProgress(P0, seq.length)'), 'engine first, candle second');
  // phones: 44 px controls in one row, Speed and Jump inside More
  const ph = html.slice(html.indexOf('@media (pointer: coarse) { @container cc (max-width: 860px) {')); assert.ok(ph.length > 100);
  assert.match(ph, /\.tb \.ib, \.tb \.dd > summary\.ib, \.tb \.tb-rp \.ib \{ width: 44px; height: 44px; min-height: 44px; \}/); assert.match(ph, /\.tb #skipday \{ display: inline-grid; \}/); assert.match(html, /id="jump2"/); assert.match(html, /class="tbg tb-spd2"/);
  assert.match(html, /const placeDd = \(d\) =>/, 'toolbar dropdowns are placed where there is room');
});
test('a switch at the Friday close keeps the moment: no finer candle after it before the weekend (16 Nov 2026 audit)', () => {
  // gold 15m candles: Fri 16 Oct 2026 12:00-20:45 UTC (the last one ends at the 21:00 weekly close), then Sun 18 Oct 22:00 on
  const FRI = Date.UTC(2026, 9, 16, 12) / 1000, CLOSE = Date.UTC(2026, 9, 16, 21) / 1000, SUN = Date.UTC(2026, 9, 18, 22) / 1000, SAT0 = Date.UTC(2026, 9, 17) / 1000;
  const m15 = []; let px = 4200;
  for (let t = FRI; t < CLOSE; t += 900) { const o = px; px += ((t / 900) % 3) - 1; m15.push(bar(t, o, Math.max(o, px) + 0.5, Math.min(o, px) - 0.5, px)); }
  for (let t = SUN; t < SUN + 8 * H; t += 900) { const o = px; px -= 3; m15.push(bar(t, o, o + 0.5, px - 0.5, px)); }   // Sunday reopens lower: through the stop
  const agg = (sec) => { const out = []; for (const b of m15) { const s = Math.floor(b.time / sec) * sec, l = out[out.length - 1]; if (l && l.time === s) { l.high = Math.max(l.high, b.high); l.low = Math.min(l.low, b.low); l.close = b.close; } else out.push({ ...b, time: s }); } return out; };
  const SER = { 900: m15, 3600: agg(3600), 14400: agg(14400), 86400: agg(86400) };
  const seat = (sec, T) => { const bars = SER[sec].map((b) => ({ ...b })), p = BT.tfPlan(bars, sec, T); let s = { idx: p.closed, part: null };
    if (p.straddle >= 0) { const full = bars[p.straddle], g = BT.tfFineSec(sec, full.time, T); s = BT.tfPart(full, p.straddle, sec, T, SER[g].filter((b) => b.time >= full.time && b.time < full.time + sec), g); }
    const at = BT.tfHold(bars, s.idx, sec, s.part, T); return { bars, ...s, at, mom: BT.tfMoment(bars, s.idx, sec, s.part, at) }; };
  // the 15m session sits at the close, with a buy open whose stop is below Friday's prices
  const idx15 = m15.findIndex((b) => b.time >= CLOSE); assert.equal(BT.tfMoment(m15, idx15, 900, null), CLOSE);
  const a = BT.newAccount(100000); BT.place(a, { side: 'buy', type: 'market', price: m15[idx15 - 1].close, stop: m15[idx15 - 1].close - 4, units: 10 }, m15[idx15 - 1].time); const before = JSON.stringify(a);
  // up to 4h: the 20:00 candle holds only the 20:00 hour, which ended by 21:00: nothing forms, and the moment stays at 21:00
  const h4 = seat(14400, CLOSE); assert.equal(h4.part, null); assert.equal(h4.at, CLOSE); assert.equal(h4.mom, CLOSE);
  assert.equal(BT.tfMoment(h4.bars, h4.idx, 14400, null), SAT0, 'without the hold the bars alone put the moment at Saturday 00:00 (the failure)');
  assert.equal(h4.bars[h4.idx - 1].time + 14400, SAT0); assert.ok(h4.bars[h4.idx].time > CLOSE, 'the next 4h candle is Sunday\'s: nothing was skipped');
  // the day candle the same; back down to 15m and 1h: the moment is the bars' own again, no hold needed
  const d1 = seat(86400, CLOSE); assert.equal(d1.part, null); assert.equal(d1.mom, CLOSE);
  for (const sec of [900, 3600]) { const s = seat(sec, h4.mom); assert.equal(s.at, null); assert.equal(s.mom, CLOSE); }
  assert.equal(JSON.stringify(a), before, 'the switches never touch the account');
  // the next step on 4h runs Sunday's candle: the stop is taken there, once, and the hold is gone
  const ev = BT.advance(a, null, BT.tfNext(h4.bars, h4.idx, null)); assert.equal(BT.tfMoment(h4.bars, h4.idx + 1, 14400, null, null), h4.bars[h4.idx].time + 14400);
  assert.equal(ev.filter((e) => e.kind === 'close').length, 1); assert.equal(a.positions.length, 0); assert.match(a.closed[0].reason, /stop/);
  // from Saturday 00:00 (a day candle stepped to its end) down to 15m: the bars say 21:00, the moment stays at 00:00
  const dn = seat(900, SAT0); assert.equal(dn.idx, idx15); assert.equal(dn.at, SAT0); assert.equal(dn.mom, SAT0);
  assert.throws(() => BT.tfHold(m15, idx15 - 4, 900, null, SAT0), /candle lies between/, 'a moment is never held past a price');
  // a saved session at the close resumes on 4h at the same moment
  const rs = BT.tfResume({ mom: CLOSE }, SER[14400], 14400); assert.equal(rs.T, CLOSE); assert.ok(rs.straddle >= 0);
});

test('seconds charts (18 Nov 2026): a 1m candle cut at 14:00:30 forms from 15 s candles that ended by then, and its rest runs once', () => {
  const t0 = Date.UTC(2026, 10, 18, 14) / 1000, s15 = [];
  for (let i = 0; i < 4; i++) { const o = 100 + i; s15.push({ time: t0 + 15 * i, open: o, high: o + 0.5 + (i === 3 ? 3 : 0), low: o - 0.5, close: o + 0.25 }); }
  const full = { time: t0, open: 100, high: Math.max(...s15.map((b) => b.high)), low: Math.min(...s15.map((b) => b.low)), close: s15[3].close };
  const T = t0 + 30, g = BT.tfFineSec(60, t0, T); assert.equal(g, 30, 'cut on 30 s candles where they tile both halves');
  assert.equal(BT.tfFineSec(60, t0, t0 + 15), 15, 'and on 15 s candles at a quarter past');
  const fine = [0, 2].map((i) => ({ time: t0 + 15 * i, open: s15[i].open, high: Math.max(s15[i].high, s15[i + 1].high), low: Math.min(s15[i].low, s15[i + 1].low), close: s15[i + 1].close }));
  const seat = BT.tfPart(full, 0, 60, T, fine, 30), P = seat.part; assert.equal(P.T, T);
  assert.ok(P.formed.high < full.high, 'the forming candle never shows the high made after the moment');
  assert.equal(P.rest.length, 1); assert.equal(P.rest[0].time, t0 + 30);
  const a = BT.newAccount(10000); BT.place(a, { side: 'sell', type: 'market', price: P.formed.close, stop: P.formed.close + 2, units: 1, t: T }, P.formed.close, T);
  BT.advance(a, null, P.rest); assert.equal(a.positions.length, 0, 'the stop inside the rest is taken'); assert.equal(a.closed.length, 1, 'once');
});

test('dates on screen in words (6 Dec 2026): "6 Nov 2026, 18:00", the session name "from 6 Nov 2026", no raw ISO stamp in the page', async () => {
  const t = Date.UTC(2026, 10, 6, 18, 5) / 1000;
  assert.equal(BT.plainDay(t), '6 Nov 2026'); assert.equal(BT.plainWhen(t), '6 Nov 2026, 18:05'); assert.equal(BT.plainWhen(Date.UTC(2027, 0, 1) / 1000), '1 Jan 2027, 00:00');
  assert.equal(BT.plainDay(0), '—'); assert.equal(BT.plainWhen(undefined), '—'); assert.equal(BT.plainDay(NaN), '—');
  assert.equal(BT.sessionLabel('XAU 15m from 2026-11-06', 'xau', '15m'), 'XAU 15m from 6 Nov 2026');
  assert.equal(BT.sessionLabel('XAU 15m from 2026-11-06', 'xau', '1h'), 'XAU 1h from 6 Nov 2026', 'it still follows the timeframe');
  assert.equal(BT.sessionLabel('Battle · XAU 15m from 2026-11-06', 'xau', '15m'), 'Battle · XAU 15m from 6 Nov 2026');
  for (const typed of ['Gold NY opens, Oct', 'my run from 2026-13-40', '']) assert.equal(BT.sessionLabel(typed, 'xau', '5m'), typed, 'a typed name or an impossible date is left as it is');
  assert.equal(BT.sessionName('XAU 15m from 2026-11-06', 'xau', '1h'), 'XAU 1h from 2026-11-06', 'the name the page stores and compares keeps its ISO day');
  const { readFileSync } = await import('node:fs'); const html = readFileSync(new URL('../backtest.html', import.meta.url), 'utf8');
  assert.match(html, /const when = \(t\) => t \? BT\.plainWhen\(t\) : '—', day = \(t\) => t \? BT\.plainDay\(t\) : '—'/);
  assert.doesNotMatch(html, /toISOString\(\)\.slice\(0, 16\)\.replace\('T', ' '\)/, 'no raw "2026-11-06 18:00" stamp on screen');
  assert.doesNotMatch(html, /when\([^)]*\)\.slice\(0, 10\)/, 'a day is written with day(), not a slice of a stamp');
  assert.match(html, /candles loaded · \$\{esc\(sName\(\)\)\}/); assert.match(html, /Resumed \$\{BT\.sessionLabel\(s\.name, s\.sym, s\.tf\)\}/);
  assert.match(html, /<td>\$\{kDay\(k\)\}<\/td>/, 'the challenge log\'s days in words');
});

test('the toolbar clock fits (6 Dec 2026): a short time, then "forming", then the bar count, a part left out rather than cut to "…"', async () => {
  assert.equal(BT.plainClock(Date.UTC(2026, 10, 6, 7, 30) / 1000), '6 Nov 07:30'); assert.equal(BT.plainClock(0), '—');
  const { readFileSync } = await import('node:fs'); const html = readFileSync(new URL('../backtest.html', import.meta.url), 'utf8');
  const nt = html.slice(html.indexOf('const nowTxt = () =>'), html.indexOf('function render(light)')); assert.ok(nt.length > 200);
  assert.match(nt, /<span class="nw-t">\$\{BT\.plainClock\(T\)\} UTC<\/span>/); assert.match(nt, /<span class="nw-f"> · forming<\/span>/); assert.match(nt, /<span class="nw-b"> · \$\{bar\}<\/span>/);
  assert.ok(nt.indexOf('nw-t') < nt.indexOf('nw-f') && nt.indexOf('nw-f') < nt.indexOf('nw-b'), 'time, forming, bar: in that order (the CSS sibling rule needs it)');
  assert.match(nt, /e\.title = `\$\{when\(T\)\} UTC · \$\{bar\}/, 'the full line with the year is the tooltip'); assert.match(nt, /bar \$\{S\.idx\} \/ \$\{S\.bars\.length\}/, 'the audit reads "bar N"');
  assert.match(nt, /if \(e\.dataset\.k === k\) return;/, 'no rewrite when nothing changed');
  assert.match(html, /\.tb \.now \{ container: now \/ inline-size; \}/);
  // 6 Dec 2026, same pass: the sunk-well fields show focus; the first-run card never hides a control Tab lands on
  assert.match(html, /#app :is\(\.setup select, \.setup input, \.riskl input, \.pf-head select, \.tk input\):focus-visible \{ outline: 2px solid var\(--au-accent, var\(--accent\)\) !important;/);
  assert.ok(html.indexOf(':is(.setup select, .setup input, .riskl input, .pf-head select, .tk input):focus-visible') > html.indexOf(':is(.setup select, .setup input, .riskl input, .pf-head select, .tk input) { border'), 'the ring comes after the well');
  assert.match(html, /function room\(\) \{ document\.body\.classList\.toggle\('ct-guide-open',gd\.open\); const h = gd\.open \? Math\.ceil\(gd\.getBoundingClientRect\(\)\.height\) \+ 24 : 0; document\.documentElement\.style\.scrollPaddingBottom/);
  assert.match(html, /document\.addEventListener\('focusin', \(e\) => \{ if \(!gd\.open \|\| gd\.contains\(e\.target\)/); assert.match(html, /gd\.addEventListener\('close', \(\) => \{ hi\(null\); room\(\);/);
  assert.match(html, /\$\('gd-body'\)\.innerHTML = b\(\); room\(\);/, 'each step measures the card again');
  for (const r of [/@container now \(max-width: 300px\) \{ \.nw-f \+ \.nw-b \{ display: none; \} \}/, /@container now \(max-width: 240px\) \{ \.nw-b \{ display: none; \} \}/, /@container now \(max-width: 170px\) \{ \.nw-f \{ display: none; \} \}/]) assert.match(html, r);
});

test('a new member\'s first session (6 Dec 2026): the phone says what one tap on Buy does; the report says what to do next', async () => {
  const { readFileSync } = await import('node:fs'); const html = readFileSync(new URL('../backtest.html', import.meta.url), 'utf8');
  // the first order: the one-click line stands under the quick bar on a phone until the session's first trade, and never takes a tap
  assert.match(html, /<p class="qhint" id="qt-def" hidden><\/p>/);
  assert.match(html, /@media \(max-width: 700px\) \{ \.qhint:not\(\[hidden\]\) \{ display: block;[^}]*pointer-events: none; \} \}/);
  assert.match(html, /w = `\$\{fe && fe\.dataset\.n === '2' \? 'Press Play, then one tap trades' : 'One tap trades now'\}: stop \$\{SLN\[OD\.sl\] \|\| '1 ATR'\} · \$\{OD\.tp \? 'target ' \+ OD\.tp \+ 'R' : 'no target'\} · \$\{\$\('o-risk'\)\.value \|\| 1\}% risk`/);
  assert.match(html, /off = !\(S\.bars && S\.bars\.length\) \|\| S\.acct\.positions\.length > 0 \|\| S\.acct\.closed\.length > 0;/, 'gone once a trade is open or closed');
  // the report: words, not "∞" and "—", and a What next list built from the session's own facts
  const a = html.indexOf('  function nextSteps('), b = html.indexOf('  function reportHTML(');
  assert.ok(a > 0 && b > a);
  const next = new Function(html.slice(a, b) + '; return nextSteps;')();
  assert.match(next(0, [], 0)[0], /No trade closed yet: close this, press Play/);
  const one = next(1, [{ id: 1 }], 1);
  assert.equal(one.length, 3); assert.match(one[0], /^1 trade says little about a plan: take 20 or more/); assert.match(one[1], /^Review trade #1 in the journal/); assert.match(one[2], /tick your checklist/);
  assert.match(next(3, [{ id: 2 }, { id: 3 }], 0)[1], /^Review 2 trades in the journal/);
  assert.equal(next(25, [], 0).length, 1); assert.match(next(25, [], 0)[0], /^Enough trades to read: open Statistics/);
  assert.match(html, /pf = s\.profitFactor === Infinity \? 'No loss yet' : s\.profitFactor/);
  assert.match(html, /noWorst: T\.length \? 'No losing trade' : 'No trade closed yet'/);
  assert.match(html, /<div class="rp-coach rp-next"><h4>What next<\/h4>/);
  assert.match(html, /Checklist not fully ticked on \$\{broke\}/); assert.doesNotMatch(html, /Rules missed on/);
  const rv = readFileSync(new URL('../assets/bt-review.js', import.meta.url), 'utf8');
  assert.match(rv, /line\('Worst trade', d\.worst \|\| d\.noWorst \|\| '—', d\.worst \? C\.sell : C\.faint\)/, 'the downloaded image says it too, in a quiet ink');
});

test('the checklist and the leak card (6 Dec 2026): no checklist warning before the member used it; no leak named from 1 or 2 trades; a phone reads the habits as blocks', async () => {
  const { readFileSync } = await import('node:fs'); const html = readFileSync(new URL('../backtest.html', import.meta.url), 'utf8');
  // ckUsed: a trade with a rule ticked, in this session or a saved one; once true it stays true
  const a = html.indexOf('  let CKU = false, CKS = false;'), b = html.indexOf('  const ruleState = () => {');
  assert.ok(a > 0 && b > a);
  const make = (acct, saved) => new Function('S', 'all', html.slice(a, b) + '; return ckUsed;')({ acct }, saved);
  const none = { closed: [{ rules: { ok: 0, of: 5 } }], positions: [] }, used = { closed: [{ rules: { ok: 2, of: 5 } }], positions: [] };
  assert.equal(make(none, () => ({}))(), false, 'never ticked: no warning');
  assert.equal(make(used, () => ({}))(), true, 'ticked in this session');
  assert.equal(make(none, () => ({ old: { acct: used } }))(), true, 'ticked in an earlier session');
  assert.equal(make(none, () => { throw new Error('not yet'); })(), false, 'saved sessions not readable yet: no warning, no error');
  // the warning, the journal badge and the Statistics rows wait for it
  assert.match(html, /const used = ckUsed\(\), broke = used \? T\.filter\(\(t\) => t\.rules && t\.rules\.ok < t\.rules\.of\)\.length : 0;/);
  assert.match(html, /\$\{t\.rules && \(t\.rules\.ok > 0 \|\| ckUsed\(\)\) \? `<span class="rk /);
  assert.match(html, /return T\.some\(\(t\) => t\.rules\) && ckUsed\(\) \? \[\['All rules followed'/);
  const n0 = html.indexOf('  function nextSteps('), n1 = html.indexOf('  function reportHTML(');
  const next = new Function(html.slice(n0, n1) + '; return nextSteps;')();
  assert.match(next(2, [], 0, false).at(-1), /^Optional: "Set up an order…" holds a checklist/, 'one gentle line for a member who never used it');
  assert.ok(!next(2, [], 0, true).some((x) => /checklist/.test(x)), 'nothing when every rule was ticked');
  // the leak card: under 3 trades in a habit it is "too early"; a phone stacks the table; the break-even tip says what to tap
  const eng = readFileSync(new URL('../assets/backtest-engine.js', import.meta.url), 'utf8');
  assert.match(eng, /headline = `\$\{top\.n < 3 \? 'Too early to name a leak; so far the costliest habit is' : 'Your biggest leak:'\}/);
  assert.match(html, /@media \(max-width: 640px\) \{ html:root body \.lk-t table, html:root body \.lk-t tbody, html:root body \.lk-t tr \{ display: block; \}/);
  assert.match(html, /td\.n::before \{ content: attr\(data-l\) ' ';/); assert.match(html, /data-l="Given up"/);
  assert.match(html, /Next time: tap Break-even on the open trade once it is at \+1R/);
});

test('the session summaries with 0 to 2 trades (6 Dec 2026): one format a number, words where there is none, a 44 px Help button', async () => {
  const { readFileSync } = await import('node:fs'); const html = readFileSync(new URL('../backtest.html', import.meta.url), 'utf8');
  const a = html.indexOf('  function pct2(v)'); assert.ok(a > 0);
  const pct2 = new Function(html.slice(a, html.indexOf('\n', a)) + '; return pct2;')();
  assert.equal(pct2(2), '2.00%'); assert.equal(pct2(0.98), '0.98%'); assert.equal(pct2(-1.02), '−1.02%'); assert.equal(pct2(null), '0.00%');
  // the report's eight numbers
  assert.match(html, /\['Win rate', s\.winRate == null \? 'No trades yet' :/);
  assert.match(html, /\['Net R', sR\(\+s\.netR \|\| 0\), cls\(s\.netR\)\]/);
  assert.match(html, /\['Profit factor', pf \?\? \(s\.n \? 'No win or loss' : 'No trades yet'\)/);
  assert.match(html, /\['Expectancy', s\.expectancy == null \? 'No trades yet' : money\(s\.expectancy\)/);
  assert.match(html, /\['Return', pct2\(s\.returnPct\), cls\(s\.returnPct\)\]\]/);
  // the debrief and the Statistics panel
  assert.match(html, /esc\(f\.best \? tr\(f\.best\) : 'No winning trade yet'\)/); assert.match(html, /esc\(f\.worst \? tr\(f\.worst\) : 'No losing trade yet'\)/);
  assert.match(html, /\['Net R', BTR\.sR\(\+s\.netR \|\| 0\), cls\(s\.netR\)\], \['Avg R', s\.avgR == null \? 'No trades yet' : BTR\.sR\(\+s\.avgR\)/);
  assert.match(html, /\['Avg loss', s\.avgLoss == null \? 'No loss yet' : money\(s\.avgLoss\)\]/);
  assert.match(html, /\['Max drawdown', money\(s\.maxDD\) \+ \(s\.maxDDPct != null \? ` \(\$\{pct2\(s\.maxDDPct\)\}\)` : ''\)\]/);
  assert.match(html, /@media \(pointer: coarse\) \{ html:root body #hk-btn \{ min-width: 44px; \} \}/);
});

test('first replay: three numbered steps until the first trade, no overlay; the replay page has no :has() rule on a big subtree', async () => {
  const fs = await import('node:fs');
  const page = fs.readFileSync(new URL('../backtest.html', import.meta.url), 'utf8');
  assert.match(page, /<ol class="fr" id="fr" hidden aria-label="Your first replay in three steps"><li data-fr="1"><b>Pick a market<\/b>.*<li data-fr="2"><b>Press Play<\/b>.*<li data-fr="3"><b>Tap Buy or Sell<\/b>/);
  const a = page.indexOf('  let FRD = false'), b = page.indexOf("  ['play', 'step'].forEach");
  assert.ok(a > 0 && b > a);
  const mk = () => { const lis = [1, 2, 3].map((i) => { const c = new Set(), at = {}; return { dataset: { fr: String(i) }, c, at, classList: { toggle: (k, on) => (on ? c.add(k) : c.delete(k)) }, setAttribute: (k, v) => { at[k] = v; }, removeAttribute: (k) => { delete at[k]; } }; });
    return { hidden: true, dataset: {}, lis, querySelectorAll: () => lis }; };
  let hints = 0; const run = (S, saved) => { const el = mk(), sess = new Set(); const $ = (id) => (id === 'fr' ? el : { classList: { toggle: (k, on) => (on ? sess.add(k) : sess.delete(k)) } });
    const api = new Function('$', 'S', 'all', 'odHint', page.slice(a, b) + '; return { frSync, play: (id) => { FRP = id; } };')($, S, () => saved || {}, () => { hints++; }); return { el, sess, api }; };
  const now = (el) => el.lis.filter((l) => l.c.has('now')).map((l) => +l.dataset.fr);
  const S = { id: 's1', bars: [], acct: { closed: [], positions: [] }, timer: 0 };
  const r = run(S); r.api.frSync(); assert.equal(r.el.hidden, false); assert.deepEqual(now(r.el), [1]); assert.equal(r.el.lis[0].at['aria-current'], 'step'); assert.ok(r.sess.has('fr-on'));
  S.bars = [1]; r.api.frSync(); assert.deepEqual(now(r.el), [2]); assert.ok(r.el.lis[0].c.has('done')); assert.equal(r.el.dataset.n, '2'); assert.ok(hints > 0, 'the phone hint is redrawn with the step');
  r.api.play('s1'); r.api.frSync(); assert.deepEqual(now(r.el), [3]);
  S.acct.positions = [{}]; r.api.frSync(); assert.equal(r.el.hidden, true, 'gone at the first trade'); assert.ok(!r.sess.has('fr-on'));
  S.acct.positions = []; r.api.frSync(); assert.equal(r.el.hidden, true, 'and stays gone');
  const old = run({ id: 's2', bars: [], acct: { closed: [], positions: [] } }, { x: { acct: { closed: [{}] } } }); old.api.frSync(); assert.equal(old.el.hidden, true, 'a member with a traded saved session never sees it');
  // the simple phone view keeps its one-line session: there steps 2 and 3 are the hint over the chart
  assert.match(page, /html\[data-phone="simple"\] #sess\.folded #fr \{ display: none; \}/); assert.match(page, /fe && fe\.dataset\.n === '2' \? 'Press Play, then one tap trades' : 'One tap trades now'/);
  // the guide stays as it was (the audit tests it); the steps are no dialog
  assert.match(page, /<dialog id="guide"/);
  const ol = page.slice(page.indexOf('<ol class="fr"'), page.indexOf('</ol>', page.indexOf('<ol class="fr"')));
  assert.doesNotMatch(ol, /dialog|position: fixed/);
  // speed: a :has() rule whose subject holds the chart re-ran the page's style at every frame of the replay; only a child test is left
  const css = page.slice(0, page.indexOf('<body'));
  assert.deepEqual([...css.matchAll(/([^{}]*?)\s*:has\(/g)].map((m) => m[1].trim()), ['#chart']);
  assert.match(page, /\$\('app'\)\.classList\.toggle\('ct-data', has\)/); assert.match(page, /cc\.classList\.toggle\('qp-on', qo\)/);
  assert.match(page, /new MutationObserver\(tbOpen\)\.observe\(tb, \{ attributes: true, attributeFilter: \['class', 'open'\], subtree: true \}\)/);
  // the price line changes its text node in place (no node inserted at each frame); an empty or mixed element still gets textContent
  const st = page.slice(page.indexOf('  const setT = (id, v) =>'), page.indexOf('\n', page.indexOf('  const setT = (id, v) =>')));
  const setT = new Function('$', st + '; return setT;')(() => null);
  const node = { nodeType: 3, data: 'last 1.00', nextSibling: null }, el = { firstChild: node, get textContent() { return node.data; }, set textContent(v) { throw new Error('replaced the node'); } };
  setT(el, 'last 2.00'); assert.equal(node.data, 'last 2.00');
  let tc = null; const el2 = { firstChild: null, textContent: '', }; Object.defineProperty(el2, 'textContent', { get: () => tc || '', set: (v) => { tc = v; } }); setT(el2, 'x'); assert.equal(tc, 'x');
  assert.doesNotMatch(page, /\$\('px-now'\)\.textContent =/);
});

test('first paint: the page\'s seven scripts sit after the markup, in their old order, before the page\'s own script', async () => {
  const fs = await import('node:fs');
  const page = fs.readFileSync(new URL('../backtest.html', import.meta.url), 'utf8');
  const head = page.slice(0, page.indexOf('<body'));
  assert.doesNotMatch(head, /<script src="\/assets\/(lightweight-charts|ms-dialog|bt-fx|backtest-engine|bt-review|mosha-i18n)/, 'no blocking page script in the head');
  const order = ['lightweight-charts-4.1.3.js', 'LightweightCharts || document.write', 'ms-dialog.js', 'bt-fx.js', 'backtest-engine.js', 'bt-review.js', 'mosha-i18n.js'].map((k) => page.indexOf(k, page.indexOf('<body')));
  assert.ok(order.every((x, i) => x > 0 && (i === 0 || x > order[i - 1])), 'the same order as before');
  const main = page.indexOf('<script>\n(async function () {');
  assert.ok(main > order[6], 'they run before the page\'s own script');
  assert.ok(order[0] > page.indexOf('</main>'), 'after the markup, so the page paints first');
});
