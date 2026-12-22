// Astraea's on-device "ask" (assets/astraea-ask.js): what a sentence turns into, that nothing in it is dropped in silence, and that a
// result is judged on the held-back candles and on how many versions were tried. Offline, with made-up candles.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), A = req('../assets/astraea-ask.js'), ST = req('../assets/cp-strategy.js');

function bars(n = 4000, seed = 7, drift = 0) { let s = seed, p = 100; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, B = []; for (let i = 0; i < n; i++) { const o = p; p += (r() - 0.5) + drift; B.push({ time: 1.7e9 + i * 3600, open: o, high: Math.max(o, p) + r() * 0.3, low: Math.min(o, p) - r() * 0.3, close: p }); } return B; }
function ran(spec, B = bars()) { const r = ST.run(B, ST.cleanSpec(spec || {})); r.bars = B; r.frame = '1h'; return r; }
const fake = (n, mean, t, o) => ({ stats: { n, mean, t, winRate: 0.5, total: n * mean, maxDD: 3, sd: 1 }, outSample: o });

test('a plain request becomes settings', () => {
  assert.deepEqual(A.parse('Test RSI on Nasdaq 15m, target 3R, buys only').set, { targetR: 3, side: 'long', market: 'nas100', frame: '15m', rule: 'rsi' });
  assert.deepEqual(A.parse('backtest 20/50 ema cross on eurusd 4h stop 2 atr target 1:3 risk 0.5%').set, { stopK: 2, targetR: 3, riskPct: 0.5, p: { fast: 20, slow: 50 }, market: 'eurusd', frame: '4h', rule: 'cross' });
  assert.deepEqual(A.parse('20 candle breakout on gold daily since 2020').set, { candles: 'since2020', p: { n: 20 }, market: 'xau', frame: '1d', rule: 'donch' });
  assert.equal(A.parse('test engulfing fail on us30 5m 1:2').set.rule, 'engulffail');
  assert.equal(A.parse('what if the stop was 3 atr').set.stopK, 3);
  assert.equal(A.parse('Test it with the 4h trend').set.trend, '14400');
  assert.equal(A.parse('set stop to 2 ATR').kind, 'set');
});

test('nothing asked for is dropped in silence', () => {
  const x = A.parse('test rsi on gold when vix is high'); assert.equal(x.kind, 'blocked'); assert.match(A.blocked(x).text, /vix.*Nothing was run/s);
  assert.equal(A.parse('test gann fan on gold').kind, 'blocked');
  assert.match(A.blocked(A.parse('target 50 pips')).text, /not in pips/);
  assert.match(A.blocked(A.parse('test rsi on a 30 minute chart')).text, /no 30 minute timeframe/);
  assert.match(A.blocked(A.parse('test macd on gold with risk 50%')).text, /Risk .*between/);
  assert.match(A.blocked(A.parse('compare all rules on all markets')).text, /442 tests/);
});

test('questions, comparisons and what belongs to other parts', () => {
  for (const [q, t] of [['is it luck?', 'edge'], ['why did it lose?', 'why'], ['best hours', 'time'], ['longs vs shorts', 'sides'], ['worst trade', 'extremes'], ['how bad can it get?', 'streak'], ['how many trades do i need', 'sample'], ['explain these results', 'explain']]) assert.deepEqual(A.parse(q), { kind: 'ask', topic: t }, q);
  assert.equal(A.parse('Which timeframe is best').frames.length, 5); assert.equal(A.parse('which market is best for the sweep').markets.length, 17);
  assert.deepEqual(A.parse('compare breakout and sweep on gold 1h').rules.sort(), ['donch', 'sweep']);
  for (const q of ['hello', 'gold price', 'why is gold falling', 'add a 200 ema', 'write me a pine script', 'open chart', 'show trade 5', 'run backtest', 'what should we do next?', 'will gold go up', 'switch market to gold; run backtest']) assert.equal(A.parse(q), null, q);
});

test('every suggested next step is a request it understands', () => {
  const r = ran(), all = new Set(); for (const t of ['edge', 'why', 'time', 'sides', 'extremes', 'streak', 'costs', 'exits', 'sample', 'explain']) A.answer(t, r, 1).next.forEach((x) => all.add(x));
  for (const f of [fake(0), fake(10, 1, 1, { n: 2 }), fake(100, -1, -3, { n: 30, mean: -1 }), fake(100, 0.2, 1, { n: 30, mean: 0.2 }), fake(200, 0.5, 5, { n: 60, mean: 0.4 })]) A.verdict(f, 1).next.forEach((x) => all.add(x));
  A.improve(r).next.forEach((x) => all.add(x)); assert.ok(all.size > 6);
  for (const x of all) { if (/^show trade/.test(x)) continue; const y = A.parse(x); assert.ok(y && y.kind !== 'blocked', x); }
});

test('the verdict asks for more when more was tried, and for the held-back part', () => {
  assert.equal(A.judge(fake(12, 1, 3, { n: 4, mean: 1 }), 1).level, 'few');
  assert.equal(A.judge(fake(200, -0.1, -1, { n: 60, mean: 0 }), 1).level, 'loses');
  const good = fake(200, 0.2, 2.4, { n: 60, mean: 0.2 }); assert.equal(A.judge(good, 1).level, 'promising'); assert.equal(A.judge(good, 20).level, 'luck');
  assert.equal(A.judge(fake(200, 0.2, 3, { n: 60, mean: -0.1 }), 1).level, 'faded');
  assert.match(A.judge(good, 1).line, /Not proof/);
});

test('answers add up to the test they describe', () => {
  const r = ran(), nums = A.answer('sides', r, 1).text.match(/: (\d+) trades/g).map((x) => +x.match(/\d+/)[0]);
  assert.equal(nums.reduce((a, b) => a + b, 0), r.trades.length);
  assert.match(A.answer('time', r, 1).text, /clue, not a filter/);
  assert.equal(A.answer('edge', { trades: [], stats: { n: 0 } }, 1).text, 'That test has no trades to look at.');
  assert.match(A.answer('time', { ...r, bars: null, trades: r.trades.map(({ t0, ...t }) => t) }, 1).text, /did not record/);
});

test('improve ranks on the earlier candles, leaves the setup alone and never sells a losing change', () => {
  const r = ran(), before = JSON.stringify(r.spec), out = A.improve(r);
  assert.equal(JSON.stringify(r.spec), before); assert.ok(out.tried >= 8); assert.match(out.text, /tried \d+ single changes/);
  for (let seed = 1; seed < 40; seed++) { const o = A.improve(ran({}, bars(2500, seed))); if (/^1\. .*: −/m.test(o.text)) assert.match(o.text, /still loses/); }
  assert.match(A.improve(ran({}, bars(300))).text, /too few/);
});

test('a comparison names the count and does not crown a lucky winner', () => {
  const rows = ['5m', '15m', '1h'].map((frame, i) => ({ market: 'xau', frame, rule: 'rsi', r: fake(100, 0.1 * i, 1.1 * i, { n: 30, mean: 0.1 }) }));
  assert.match(A.compareText(rows, { markets: ['xau'], frames: ['5m', '15m', '1h'], rules: ['rsi'] }).text, /Compared 3 tests[\s\S]*no clear winner[\s\S]*with 3 tries/);
  assert.match(A.compareText([{ market: 'xau', frame: '1h', rule: 'rsi', error: 'x' }], { markets: ['xau'], frames: ['1h'], rules: ['rsi'] }).text, /could not be read/);
});
