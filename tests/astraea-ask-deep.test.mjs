// Astraea's harder asks (assets/astraea-ask-deep.js): several steps, tuning, what-ifs, combined rules and pressure tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), D = require('../assets/astraea-ask-deep.js'), A = require('../assets/astraea-ask.js'), ST = require('../assets/cp-strategy.js');
const cur = { riskPct: 1, stopK: 1.5, targetR: 2, costPct: 5 }, plan = (q) => D.plan(q, cur), kinds = (q) => (plan(q) || []).map((s) => s.kind).join(',');

// candles with a repeatable walk, hourly from a Monday
function candles(n, seed = 5) {
  let z = seed, p = 2000; const rnd = () => (z = (z * 16807) % 2147483647) / 2147483647, out = [];
  for (let i = 0; i < n; i++) { const o = p; p += (rnd() - 0.5) * 8; out.push({ time: 1767571200 + i * 3600, open: o, close: p, high: Math.max(o, p) + rnd() * 3, low: Math.min(o, p) - rnd() * 3 }); }
  return out;
}
const bars = candles(3000), spec = ST.cleanSpec({ rule: 'donch', p: ST.defaults('donch'), stopK: 1.5, targetR: 2, costPct: 5 }), run = () => Object.assign(ST.run(bars, spec), { bars, market: 'xau', frame: '1h', requestedBars: '5000' });

test('each hard request is read as what it asks', () => {
  for (const [q, k] of Object.entries({
    'Find the best stop and target for breakout on gold 1h': 'tune', 'optimise the rsi length on nasdaq 15m': 'tune', 'test targets 1R to 5R': 'tune', 'what stop works best': 'tune',
    'test rsi on gold 1h, then improve it, then test it since 2020': 'test,improve,test', 'test breakout on gold, only trade london session': 'test,slice', 'skip fridays': 'slice', 'what if i only took sells': 'slice',
    'how much would i have made with 5000 dollars': 'stat', 'would this pass a prop firm challenge 10% target 5% daily 10% max': 'stat', 'average win and loss': 'stat', 'is it better than random': 'stat',
    'compare this with the last test': 'previous', 'undo that': 'undo', 'why did trade 5 lose': 'trade', 'show the worst trade on the chart': 'showTrade', 'what did i test so far': 'history',
    'test rsi and macd together': 'combo', 'rsi with ema 200 filter': 'combo', 'find a profitable strategy': 'compare', 'half the risk': 'test', 'what if costs were 10%': 'test' })) assert.equal(kinds(q), k, q);
  const p = plan('would this pass a prop firm challenge 10% target 5% daily 8% max')[0]; assert.deepEqual([p.topic, p.v.target, p.v.daily, p.v.overall], ['prop', 10, 5, 8]);
  assert.deepEqual(plan('buy when price breaks 50 candle high on nasdaq 4h, stop 2 atr, trail 3 atr')[0].set, { trailK: 3, stopK: 2, side: 'long', p: { n: 50 }, market: 'nas100', frame: '4h', rule: 'donch' });
  assert.equal(plan('test rsi and macd together')[0].rule, 'rsi', 'the first rule named is the one filtered');
  assert.equal(plan('half the risk')[0].set.riskPct, 0.5); assert.deepEqual(plan('save this as London Breakout')[0], { kind: 'save', name: 'London Breakout' });
});

test('nothing is dropped in silence: a part that is not understood stops the whole chain, a corrected word is said', () => {
  const s = plan('test rsi on gold 1h, then sing me a song'); assert.equal(s.length, 1); assert.equal(s[0].kind, 'blocked');
  assert.equal(plan('test breakout on gold only on fridays when the moon is full')[0].kind, 'blocked');
  assert.match(plan('tset brekout on gould 1h')[0].notes.join(), /“gould” as “gold”/);
  assert.equal(plan('triple the risk')[0].set.riskPct, 3); assert.equal(D.plan('triple the risk', { riskPct: 4 })[0].kind, 'blocked', 'outside the limits');
  for (const q of ['write a pine script for rsi', 'tell me a story', 'a; b']) assert.equal(plan(q), null, q);
});

test('a filter keeps exactly the trades it names, and the two parts add up', () => {
  const r = run(), day = (t) => new Date(bars[t.i].time * 1000).getUTCDay(), fri = r.trades.filter((t) => day(t) === 5).length;
  assert.ok(fri > 0 && fri < r.trades.length);
  assert.match(D.slice(r, plan('only fridays')[0].f, 1).text, new RegExp('\\n' + fri + ' trades'));
  assert.match(D.slice(r, plan('skip fridays')[0].f, 1).text, new RegExp('\\n' + (r.trades.length - fri) + ' trades'));
  assert.match(D.slice({ ...r, frame: '1d' }, plan('only london')[0].f, 1).text, /Daily candles/);
});

test('tuning ranks on the earlier candles only and never calls the winner an edge', () => {
  const g = D.tuneAxes(plan('find the best stop and target')[0], 'donch'), o = D.tune(bars, spec, g.axes);
  assert.equal(o.tried, 25); assert.match(o.text, /ranked on the earlier candles only/); assert.doesNotMatch(o.text, /edge/i);
  assert.match(D.tuneAxes(plan('best oversold level')[0], 'donch').error, /has no/);
});

test('a combined test takes only signals both agree on, and money, loss chance and checks agree with the trades', () => {
  const c = D.combo(bars, spec, { n: 200 }), e = ST.ema(bars.map((b) => b.close), 200); assert.ok(c.r.trades.length && c.r.trades.length < c.base.trades.length);
  for (const t of c.r.trades) assert.ok(t.dir * (bars[t.i - 1].close - e[t.i - 1]) > 0 || t.dir * (bars[t.i].close - e[t.i]) > 0);
  const r = run(); let eq = 5000; for (const t of r.trades) eq *= 1 + t.R / 100;
  assert.ok(D.stat('money', r, 1, { start: 5000, risk: 1 }).text.includes('$' + Math.round(eq).toLocaleString('en-US')));
  for (const k of ['random', 'hold', 'robust', 'prop', 'ruin', 'months', 'years', 'decay', 'length', 'size', 'often', 'sharpe', 'lucky']) { const o = D.stat(k, r, 1, {}); assert.ok(o.text.length > 20, k); assert.doesNotMatch(o.text, /NaN|undefined|Infinity/, k); assert.deepEqual(D.stat(k, r, 1, {}).text, o.text, k + ' gives the same answer twice'); }
});

test('a prop challenge counts a pass only when the target was reached, never while it is pending', () => {
  const flat = { spec: { ...spec, startBal: 10000, riskPct: 1 }, stats: ST.stats([0.1, -0.1, 0.1]), trades: [0.1, -0.1, 0.1].map((R, i) => ({ R, dir: 1, i: i * 24, j: i * 24 + 2, t0: 1767571200 + i * 86400, t1: 1767578400 + i * 86400, why: 'target' })) };
  assert.match(D.stat('prop', flat, 1, {}).text, /0 passed \(0%\), 0 broke a limit, 3 ran out/);
  assert.deepEqual(plan('show trade 3')[0], { kind: 'showTrade', n: 3 });
});

test('every suggested next step is a request it can read', () => {
  const r = run(), outs = ['random', 'hold', 'robust', 'prop', 'ruin', 'money', 'months', 'years', 'decay', 'length', 'size', 'often', 'sharpe', 'lucky'].map((k) => D.stat(k, r, 1, {})).concat(D.slice(r, plan('skip fridays')[0].f, 1), D.tune(bars, spec, [{ key: 'stopK', values: [1, 2, 3] }]), D.comboText(D.combo(bars, spec, { n: 50 }), 'x', 1), D.history([{ label: 'a', r }]), D.previous([{ label: 'a', r }, { label: 'b', r }]));
  for (const o of outs) for (const n of o.next) { const s = plan(n); assert.ok(s && s[0].kind !== 'blocked', n); }
  assert.ok(A.HELP.includes('Several steps'));
});
