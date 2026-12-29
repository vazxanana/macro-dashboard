// Saturn makes an indicator from plain words: what it reads, what it refuses, and that the script it writes computes what the words say.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const I = require('../assets/saturn-indicators.js'), MS = require('../assets/ms-script.js');

const BARS = Array.from({ length: 400 }, (_, i) => { const c = 100 + 10 * Math.sin(i / 15) + 3 * Math.sin(i / 4) + i * 0.02;
  return { time: 1700000000 + i * 3600, open: c - 0.5, high: c + 1 + (i % 5) * 0.3, low: c - 1.2, close: c, volume: 100 + (i % 17 === 0 ? 500 : (i % 7) * 10) }; });
const read = (q) => { const p = I.parse(q); assert.ok(p.ok, q + ' -> ' + p.ask); return p; };
const run = (q) => { const built = I.build(read(q).spec), out = MS.run('pine', built.code, BARS); assert.ok(!out.error, out.error); return { ...built, plots: out.plots }; };
const sma = (a, n, i) => (i < n - 1 ? null : a.slice(i - n + 1, i + 1).reduce((x, y) => x + y, 0) / n);
const hits = (v) => v.map((x, i) => (x === true || (Number.isFinite(x) && x !== 0) ? i : -1)).filter((i) => i >= 0);

test('the script computes what was asked (checked against plain arithmetic)', () => {
  const vol = BARS.map((b) => b.volume), close = BARS.map((b) => b.close);
  assert.deepEqual(hits(run('make an indicator that marks candles where volume is twice the 20 average volume').plots[0].v), BARS.map((b, i) => (sma(vol, 20, i) != null && b.volume > 2 * sma(vol, 20, i) ? i : -1)).filter((i) => i >= 0));
  assert.deepEqual(hits(run('make an indicator that marks when price closes above the highest high of the last 20 candles').plots[0].v),
    BARS.map((b, i) => (i >= 20 && b.close > Math.max(...BARS.slice(i - 20, i).map((x) => x.high)) ? i : -1)).filter((i) => i >= 0));
  const diff = run('make an indicator of the difference between sma 5 and sma 20').plots[0].v;
  for (const i of [30, 200, 399]) assert.ok(Math.abs(diff[i] - (sma(close, 5, i) - sma(close, 20, i))) < 1e-9);
  const over = run('create an indicator of close minus sma 20');
  assert.equal(over.overlay, false);
});

test('overlay or own pane follows the scale', () => {
  assert.equal(run('make an ema 20 indicator').overlay, true);
  assert.equal(run('make me an indicator: rsi 14 with lines at 30 and 70').overlay, false);
  assert.equal(run('create an indicator of the difference between ema 20 and ema 50 as a histogram').overlay, false);
  const bands = run('create an indicator showing 2 atr bands around the ema 20');
  assert.equal(bands.plots.length, 3);
  assert.match(bands.code, /ta\.atr\(14\)[\s\S]*\+ 2 \* /);
});

test('anything not accounted for is asked about or refused, never dropped', () => {
  for (const [q, re] of [
    ['make an indicator', /What should it show/], ['make an indicator that marks a pin bar', /pin bar/],
    ['make an indicator that marks when ema 9 crosses above ema 21 and alert me', /alert me/],
    ['make an indicator of the 200 day ema', /not days/], ['make an indicator that marks candles where volume is twice its average', /how many/],
    ['make an indicator that marks when price is above the 20 average', /SMA\) or exponential/], ['make an indicator that marks when price is above its average', /average/],
    ['make an indicator that marks rsi below 30 or price above ema 20 and volume above 100', /mixed/],
    ['make an indicator that marks price above rsi 14', /scales/], ['make an indicator that plots rsi and ema 20', /scales/],
    ['make an indicator of close minus sma 20 divided by atr 14', /Do you mean/], ['make an indicator that marks rsi below 30 on gold', /on gold/],
    ['make an indicator that marks price above ema 20 and ema 50', /ema|EMA/i], ['make an indicator that marks rsi below 30%', /%/],
    ['make an indicator that marks rsi not below 30', /not/], ['make an indicator of ema', /length/i], ['make an indicator that marks rsi below 30 and above 70', /at once/],
  ]) { const p = I.parse(q); assert.equal(p.ok, false, q); assert.match(p.ask, re, q); }
});

test('it claims only requests for an indicator, and words cannot reach the script', () => {
  for (const q of ['add an ema indicator', 'make a chart with the rsi indicator', 'give me an explanation of the rsi indicator', 'how do i make an indicator', 'what is an oscillator'])
    assert.equal(I.claims(q), false, q);
  const b = I.build(read('make an indicator that marks rsi below 30 in red').spec);
  assert.ok(b.code.split('\n').every((l) => !/strategy|request\.|alert/.test(l)));
});

const desk = () => {
  const on = new Map(), env = { now: () => 1e12, chartState: () => ({ ready: true, market: 'xau', frame: '1h' }), deskCan: () => true,
    desk: async (a) => { if (a.do === 'script') { const id = 'i' + (on.size + 1) + a.code.length; on.set(id, a.code); return { id, own: true, shown: true }; }
      if (a.do === 'unscript') { on.delete(a.id.id); return 'Removed.'; } return []; } };
  return { env, on };
};
const say = async (env, q, o) => { const t = I.turn(q, env, o); return t ? t.run() : null; };

test('preview, approve, edit in words, undo', async () => {
  const { env, on } = desk(), only = () => [...on.values()];
  assert.match((await say(env, 'make an indicator that marks rsi below 30 and price above the 50 ema')).text, /not on the chart yet[\s\S]*RSI 14 is below 30 and close is above EMA 50/);
  assert.equal(on.size, 0);
  assert.match((await say(env, 'approve?')).text, /without a question/);
  assert.equal(on.size, 0);
  await say(env, 'approve'); assert.match(only()[0], /< 30/);
  assert.match((await say(env, 'change 30 to 40')).text, /RSI threshold is now 40/);
  assert.match(only()[0], /< 30/, 'unchanged until approval');
  await say(env, 'yes'); assert.equal(on.size, 1); assert.match(only()[0], /< 40/);
  await say(env, 'undo'); assert.equal(on.size, 1); assert.match(only()[0], /< 30/);
  await say(env, 'undo'); assert.equal(on.size, 0);
});

test('a vague or unknown change leaves the preview alone, and other talk moves on', async () => {
  const { env, on } = desk();
  await say(env, 'make an indicator of the difference between ema 20 and ema 50');
  assert.match((await say(env, 'make it 30')).text, /More than one/);
  assert.match((await say(env, 'change the slow one to something nicer')).text, /unchanged/);
  assert.match((await say(env, 'make the ema 100')).text, /More than one/);
  assert.equal(await say(env, 'what is the news today'), null);
  assert.equal(await say(env, 'yes'), null, 'a later bare yes is not an approval');
  assert.match((await say(env, 'approve the indicator')).text, /Applied/);
  assert.equal(on.size, 1);
});

test('other readers keep what is theirs', () => {
  const { env } = desk(), planner = () => true, plan = () => [{ do: 'chartDrawing', kind: 'blend' }];
  assert.equal(I.turn('create a custom indicator when RSI(2) <= 20 and EMA(2) crosses below EMA(3)', env, { planner }), null);
  assert.equal(I.turn('create an indicator blending 60% ema 10 and 40% sma 20', env, { plan }), null);
  assert.equal(I.turn('make a BOS indicator', env), null);
  assert.equal(I.turn('make a indicator that mark up break of structure on pine', env), null);
});

test('an average is taken of the whole expression, and "N atr" is N times the ATR', () => {
  const rng = BARS.map((b) => b.high - b.low), body = BARS.map((b) => b.close - b.open);
  const a = run('make an indicator of sma 10 of high minus low').plots[0].v;
  for (const i of [40, 399]) assert.ok(Math.abs(a[i] - sma(rng, 10, i)) < 1e-9);
  assert.match(run('make an indicator of ema 9 of close minus open').code, /s3 = s1 - s2\ns4 = ta\.ema\(s3, 9\)/);
  assert.ok(body.length);
  for (const q of ['make an indicator that marks when the candle range is bigger than 1.5 atr', 'make an indicator of close minus 2 atr', 'make an indicator of ema 20 plus 2 atr']) {
    assert.match(run(q).code, /ta\.atr\(14\)[\s\S]*(1\.5|2) \* s/, q); assert.match(read(q).assumed.join(' '), /ATR 14/);
  }
  assert.match(I.parse('make an indicator of close minus 14 atr').ask, /length 14|times/);
});

test('other ways of asking, events, and the named candles and studies', () => {
  for (const q of ['can u create an indicator of ema 20', 'mak an indicator of ema 20', 'indicator: ema 20', 'indicator that marks inside bars']) assert.equal(I.claims(q), true, q);
  for (const q of ['create a new indicator folder', 'my indicator isnt working', 'make an indicator work again']) assert.equal(I.claims(q), false, q);
  assert.match(run('make an indicator that marks when rsi drops below 30').code, /ta\.crossunder\(s1, 30\)/);
  assert.match(run('make an indicator that marks when the close breaks above 110').code, /ta\.crossover\(s1, 110\)/);
  const inside = BARS.map((b, i) => (i && b.high < BARS[i - 1].high && b.low > BARS[i - 1].low ? i : -1)).filter((i) => i >= 0);
  assert.deepEqual(hits(run('make an indicator that marks inside bars').plots[0].v), inside);
  for (const q of ['highlights bullish engulfing candles', 'marks bearish engulfing candles', 'marks outside bars', 'highlights doji candles', 'shows a dot when 3 green candles in a row',
    'marks when price closes above the upper bollinger band', 'marks when volume is 2x the average of last 20 candles']) run('make an indicator that ' + q);
  for (const q of ['bollinger bands 20 period 2.5 deviations', 'donchian channel 20', 'keltner channel 20 ema with 1.5 atr', 'vwap', 'stochastic 14 3 3', 'cci 20 with +100 and -100 lines', 'hull ma 55',
    'average candle range of the last 10 candles', 'rsi of the 50 ema']) run('make an indicator of ' + q);
  assert.match(I.parse('make an indicator that plots yesterdays high and low').ask, /mark yesterday/);
  assert.match(I.parse('make an indicator of keltner channel 20').ask, /width/);
});

test('one noun shared by two lengths gives both, or a question, never a constant', () => {
  const close = BARS.map((b) => b.close);
  for (const [q, f] of [['difference between the 10 and 30 sma', (i) => sma(close, 10, i) - sma(close, 30, i)], ['average of the 10 and 30 sma', (i) => (sma(close, 10, i) + sma(close, 30, i)) / 2],
    ['difference between sma 10 and 30', (i) => sma(close, 10, i) - sma(close, 30, i)]]) {
    const v = run('make an indicator of the ' + q).plots[0].v; for (const i of [50, 399]) assert.ok(Math.abs(v[i] - f(i)) < 1e-9, q);
  }
  assert.match(run('make an indicator of the spread between the 9 and 21 ema').code, /ta\.ema\(close, 9\)[\s\S]*ta\.ema\(close, 21\)/);
  assert.match(run('make an indicator of the difference between the 20 and 50 candle highs').code, /highest\(high, 20\)[\s\S]*highest\(high, 50\)/);
  for (const q of ['difference between rsi 7 and 14', 'spread between the 10 and 20 average volume', 'the 9 minus 21 ema']) assert.equal(I.parse('make an indicator of the ' + q).ok, false, q);
});

test('what the chart planner would read as something near is taken or asked here first', async () => {
  const { env } = desk();
  for (const q of ['keltner channel 20 ema 1.5 atr', 'draw 2 atr bands around the ema 20']) assert.match((await say(env, q)).text, /Preview/, q);
  assert.match((await say(env, '3 atr away from the 20 ema')).text, /bands.*or one line/);
  assert.match((await say(env, 'add stoch rsi')).text, /can’t build a stochastic RSI/);
  assert.match((await say(env, 'show me the bollinger squeeze')).text, /can’t build a squeeze/);
  for (const q of ['add ema 20', 'add keltner', 'add atr 14', 'put my stop 1.5 atr below', 'was there a short squeeze', 'what is a keltner channel 20 1.5']) assert.equal(I.turn(q, desk().env, {}), null, q);
});
