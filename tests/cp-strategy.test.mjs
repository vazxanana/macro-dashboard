// The Charts Pro strategy tester's engine (assets/cp-strategy.js): entries on the next open, a stop on every trade, the stop first in a
// candle that holds both, gaps filled at the open, costs off every trade, and the numbers that say how much to trust a result.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const S = createRequire(import.meta.url)('../assets/cp-strategy.js');
const bar = (t, o, h, l, c) => ({ time: t * 3600, open: o, high: h, low: l, close: c });
// 60 quiet candles around 100 (range 1, so the ATR is 1), then the test's own candles
const quiet = (n = 60) => Array.from({ length: n }, (_, i) => bar(i, 100, 100.5, 99.5, 100));
const spec = (o = {}) => ({ rule: 'donch', p: { n: 3 }, side: 'both', atrN: 14, stopK: 1.5, targetR: 2, maxBars: 50, costPct: 5, oos: 30, ...o });

test('stats: n, win rate, mean, profit factor, drawdown and the t of the mean, checked by hand', () => {
  const a = S.stats([1, -1, 2, -1, 0.5]);
  assert.equal(a.n, 5); assert.equal(a.wins, 3); assert.equal(a.winRate, 0.6); assert.ok(Math.abs(a.mean - 0.3) < 1e-9); assert.ok(Math.abs(a.total - 1.5) < 1e-9);
  assert.ok(Math.abs(a.pf - 1.75) < 1e-9); assert.ok(Math.abs(a.maxDD - 1) < 1e-9);
  assert.ok(Math.abs(a.sd - Math.sqrt(1.7)) < 1e-9); assert.ok(Math.abs(a.t - 0.3 / (Math.sqrt(1.7) / Math.sqrt(5))) < 1e-9);
  assert.equal(S.stats([]).n, 0); assert.equal(S.stats([1]).t, null, 'one trade has no t');
});

test('a long that reaches its target: entry on the NEXT open, stop below, R after costs', () => {
  const B = quiet().concat([bar(60, 100, 103, 100, 102.5), bar(61, 102.5, 110, 102, 109), bar(62, 109, 109.5, 108.5, 109)]);
  const r = S.run(B, spec()); const t = r.trades[0];
  assert.equal(t.dir, 1); assert.equal(t.i, 61); assert.equal(t.entry, 102.5, 'the signal candle closed at 102.5; the trade enters at the next open');
  assert.ok(t.stop < t.entry && t.target > t.entry, 'every trade has a stop');
  assert.equal(t.why, 'target'); assert.ok(Math.abs(t.R - (2 - 0.05)) < 1e-9, 'two R minus a 5 % cost');
});

test('a candle that holds both the stop and the target counts as the stop', () => {
  const B = quiet().concat([bar(60, 100, 103, 100, 102.5), bar(61, 102.5, 110, 95, 100), bar(62, 100, 100.5, 99.5, 100)]);
  const t = S.run(B, spec()).trades[0]; assert.equal(t.why, 'stop'); assert.ok(Math.abs(t.R - (-1 - 0.05)) < 1e-9);
});

test('a gap through the stop fills at the open, worse than minus one R', () => {
  const B = quiet().concat([bar(60, 100, 103, 100, 102.5), bar(61, 102.5, 103, 102.2, 102.6), bar(62, 90, 91, 89, 90.5), bar(63, 90, 91, 89, 90)]);
  const t = S.run(B, spec()).trades[0]; assert.equal(t.why, 'stop'); assert.equal(t.exit, 90); assert.ok(t.R < -1.05);
});

test('the time exit closes at the close of the last allowed candle', () => {
  const B = quiet().concat([bar(60, 100, 103, 100, 102.5)]).concat(Array.from({ length: 10 }, (_, i) => bar(61 + i, 102.5, 102.9, 102.1, 102.5)));
  const t = S.run(B, spec({ maxBars: 3 })).trades[0]; assert.equal(t.why, 'time'); assert.equal(t.j - t.i + 1, 3); assert.equal(t.exit, 102.5);
});

test('costs come off every trade, a side filter skips the other side, bad inputs fall back', () => {
  const B = quiet().concat([bar(60, 100, 103, 100, 102.5), bar(61, 102.5, 110, 102, 109), bar(62, 109, 109.5, 108.5, 109)]);
  const a = S.run(B, spec({ costPct: 0 })).trades[0].R, b = S.run(B, spec({ costPct: 20 })).trades[0].R; assert.ok(Math.abs(a - b - 0.2) < 1e-9);
  assert.equal(S.run(B, spec({ side: 'short' })).trades.length, 0);
  const c = S.cleanSpec({ rule: 'nope', stopK: -4, targetR: 'x', maxBars: 0, costPct: 500, oos: 99, p: { fast: 50, slow: 20 } }); assert.equal(c.rule, 'cross'); assert.equal(c.stopK, 1.5); assert.equal(c.targetR, 2); assert.equal(c.costPct, 5); assert.equal(c.oos, 30); assert.ok(c.p.fast < c.p.slow, 'the fast average stays the faster one');
  assert.ok(S.run(quiet(20), spec()).error, 'too few candles say so');
});

test('no look-ahead: a signal on a candle does not change when later candles change', () => {
  const rnd = (() => { let x = 7; return () => (x = (x * 16807) % 2147483647) / 2147483647; })();
  let p = 100; const B = Array.from({ length: 400 }, (_, i) => { const o = p, c = p + (rnd() - 0.5) * 2, h = Math.max(o, c) + rnd(), l = Math.min(o, c) - rnd(); p = c; return bar(i, o, h, l, c); });
  for (const k of Object.keys(S.RULES)) { const full = S.RULES[k].sig(B, S.defaults(k)), cut = S.RULES[k].sig(B.slice(0, 250), S.defaults(k)); assert.deepEqual(full.slice(0, 250), cut, k + ' reads only the past'); }
});

test('the words never call a result an edge, and ask for a forward record', () => {
  const rnd = (() => { let x = 11; return () => (x = (x * 16807) % 2147483647) / 2147483647; })(); let p = 100;
  const B = Array.from({ length: 800 }, (_, i) => { const o = p, c = p + (rnd() - 0.5) * 2, h = Math.max(o, c) + rnd(), l = Math.min(o, c) - rnd(); p = c; return bar(i, o, h, l, c); });
  const r = S.run(B, spec({ rule: 'cross', p: { fast: 10, slow: 30 } })); assert.ok(r.stats.n > 5); const w = r.words.join(' ');
  assert.match(w, /not an edge/); assert.match(w, /forward|still to come/);
  assert.ok(r.trades.every((t) => t.stop !== undefined && t.stop !== t.entry), 'every trade carries a stop');
});

// ---- Pine strategies: the interpreter's broker (assets/ms-script.js) and the tester's reading of its trades ----
const MS = createRequire(import.meta.url)('../assets/ms-script.js');
const OPT = { atrN: 14, stopK: 1.5, maxBars: 0, mintick: 0.01 };
const pine = (body, B, o = OPT) => MS.run('pine', '//@version=5\nstrategy("t", overlay=true)\n' + body, B, o);

test('Pine: strategy.entry on a candle fills at the NEXT open, strategy.exit stop / limit close it, R from the script\'s own stop', () => {
  const B = quiet().concat([bar(60, 100, 100.5, 99.5, 100), bar(61, 100, 106, 99.6, 105), bar(62, 105, 105.5, 104.5, 105)]);
  const r = pine('if bar_index == 60\n    strategy.entry("L", strategy.long)\nstrategy.exit("x", "L", stop=98, limit=105)\n', B), t = r.strategy.trades[0];
  assert.equal(t.i, 61); assert.equal(t.entry, 100, 'filled at the open of the candle after the order'); assert.equal(t.why, 'target'); assert.equal(t.exit, 105); assert.equal(t.stop, 98); assert.equal(t.risk, 2);
  const f = S.fromScript(B, spec({ costPct: 0 }), r); assert.ok(Math.abs(f.trades[0].R - 2.5) < 1e-9, '(105 - 100) / 2');
});

test('Pine: a trade with no stop of its own gets the tester\'s safety stop; a script that cannot be given one opens nothing', () => {
  const B = quiet().concat([bar(60, 100, 100.5, 99.5, 100), bar(61, 100, 100.5, 99.5, 100), bar(62, 100, 100.5, 99.5, 100)]);
  const r = pine('if bar_index == 60\n    strategy.entry("S", strategy.short)\n', B), t = r.strategy.trades[0];
  assert.equal(t.dir, -1); assert.ok(t.stop > t.entry, 'a short has its stop above'); assert.ok(t.risk > 0, 'every trade has a stop'); assert.equal(t.why, 'end');
  const none = pine('if bar_index == 2\n    strategy.entry("L", strategy.long)\n', quiet(), { ...OPT, stopK: 0 }); assert.equal(none.strategy.trades.length, 0); assert.ok(none.strategy.skipped >= 1, 'no stop, no trade');
});

test('Pine: the stop first in a candle that holds both, a gap fills at the open, an opposite entry reverses, the position size is readable', () => {
  const both = quiet().concat([bar(60, 100, 100.5, 99.5, 100), bar(61, 100, 110, 90, 100), bar(62, 100, 100.5, 99.5, 100)]);
  assert.equal(pine('if bar_index == 60\n    strategy.entry("L", strategy.long)\nstrategy.exit("x", "L", stop=98, limit=105)\n', both).strategy.trades[0].why, 'stop');
  const gap = quiet().concat([bar(60, 100, 100.5, 99.5, 100), bar(61, 100, 100.4, 99.6, 100), bar(62, 90, 91, 89, 90), bar(63, 90, 90.5, 89.5, 90)]);
  const g = pine('if bar_index == 60\n    strategy.entry("L", strategy.long)\nstrategy.exit("x", "L", stop=98, limit=110)\n', gap).strategy.trades[0]; assert.equal(g.exit, 90); assert.equal(g.why, 'stop');
  const rev = quiet().concat(Array.from({ length: 8 }, (_, i) => bar(60 + i, 100, 100.4, 99.6, 100)));
  const r = pine('if bar_index == 60\n    strategy.entry("L", strategy.long)\nif bar_index == 64\n    strategy.entry("S", strategy.short)\n', rev).strategy.trades;
  assert.equal(r.length, 2); assert.equal(r[0].why, 'reverse'); assert.equal(r[0].j, 65, 'the reversal fills at the open after the order'); assert.equal(r[1].dir, -1);
  const once = pine('if strategy.position_size == 0 and bar_index > 55\n    strategy.entry("L", strategy.long)\n', rev).strategy.trades; assert.equal(once.length, 1, 'position_size keeps it to one entry');
});

test('Pine: strategy.* without a strategy() line says so; an indicator needs no strategy; the tester reads a script with none as an error', () => {
  assert.throws(() => MS.run('pine', '//@version=5\nindicator("i")\nstrategy.entry("L", strategy.long)\nplot(close)\n', quiet(), OPT), /strategy/);
  const ind = MS.run('pine', '//@version=5\nindicator("i")\nplot(close)\n', quiet(), OPT); assert.equal(ind.strategy, undefined);
  assert.ok(S.fromScript(quiet(), spec(), ind).error);
});

test('Pine: a strategy that trades on indicator logic runs end to end and ends in numbers and words', () => {
  const rnd = (() => { let x = 5; return () => (x = (x * 16807) % 2147483647) / 2147483647; })(); let p = 100;
  const B = Array.from({ length: 900 }, (_, i) => { const o = p, c = p + (rnd() - 0.5) * 2, h = Math.max(o, c) + rnd(), l = Math.min(o, c) - rnd(); p = c; return bar(i, o, h, l, c); });
  const code = 'fast = ta.ema(close, 10)\nslow = ta.ema(close, 30)\nif ta.crossover(fast, slow)\n    strategy.entry("L", strategy.long)\nif ta.crossunder(fast, slow)\n    strategy.entry("S", strategy.short)\n';
  const r = pine(code, B, { ...OPT, maxBars: 40 }), f = S.fromScript(B, spec(), r);
  assert.ok(f.trades.length > 5); assert.ok(f.trades.every((t) => Number.isFinite(t.R) && t.stop != null && t.j >= t.i)); assert.match(f.words.join(' '), /not an edge/);
});

test('the strategy example in the editor runs and trades; the tester page wires the script mode', async () => {
  const fs = await import('node:fs');
  const B = (() => { const rnd = (() => { let x = 5; return () => (x = (x * 16807) % 2147483647) / 2147483647; })(); let p = 100; return Array.from({ length: 900 }, (_, i) => { const o = p, c = p + (rnd() - 0.5) * 2, h = Math.max(o, c) + rnd(), l = Math.min(o, c) - rnd(); p = c; return bar(i, o, h, l, c); }); })();
  const r = MS.run('pine', MS.STRATEGY_EXAMPLE.pine, B, OPT); assert.ok(r.strategy.trades.length > 10); assert.ok(r.plots.length === 2, 'its plots still draw');
  const pro = fs.readFileSync('assets/charts-pro.js', 'utf8'), sc = fs.readFileSync('assets/cp-scripts.js', 'utf8');
  assert.match(pro, /\['script', 'My strategy'\]/, 'the three choices of what to test are one segmented switch (15 Dec 2026)'); assert.match(pro, /strategy\.entry \/ exit \/ close in Pine Script, OrderSend or CTrade in a MetaTrader expert advisor/, 'and the panel still says what a strategy is');
  assert.match(pro, /const\s+base\s*=\s*tfOf\(c\)\.sec\b/, 'run uses the active chart timeframe');
  assert.match(pro, /\boptions\s*=\s*\{\s*atrN:\s*14,\s*stopK:\s*STRAT\.stopK\b/, 'the script runner retains the tester stop settings');
  assert.match(pro, /C\.runChartStrategy\(\s*window\.MS_SCRIPT,\s*window\.AstraeaHTF,\s*sc,\s*B,\s*base,\s*options\s*\)/, 'the saved script reaches the strategy runner');
  assert.match(pro, /ST\.fromScript\(\s*B,\s*STRAT,\s*data\s*\)/, 'script results reach the tester');
  assert.match(sc, /data-sc="exs">Strategy example/); assert.match(sc, /It runs as a strategy:/);
});

// ---- MetaTrader expert advisors (MQL4 OrderSend, MQL5 CTrade), on the same broker ----
const rndBars = (len = 900, seed = 5) => { const rnd = (() => { let x = seed; return () => (x = (x * 16807) % 2147483647) / 2147483647; })(); let p = 100; return Array.from({ length: len }, (_, i) => { const o = p, c = p + (rnd() - 0.5) * 2, h = Math.max(o, c) + rnd(), l = Math.min(o, c) - rnd(); p = c; return bar(i, o, h, l, c); }); };
const ea = (code, B = rndBars(), o = OPT) => MS.run('mql', code, B, { ...o, strategy: true });

test('MQL4: an expert advisor with OrderSend, OrdersTotal and iMA at shift 1 trades, every trade with a stop', () => {
  const r = ea(MS.STRATEGY_EXAMPLE.mql); assert.ok(r.strategy.trades.length > 5);
  assert.ok(r.strategy.trades.every((t) => t.risk > 0 && t.stop != null && t.j >= t.i), 'a stop on every trade');
  assert.ok(r.strategy.trades.every((t) => t.dir > 0 ? t.stop < t.entry : t.stop > t.entry), 'buys stop below, sells above');
  const f = S.fromScript(rndBars(), spec(), r); assert.ok(f.trades.length > 5); assert.match(f.words.join(' '), /not an edge/);
});

test('MQL5: CTrade Buy / Sell / PositionClose, PositionSelect, PositionGetInteger and iMA handles with CopyBuffer', () => {
  const code = `#include <Trade\\Trade.mqh>
input int Fast = 10;
input int Slow = 30;
CTrade trade;
int hF; int hS;
int OnInit() { hF = iMA(_Symbol, _Period, Fast, 0, MODE_EMA, PRICE_CLOSE); hS = iMA(_Symbol, _Period, Slow, 0, MODE_EMA, PRICE_CLOSE); return INIT_SUCCEEDED; }
void OnTick() {
  double f[]; double s[]; ArraySetAsSeries(f, true); ArraySetAsSeries(s, true);
  CopyBuffer(hF, 0, 1, 2, f); CopyBuffer(hS, 0, 1, 2, s);
  if (!PositionSelect(_Symbol)) {
    if (f[1] <= s[1] && f[0] > s[0]) trade.Buy(0.1, _Symbol, 0, 0, 0, "x");
    if (f[1] >= s[1] && f[0] < s[0]) trade.Sell(0.1, _Symbol, 0, 0, 0, "x");
  } else if (PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY && f[1] >= s[1] && f[0] < s[0]) trade.PositionClose(_Symbol);
}`;
  const r = ea(code); assert.ok(r.strategy.trades.length >= 2); assert.ok(r.strategy.trades.every((t) => t.risk > 0), 'no stop in the script: the tester\'s safety stop');
  assert.ok(r.strategy.trades.some((t) => t.why === 'script' || t.why === 'stop'), 'closed by the script or the safety stop');
});

test('MQL: no look-ahead. Shift 0 of a price or an indicator is refused with a plain message; Open[0] is allowed', () => {
  const bad = (body) => assert.throws(() => ea('int start(){ ' + body + ' return(0); }'), /shift 1 .*on/);
  bad('double c = iClose(NULL,0,0);'); bad('double h = High[0];'); bad('double a = iATR(NULL,0,14,0);'); bad('double m = iMA(NULL,0,10,0,MODE_SMA,PRICE_CLOSE,0);');
  assert.doesNotThrow(() => ea('int start(){ double o = Open[0]; double c1 = Close[1]; return(0); }'));
  assert.throws(() => ea('#include <Trade\\Trade.mqh>\nint h;\nint OnInit(){ h = iMA(_Symbol,_Period,10,0,MODE_SMA,PRICE_CLOSE); return INIT_SUCCEEDED; }\nvoid OnTick(){ double b[]; ArraySetAsSeries(b,true); CopyBuffer(h,0,0,2,b); }'), /shift 1/);
});

test('MQL: sl / tp on OrderSend are the stop and target; the stop first, gaps at the open; OrderModify moves them; an order with no stop and no ATR opens nothing', () => {
  const B = quiet().concat([bar(60, 100, 100.5, 99.5, 100), bar(61, 100, 100.5, 99.5, 100), bar(62, 100, 106, 99.6, 105), bar(63, 105, 105.5, 104.5, 105)]);
  const buy = 'int start(){ if (OrdersTotal()==0 && iTime(NULL,0,0) == ' + (61 * 3600) + ') OrderSend(Symbol(), OP_BUY, 0.1, Ask, 3, 98, 105, "x", 1, 0, clrBlue); return(0); }';
  const t = ea(buy, B).strategy.trades[0]; assert.equal(t.i, 61); assert.equal(t.entry, 100, 'filled at the open of the candle it ran on'); assert.equal(t.stop, 98); assert.equal(t.why, 'target'); assert.equal(t.exit, 105);
  const both = quiet().concat([bar(60, 100, 100.5, 99.5, 100), bar(61, 100, 110, 90, 100), bar(62, 100, 100.5, 99.5, 100)]);
  assert.equal(ea(buy.replace(61 * 3600, 60 * 3600), both).strategy.trades[0].why, 'stop', 'a candle with both counts as the stop');
  const none = ea('int start(){ if (OrdersTotal()==0) OrderSend(Symbol(), OP_BUY, 0.1, Ask, 3, 0, 0); return(0); }', quiet(80), { ...OPT, stopK: 0 }); assert.equal(none.strategy.trades.length, 0); assert.ok(none.strategy.skipped >= 1);
  const mod = 'int start(){ if (OrdersTotal()==0) OrderSend(Symbol(), OP_BUY, 0.1, Ask, 3, 90, 0, "x", 1, 0, clrBlue); else { OrderSelect(0, SELECT_BY_POS, MODE_TRADES); if (OrderStopLoss() < 99) OrderModify(OrderTicket(), OrderOpenPrice(), 99.2, 0, 0, clrBlue); } return(0); }';
  const m = ea(mod, quiet(70).concat([bar(70, 100, 100.4, 99.6, 100), bar(71, 100, 100.4, 99.6, 100), bar(72, 100, 100.4, 99.0, 99.3), bar(73, 99.3, 99.5, 99.1, 99.3)])).strategy.trades[0]; assert.equal(m.stop, 90, 'the risk is the stop it opened with'); assert.equal(m.exit, 99.2); assert.equal(m.why, 'stop');
});

test('an expert advisor is told apart from an indicator; the editor and the tester page know it', async () => {
  assert.equal(MS.guess('void OnTick(){ trade.Buy(1); }'), 'mql'); assert.equal(MS.guess('int start(){ OrderSend(); }'), 'mql');
  const fs = await import('node:fs'); const pro = fs.readFileSync('assets/charts-pro.js', 'utf8');
  assert.match(pro, /q\.lang === 'mql' && \/\\bOnTick/); assert.match(pro, /Pine Script or MetaTrader/);
  assert.ok(MS.STRATEGY_EXAMPLE.mql.includes('OrderSend') && MS.STRATEGY_EXAMPLE.pine.includes('strategy.entry'));
});

test('a script\'s inputs are listed and can be changed without touching the code (Pine and MQL)', async () => {
  const M = createRequire(import.meta.url)('../assets/ms-script.js');
  const B = Array.from({ length: 80 }, (_, i) => bar(i, 100 + i * 0.1, 101 + i * 0.1, 99 + i * 0.1, 100 + i * 0.1 + Math.sin(i)));
  const pine = '//@version=5\nindicator("t", overlay=true)\nn = input.int(5, "Length", minval=2, maxval=50)\nshow = input.bool(true, "Show")\nplot(show ? ta.sma(close, n) : na, "avg")\n';
  const a = M.run('pine', pine, B), b = M.run('pine', pine, B, { inputs: { Length: 20 } }), c = M.run('pine', pine, B, { inputs: { Length: 9999, Show: false } });
  assert.deepEqual(a.inputs.map((q) => [q.k, q.kind, q.def, q.min, q.max]), [['Length', 'int', 5, 2, 50], ['Show', 'bool', true, null, null]]);
  assert.notDeepEqual(a.plots[0].v, b.plots[0].v, 'another length gives another line');
  assert.ok(c.plots[0].v.every((v) => v == null), 'a switch set off shows nothing; a length past its maximum is held at 50');
  const mql = '#property indicator_chart_window\n#property indicator_buffers 1\ninput int Period = 5;\ndouble Buf[];\nint OnInit(){ SetIndexBuffer(0, Buf); return 0; }\nint OnCalculate(const int rates_total, const int prev_calculated, const datetime &time[], const double &open[], const double &high[], const double &low[], const double &close[], const long &tick_volume[], const long &volume[], const int &spread[]){ for(int i=Period;i<rates_total;i++){ double s=0; for(int k=0;k<Period;k++) s+=close[i-k]; Buf[i]=s/Period; } return rates_total; }\n';
  const m1 = M.run('mql', mql, B), m2 = M.run('mql', mql, B, { inputs: { Period: 15 } });
  assert.deepEqual(m1.inputs.map((q) => [q.k, q.kind, q.def]), [['Period', 'int', 5]]);
  assert.notDeepEqual(m1.plots[0].v, m2.plots[0].v);
});

test('a member\'s own indicator gives the setups: its shapes are the signals, the trade enters on the next open with a stop', () => {
  const B = quiet().concat([bar(60, 100, 100.5, 99.5, 100), bar(61, 100, 103, 99.8, 102.5), bar(62, 102.5, 110, 102, 109), bar(63, 109, 109.5, 108.5, 109)]);
  const dots = (title, i, v) => ({ title, dots: true, v: B.map((_, k) => (k === i ? v : null)) });
  const g = S.signalsOf(B, [dots('Cross up', 60, B[60].low), dots('Some shape', 62, B[62].high), { title: 'line', v: B.map(() => 1) }]);
  assert.equal(g[60], 1, 'a plot titled up is a buy'); assert.equal(g[62], -1, 'a shape at the candle\'s high is a sell'); assert.equal(g.filter(Boolean).length, 2, 'a plain line gives no signal');
  const r = S.run(B, spec({ rule: 'signals', p: {} }), g.map((v, i) => (i === 62 ? 0 : v)));
  const t = r.trades[0]; assert.equal(t.dir, 1); assert.equal(t.i, 61, 'the signal on candle 60 enters at candle 61\'s open'); assert.equal(t.entry, B[61].open); assert.ok(t.stop < t.entry, 'every trade has a stop');
  assert.equal(S.run(B, spec({ rule: 'signals', p: {} }), null).trades.length, 0, 'no signals, no trade');
  assert.ok(S.RULES.signals && S.cleanSpec({ rule: 'signals' }).rule === 'signals');
});

test('detail: each side, the average win and loss, the longest run of losses, how long a trade lasts and how they ended', () => {
  const t = (dir, R, i, j, why) => ({ dir, R, i, j, why });
  const d = S.detail([t(1, 2, 1, 4, 'target'), t(1, -1, 6, 7, 'stop'), t(-1, -1, 9, 9, 'stop'), t(-1, -1, 12, 14, 'time'), t(1, 0.5, 20, 21, 'end')]);
  assert.equal(d.long.n, 3); assert.equal(d.short.n, 2); assert.ok(Math.abs(d.long.mean - 1.5 / 3) < 1e-9); assert.equal(d.short.winRate, 0);
  assert.equal(d.avgWin, 1.25); assert.equal(d.avgLoss, -1); assert.equal(d.best, 2); assert.equal(d.worst, -1); assert.equal(d.worstRun, 3, 'three losses in a row: trades two, three and four');
  assert.ok(Math.abs(d.held - (4 + 2 + 1 + 3 + 2) / 5) < 1e-9); assert.deepEqual(d.why, { target: 1, stop: 2, time: 1, end: 1 });
  assert.equal(S.detail([]).long.n, 0); assert.equal(S.detail([]).best, null);
});

test('account: a fixed share risked on every trade, compounding, with the worst fall from a peak', () => {
  const B = quiet().concat([bar(60, 100, 103, 100, 102.5), bar(61, 102.5, 110, 102, 109), bar(62, 109, 109.5, 108.5, 109)]);
  const r = S.run(B, spec({ riskPct: 2 })); assert.equal(r.account.riskPct, 2);
  const eq = r.trades.reduce((a, t) => a * (1 + 0.02 * t.R), 1); assert.ok(Math.abs(r.account.ret - (eq - 1)) < 1e-9); assert.ok(r.account.maxDD >= 0 && r.account.maxDD < 1);
  assert.equal(S.cleanSpec({ riskPct: 50 }).riskPct, 1, 'a silly share falls back to 1 %');
});

test('monte: the same trades in another order, seeded so the answer is steady; it will not speak on a handful of trades', () => {
  const R = Array.from({ length: 40 }, (_, i) => (i % 3 === 0 ? 2 : -1));
  const a = S.monte(R), b = S.monte(R); assert.deepEqual(a, b, 'the same seed gives the same answer'); assert.ok(a.ddBad >= a.ddMid && a.ddMid > 0);
  assert.equal(a.total, R.reduce((x, v) => x + v, 0)); assert.equal(S.monte([1, -1, 1]), null);
});

test('neighbours: the settings next to yours are run too, and counted', () => {
  const B = quiet().concat(Array.from({ length: 120 }, (_, i) => bar(60 + i, 100 + Math.sin(i / 4) * 4, 100 + Math.sin(i / 4) * 4 + 1, 100 + Math.sin(i / 4) * 4 - 1, 100 + Math.sin(i / 4) * 4 + 0.3)));
  const n = S.neighbours(B, spec({ p: { n: 10 } }));
  assert.ok(n.rows.length >= 4, 'other candle counts, stops and targets'); assert.equal(n.of, n.rows.length); assert.ok(n.good >= 0 && n.good <= n.of);
  assert.ok(n.rows.every((r) => r.label && Number.isFinite(r.n)), 'each row names its setting');
});

test('a signal on the candle a trade ended on can start the next trade, at the open after it', () => {
  const B = quiet().concat([bar(60, 100, 100.5, 99.5, 100), bar(61, 100, 100.4, 96, 97), bar(62, 97, 97.5, 96.5, 97), bar(63, 97, 98, 96.5, 97.5), bar(64, 97.5, 98, 97, 97.5)]);
  const sg = B.map(() => 0); sg[60] = 1; sg[61] = -1;   // the long is stopped out on candle 61; candle 61 closes with a sell signal
  const r = S.run(B, spec({ rule: 'signals', p: {} }), sg);
  assert.equal(r.trades[0].dir, 1); assert.equal(r.trades[0].why, 'stop'); assert.equal(r.trades[0].j, 61);
  assert.equal(r.trades[1] && r.trades[1].dir, -1, 'the sell signal of the exit candle is taken'); assert.equal(r.trades[1].i, 62); assert.equal(r.trades[1].entry, B[62].open);
});

// fill model (21 Dec 2026): the spread is paid once per round trip, in price, so R is net of it; the size is in units from the risk
// share of the account and the stop distance; a trade whose margin at the leverage does not fit the account is skipped and counted
test('the spread is paid once per round trip, in price: R falls by spread / risk', () => {
  const B = quiet().concat([bar(60, 100, 103, 100, 102.5), bar(61, 102.5, 110, 102, 109), bar(62, 109, 109.5, 108.5, 109)]);
  const base = S.run(B, spec()).trades[0], wide = S.run(B, spec({ spreadPts: 0.5 })).trades[0];
  assert.ok(Math.abs((base.R - wide.R) - 0.5 / (base.entry - base.stop)) < 1e-9, 'the spread costs spread / risk in R');
});
test('units come from the risk share of the account and the stop distance; the money is R times that share', () => {
  const B = quiet().concat([bar(60, 100, 103, 100, 102.5), bar(61, 102.5, 110, 102, 109), bar(62, 109, 109.5, 108.5, 109)]);
  const t = S.run(B, spec({ startBal: 10000, riskPct: 1 })).trades[0], risk = t.entry - t.stop;
  assert.ok(Math.abs(t.units - 100 / risk) < 1e-9, 'units = 1 % of 10000 over the stop distance');
  assert.ok(Math.abs(t.money - t.R * 100) < 1e-9, 'money = R x 1 % of the account');
});
test('a trade whose margin at the leverage does not fit the account is skipped and counted, never opened', () => {
  const B = quiet().concat([bar(60, 100, 103, 100, 102.5), bar(61, 102.5, 110, 102, 109), bar(62, 109, 109.5, 108.5, 109)]);
  const r = S.run(B, spec({ startBal: 100, leverage: 1, riskPct: 5 }));
  assert.equal(r.trades.length, 0); assert.equal(r.skippedMargin, 2, 'both breakout candles signal and both are skipped');
  const ok = S.run(B, spec({ startBal: 10000, leverage: 30 })); assert.equal(ok.skippedMargin, 0); assert.ok(ok.trades.length >= 1, 'with room for the margin the trades are taken');
});

// optimisation (21 Dec 2026, round 2): every combination is run and ranked; a grid above the limit is refused; each row carries its
// unseen part, and the words say the best of many looks good partly by chance
test('optimise: runs every combination, ranks by the chosen measure, without showing the reserved period', () => {
  const B = quiet().concat([bar(60, 100, 103, 100, 102.5), bar(61, 102.5, 110, 102, 109), bar(62, 109, 109.5, 108.5, 109)]).concat(quiet(40).map((b,i) => ({...b,time:(63+i)*3600})));
  const r = S.optimise(B, spec(), [{ key: 'targetR', values: [1, 2, 3] }, { key: 'stopK', values: [1, 1.5] }], 'mean');
  assert.equal(r.tried, 6); assert.equal(r.ran, 6); assert.equal(r.rows.length, 6);
  for (let k = 1; k < r.rows.length; k++) assert.ok(r.rows[k - 1].mean >= r.rows[k].mean, 'sorted by the mean, best first');
  assert.ok(!('oosMean' in r.rows[0])); assert.match(r.words[0], /by chance/);
});
test('optimise: a grid over the limit is refused, and an empty choice is said in words', () => {
  const B = quiet().concat([bar(60, 100, 103, 100, 102.5), bar(61, 102.5, 110, 102, 109), bar(62, 109, 109.5, 108.5, 109)]);
  const big = Array.from({ length: 20 }, (_, i) => i + 1);
  const r = S.optimise(B, spec(), [{ key: 'targetR', values: big }, { key: 'stopK', values: big }]);
  assert.match(r.error, /more than 200/); assert.equal(r.rows.length, 0);
  assert.match(S.optimise(B, spec(), []).error, /Choose at least one setting/);
});
test('optimise: the rank changes the order, and a parameter of the rule can be varied', () => {
  const B = quiet().concat([bar(60, 100, 103, 100, 102.5), bar(61, 102.5, 110, 102, 109), bar(62, 109, 109.5, 108.5, 109)]).concat(quiet(40).map((b,i) => ({...b,time:(63+i)*3600})));
  const a = S.optimise(B, spec(), [{ key: 'p.n', values: [3, 5, 8] }], 'dd'), b = S.optimise(B, spec(), [{ key: 'p.n', values: [3, 5, 8] }], 'pf');
  assert.equal(a.rows.length, 3); assert.equal(b.rows.length, 3); assert.ok(a.rows[0].over['p.n'] != null);
  assert.ok(a.rows.every((x, k, all) => k === 0 || -(all[k - 1].maxDD ?? Infinity) >= -(x.maxDD ?? Infinity)), 'the smallest fall first');
});

// reports (21 Dec 2026, round 3): the summary agrees with the trades, the running equity ends where the account says, the cost is what came off
// each trade, and the HTML report escapes every name and carries no script
test('report: the summary agrees with the trades; the running equity ends at the account’s end; costs are what came off each trade', () => {
  const B = quiet().concat([bar(60, 100, 103, 100, 102.5), bar(61, 102.5, 110, 102, 109), bar(62, 109, 109.5, 108.5, 109)]);
  const r = S.run(B, spec({ startBal: 10000, riskPct: 1, slipPct: 1, spreadPts: 0.2 }));
  const rep = S.report(r, { name: 'Test' }); const T = r.trades;
  assert.equal(rep.summary.trades, T.length); assert.equal(rep.rows.length, T.length);
  assert.ok(Math.abs(rep.summary.netR - T.reduce((a, t) => a + t.R, 0)) < 1e-9);
  assert.ok(Math.abs(rep.summary.grossR - T.reduce((a, t) => a + t.gross, 0)) < 1e-9);
  assert.ok(Math.abs(rep.summary.costR - T.reduce((a, t) => a + t.costR, 0)) < 1e-9 && rep.summary.costR > 0, 'the costs are summed and positive');
  assert.ok(Math.abs(rep.summary.endEquity - (10000 + T.reduce((a, t) => a + t.money, 0))) < 1e-6, 'the running equity ends where the trades put it');
  assert.equal(S.report({ error: 'x' }).error, 'x');
});
test('reportHtml: a standalone page; names and notes are escaped; no script and no network', () => {
  const B = quiet().concat([bar(60, 100, 103, 100, 102.5), bar(61, 102.5, 110, 102, 109), bar(62, 109, 109.5, 108.5, 109)]);
  const r = S.run(B, spec({ startBal: 10000 }));
  const html = S.reportHtml(S.report(r, { name: '<img src=x onerror=alert(1)>' }), 'Report <script>x</script>');
  assert.match(html, /^<!doctype html>/); assert.doesNotMatch(html, /<script|<img/i); assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(html, /https?:\/\//, 'no link out'); assert.match(html, /Summary/); assert.match(html, /Trades/);
});

// longer history (21 Dec 2026, item 1): the page asks for older windows of at most 5,000 candles and merges them
test('olderWindow: the window ends just before the oldest candle held and spans 5,000 candles of the timeframe', () => {
  const w = S.olderWindow(1_700_000_000, 3600);
  assert.equal(w.to, 1_700_000_000 - 1); assert.equal(w.to - w.from, 4999 * 3600);
  assert.ok(S.olderWindow(100, 3600).from >= 1, 'never before the epoch');
  assert.equal(S.SINCE_2020, Date.UTC(2020, 0, 1) / 1000); assert.equal(S.TF_SEC['1h'], 3600);
});
test('mergeBars: pages become one oldest-first list with no candle twice and no broken candle', () => {
  const b = (t) => ({ time: t, open: 1, high: 1, low: 1, close: 1 });
  const m = S.mergeBars([[b(5), b(6), b(7)], [b(1), b(2), b(5)], [{ time: 3, open: NaN, close: 1 }]]);
  assert.deepEqual(m.map((x) => x.time), [1, 2, 5, 6, 7]);
});

// order types and stop management (21 Dec 2026, item 3): limit and stop entries fill at their price or a better open, an unfilled order is
// counted; break-even and the trail only ever move the stop toward the price; a partial close books its share at its R
const up = () => quiet().concat([bar(60, 100, 103, 100, 102.5)]);   // the breakout signal closes at 102.5 (ATR about 1)
test('a limit entry fills at its price below the signal close; one never reached is counted, not traded', () => {
  const B = up().concat([bar(61, 102.4, 102.6, 101.8, 102.2), bar(62, 102.2, 110, 102.1, 109), bar(63, 109, 109.5, 108.5, 109)]);
  const r = S.run(B, spec({ entryType: 'limit', entryK: 0.5, entryWait: 3 })); const t = r.trades[0];
  assert.ok(t, 'filled'); assert.equal(t.entryType, 'limit'); assert.ok(t.entry < 102.5, 'below the signal close');
  assert.ok(t.stop < t.entry, 'the stop is set from the fill');
  const miss = S.run(up().concat([bar(61, 103, 106, 102.9, 105), bar(62, 105, 107, 104.9, 106), bar(63, 106, 108, 105.9, 107)]), spec({ entryType: 'limit', entryK: 0.5, entryWait: 3 }));
  assert.equal(miss.trades.length, 0); assert.ok(miss.unfilled >= 1);
});
test('a stop entry fills on the way through its price, at the price or the open beyond it', () => {
  const B = up().concat([bar(61, 102.5, 103.5, 102.4, 103.4), bar(62, 103.4, 110, 103.3, 109), bar(63, 109, 109.5, 108.5, 109)]);
  const t = S.run(B, spec({ entryType: 'stop', entryK: 0.5, entryWait: 3 })).trades[0];
  assert.ok(t && t.entry > 102.5, 'above the signal close');
});
test('break-even: after the price reaches the set R the stop sits at the entry, and a return there ends the trade at about 0 R', () => {
  const B = up().concat([bar(61, 102.5, 104.3, 102.4, 104), bar(62, 104, 104.1, 102.0, 102.2), bar(63, 102.2, 102.5, 101.5, 102)]);
  const t = S.run(B, spec({ beR: 1, targetR: 5 })).trades[0];
  assert.equal(t.why, 'breakeven'); assert.ok(Math.abs(t.gross) < 1e-9, 'out at the entry'); assert.equal(t.finalStop, t.entry);
});
test('the trail only tightens: the final stop is never further from the price than the first stop', () => {
  const B = up().concat([bar(61, 102.5, 104, 102.4, 103.8), bar(62, 103.8, 106, 103.7, 105.8), bar(63, 105.8, 105.9, 103, 103.2), bar(64, 103.2, 103.3, 100, 100.5)]);
  const t = S.run(B, spec({ trailK: 1, targetR: 10 })).trades[0];
  assert.equal(t.why, 'trail'); assert.ok(t.finalStop > t.stop, 'tightened'); assert.ok(t.gross > 0, 'the trail kept part of the move');
});
test('a partial close books its share at its R; the rest goes to the exit', () => {
  const B = up().concat([bar(61, 102.5, 104.5, 102.4, 104), bar(62, 104, 104.1, 100, 100.2), bar(63, 100.2, 100.5, 99.5, 100)]);
  const t = S.run(B, spec({ partialR: 1, partialPct: 50, targetR: 5 })).trades[0];
  assert.equal(t.partial, true); assert.equal(t.why, 'stop'); assert.ok(Math.abs(t.gross - (0.5 * 1 + 0.5 * -1)) < 1e-9, 'half at +1 R, half at the stop');
});
test('a limit order is not credited with the high its candle made before it filled: no partial, break-even or trail from it', () => {
  // the candle opens at 102.4, runs to 104.5, falls to the limit and closes at 102: the high came before the fill or it did not, nobody knows
  const B = up().concat([bar(61, 102.4, 104.5, 101.8, 102), bar(62, 102, 102.1, 99, 99.2), bar(63, 99.2, 99.5, 98.5, 99)]), lim = { entryType: 'limit', entryK: 0.5, entryWait: 3, targetR: 5 };
  const p = S.run(B, spec({ ...lim, partialR: 1, partialPct: 50 })).trades[0]; assert.equal(p.partial, false); assert.ok(Math.abs(p.gross + 1) < 1e-9, 'the whole trade lost 1 R');
  assert.equal(S.run(B, spec({ ...lim, beR: 1 })).trades[0].why, 'stop'); const tr = S.run(B, spec({ ...lim, trailK: 0.8, stopK: 1 })).trades[0];
  assert.ok(Math.abs(tr.gross - ((102 - tr.entry) / (tr.entry - tr.stop) - 0.8)) < 1e-9, 'the trail starts from the close at 102, not from the high at 104.5');
  // the close comes after the fill, so a candle that closes beyond the level does count
  const C = up().concat([bar(61, 102.4, 104.5, 101.8, 104.2), bar(62, 104.2, 104.3, 99, 99.2), bar(63, 99.2, 99.5, 98.5, 99)]);
  assert.equal(S.run(C, spec({ ...lim, partialR: 1, partialPct: 50 })).trades[0].partial, true); assert.equal(S.run(C, spec({ ...lim, beR: 1 })).trades[0].why, 'breakeven');
});
test('every trade still has a stop and a stop never moves away from the price, whatever the settings', () => {
  const B = quiet(80).concat(Array.from({ length: 200 }, (_, i) => { const c = 100 + Math.sin(i / 5) * 6; return bar(80 + i, c, c + 1.5, c - 1.5, c + Math.cos(i) * 0.5); }));
  for (const o of [{}, { trailK: 0.8 }, { beR: 0.5 }, { partialR: 1, partialPct: 30 }, { entryType: 'limit' }, { entryType: 'stop' }]) {
    const r = S.run(B, spec({ rule: 'cross', p: { fast: 5, slow: 12 }, ...o }));
    for (const t of r.trades) { assert.ok(t.stop != null && Number.isFinite(t.stop)); assert.ok(t.dir > 0 ? t.finalStop >= t.stop : t.finalStop <= t.stop, JSON.stringify(o)); }
  }
});

// broker costs (21 Dec 2026, item 9): financing per night held, and the broker's stop-out
test('financing: a yearly rate on the position value for each night held; a negative rate is a credit; none on a same-day trade', () => {
  const day = (t, o, h, l, c) => ({ time: t * 86400, open: o, high: h, low: l, close: c });
  const B = Array.from({ length: 60 }, (_, i) => day(i, 100, 100.5, 99.5, 100)).concat([day(60, 100, 103, 100, 102.5), day(61, 102.5, 103, 102, 102.8), day(62, 102.8, 103, 102.5, 102.9), day(63, 102.9, 110, 102.8, 109)]);
  const base = S.run(B, spec()).trades[0], fin = S.run(B, spec({ swapLong: 36.5 })).trades[0], cr = S.run(B, spec({ swapLong: -36.5 })).trades[0];
  assert.ok(fin.nights >= 1); const risk = base.entry - base.stop;
  assert.ok(Math.abs((base.R - fin.R) - 0.001 * fin.nights * fin.entry / risk) < 1e-9, '36.5 % a year is 0.1 % a night');
  assert.ok(cr.R > base.R, 'a credit adds');
  const hourly = S.run(quiet().concat([bar(60, 100, 103, 100, 102.5), bar(61, 102.5, 110, 102, 109), bar(62, 109, 109.5, 108.5, 109)]), spec({ swapLong: 50 })).trades[0];
  assert.equal(hourly.nights, 0); assert.equal(hourly.finR, 0);
});
test('stop-out: with a big risk share and low leverage the broker closes the trade before the stop; otherwise the stop decides', () => {
  const B = quiet().concat([bar(60, 100, 103, 100, 102.5), bar(61, 102.5, 102.6, 90, 91), bar(62, 91, 92, 90, 91)]);
  const so = S.run(B, spec({ riskPct: 5, leverage: 3, startBal: 300, stopOutPct: 100 })).trades[0];   // the margin is 299 of 300
  const plain = S.run(B, spec({ riskPct: 1, leverage: 30, stopOutPct: 50 })).trades[0];
  assert.equal(plain.why, 'stop');
  if (so) { assert.equal(so.why, 'stopout'); assert.ok(so.exit > so.stop, 'closed before the stop, nearer the price'); }
  else assert.fail('the stop-out case should still open (its margin fits)');
});

// optimisation, item 5: more settings, three at once, and the t a result needs once many were tried (Bonferroni)
test('the t needed grows with the number tried: 1.96 for one, about 3.02 for 20, about 3.66 for 200', () => {
  assert.ok(Math.abs(S.tNeeded(1) - 1.96) < 0.01); assert.ok(Math.abs(S.tNeeded(20) - 3.023) < 0.01); assert.ok(Math.abs(S.tNeeded(200) - 3.662) < 0.01);
  assert.ok(Math.abs(S.zq(0.975) - 1.95996) < 1e-4) ;
});
test('optimise takes the new settings and at most three of them; each row says whether it clears the corrected bar', () => {
  const B = quiet(80).concat(Array.from({ length: 400 }, (_, i) => { const c = 100 + Math.sin(i / 9) * 6; return bar(80 + i, c, c + 1.5, c - 1.5, c + Math.cos(i) * 0.5); }));
  const r = S.optimise(B, spec({ rule: 'cross', p: { fast: 5, slow: 12 } }), [{ key: 'trailK', values: [0, 1] }, { key: 'beR', values: [0, 1] }, { key: 'entryK', values: [0.2, 0.5] }, { key: 'partialPct', values: [0, 50] }]);
  assert.equal(r.tried, 8, 'only the first three settings'); assert.ok(r.tCrit > 2.4);
  assert.ok(r.rows.every((x) => typeof x.clears === 'boolean')); assert.equal(r.words.length, 2); assert.match(r.words[1], /t above/);
});

// reports, item 6: by month and by session, the equity curve in the file, and a CSV of it all
test('report: the months and the sessions add up to the whole, and the file draws the account curve with no script', () => {
  const B = quiet(80).concat(Array.from({ length: 600 }, (_, i) => { const c = 100 + Math.sin(i / 9) * 6; return bar(80 + i, c, c + 1.5, c - 1.5, c + Math.cos(i) * 0.5); }));
  const r = S.run(B, spec({ rule: 'cross', p: { fast: 5, slow: 12 } })), rep = S.report(r);
  const sumN = (L) => L.reduce((a, g) => a + g.n, 0), sumR = (L) => L.reduce((a, g) => a + g.netR, 0);
  assert.ok(r.trades.length > 3); assert.equal(sumN(rep.months), r.trades.length); assert.equal(sumN(rep.sessions), r.trades.length);
  assert.ok(Math.abs(sumR(rep.months) - rep.summary.netR) < 1e-9); assert.deepEqual(rep.sessions.map((g) => g.key), ['Asia', 'London', 'New York', 'Late']);
  const html = S.reportHtml(rep, 'x'); assert.match(html, /<polyline/); assert.match(html, /By month/); assert.match(html, /By session/); assert.doesNotMatch(html, /<script/i);
});
test('reportCsv: the summary, the months and the trades, with commas and quotes in a reading kept whole', () => {
  const B = quiet().concat([bar(60, 100, 103, 100, 102.5), bar(61, 102.5, 110, 102, 109), bar(62, 109, 109.5, 108.5, 109)]);
  const r = S.run(B, spec()); r.trades[0].read = 'a, "b"'; const csv = S.reportCsv(S.report(r));
  assert.match(csv, /^measure,value\n/); assert.match(csv, /\nmonth,trades,won,net R,money\n/); assert.match(csv, /"a, ""b"""/);
  assert.equal(csv.split('\n').filter((l) => /^\d+,(Buy|Sell),/.test(l)).length, r.trades.length);
});

// several markets, item 7: the book is every market's trades in the order they closed, and a failed market is listed, not dropped silently
test('portfolio: every market’s trades in one book, its stats over all of them, and a market without a result listed with its reason', () => {
  const mk = (amp) => quiet(80).concat(Array.from({ length: 300 }, (_, i) => { const c = 100 + Math.sin(i / 9) * amp; return bar(80 + i, c, c + 1.5, c - 1.5, c + Math.cos(i) * 0.5); }));
  const sp = spec({ rule: 'cross', p: { fast: 5, slow: 12 } }), a = S.run(mk(6), sp), b = S.run(mk(3), sp);
  const pf = S.portfolio([{ market: 'A', run: a }, { market: 'B', run: b }, { market: 'C', run: S.run([], sp) }], sp);
  assert.equal(pf.all.n, a.trades.length + b.trades.length); assert.equal(pf.per.length, 3); assert.ok(pf.per[2].error);
  assert.ok(pf.trades.every((t, k, L) => k === 0 || L[k - 1].t1 <= t.t1), 'in the order they closed');
  assert.ok(Math.abs(pf.all.total - (a.stats.total + b.stats.total)) < 1e-9); assert.match(pf.words[0], /of 2 markets/);
});

test('grid ignores changed holdout prices and drops unresolved training trades', () => {
  const B = quiet(100);
  B[68] = bar(68,100,103,100,102.5);
  B[69] = bar(69,102.5,102.6,102.4,102.5);
  const grid = () => S.optimise(B, spec({oos:30, stopK:2}), [{key:'targetR',values:[1,2]}]);
  const first = grid();
  assert.equal(first.rows[0].excluded, 1);
  assert.equal(first.rows[0].n, 0);
  B[70] = bar(70,103,115,100,114);
  assert.deepEqual(grid(), first);
  assert.match(S.optimise(quiet(65),spec({oos:30}),[{key:'stopK',values:[1]}]).error,/training/);
});

test('a trade that straddles the cut is in neither part, and is counted', () => {
  const B = Array.from({ length: 100 }, (_, i) => ({ time: i * 60, open: 100, high: 100.5, low: 99.5, close: 100 }));
  const g = B.map((_, i) => Number(i === 68)); B[70].high = 104;
  const r = S.run(B, { rule: 'signals', riskPct: 0.25 }, g);
  assert.equal(r.cut, 70); assert.equal(r.trades[0].i, 69); assert.equal(r.trades[0].j, 70);
  assert.equal(r.inSample.n, 0, 'the 1.95 R closed on a later candle is not an earlier-part result'); assert.equal(r.inSample.total, 0);
  assert.equal(r.outSample.n, 0); assert.equal(r.straddle, 1);
});
test('optimisation ranks on the earlier candles only: changing every later candle leaves the ranking and its figures unchanged', () => {
  const mk = (later) => quiet(80).concat(Array.from({ length: 400 }, (_, i) => { const c = 100 + Math.sin(i / 9) * 6 + (i >= 256 ? later(i) : 0); return bar(80 + i, c, c + 1.5, c - 1.5, c + Math.cos(i) * 0.5); }));
  const ax = [{ key: 'targetR', values: [1, 2, 3] }, { key: 'stopK', values: [1, 1.5, 2] }], sp = spec({ rule: 'cross', p: { fast: 5, slow: 12 }, oos: 30 });
  const a = S.optimise(mk(() => 0), sp, ax), b = S.optimise(mk((i) => (i % 3) * 7 - 5), sp, ax);   // 480 candles, cut at 336: candles from 336 on differ
  const key = (r) => r.rows.map((x) => JSON.stringify([x.over, x.n, x.mean, x.total])).join('|');
  assert.equal(key(a), key(b), 'same rows, same order, same earlier-part figures');
  assert.deepEqual(a.rows,b.rows,'the grid never exposes the final candles');
});

// A completed, deliberately wide M15 engulf supplies the target; the later
// M5 and M1 candles only confirm the entry. Mirror prices to exercise shorts.
function sequenceCandles(dir=1) {
  const B=Array.from({length:100},(_,i)=>({time:i*60,open:100,high:100.5,low:99.5,close:100}));
  const candles=[
    [14,100,101,97,98], [15,97,98,96,98], [16,100,110,99,100], [29,102,104,101,103],
    [30,103,104,99,100], [34,100,101,98,99], [35,98,100,97,99], [39,103,105,102,104],
    [40,102,105,101,104], [41,105,106,100,101], [42,103,108,102,107], [43,107,110.2,106.9,110],
  ];
  for (const [i,open,high,low,close] of candles) Object.assign(B[i],{open,high,low,close});
  return dir===1 ? B : B.map(b=>({...b,open:200-b.open,close:200-b.close,high:200-b.low,low:200-b.high}));
}
const m15Spec={rule:'sequence',targetMode:'m15-extreme',riskPct:0.25,costPct:0};
test('optional original M15 high and low targets are mirrored; the ATR stop and 0.25% sizing are retained',()=>{
  for (const dir of [1,-1]) {
    const B=sequenceCandles(dir), r=S.run(B,{...m15Spec,partialR:0.75,partialPct:50}), [t]=r.trades;
    assert.equal(r.spec.targetMode,'m15-extreme'); assert.equal(r.skippedTarget,0);
    assert.deepEqual([t.i,t.dir,t.stop<t.entry,t.exit,t.target,t.why,t.partial],[43,dir,dir===1,100+10*dir,100+10*dir,'target',false]);
    assert.ok(Math.abs(t.units*Math.abs(t.entry-t.stop)-25)<1e-9);
    const plain=S.run(B,{...m15Spec,targetMode:undefined});
    assert.notEqual(plain.trades[0].target,t.target);
  }
  assert.equal(S.cleanSpec({...m15Spec,rule:'donch'}).targetMode,undefined);
  assert.match(S.run(sequenceCandles(),{...m15Spec,entryType:'limit'}).error,/market entry/);
});
test('M15 extreme target skips when the next entry gaps through it, opens exactly at it, or is missing',()=>{
  for (const open of [110,111]) {
    const B=sequenceCandles(); Object.assign(B[43],{open,high:111,low:106,close:110});
    const r=S.run(B,m15Spec); assert.equal(r.trades.length,0); assert.equal(r.skippedTarget,1);
  }
  const missing=sequenceCandles(); missing.splice(43,1);
  const r=S.run(missing,m15Spec); assert.equal(r.trades.length,0); assert.equal(r.skippedTarget,1);
});
test('M15 extreme M1 optimisation does not read the reserved period or vary an unused fixed R target',()=>{
  const B=sequenceCandles(), axes=[{key:'stopK',values:[1,1.5]}];
  const base=S.optimise(B,m15Spec,axes);
  assert.equal(base.tried,2); assert.equal(base.rows[0].n,1);
  const altered=B.map((b,i)=>i<70 ? b : {...b,open:200,close:200,high:201,low:199});
  assert.deepEqual(S.optimise(altered,m15Spec,axes),base);
  assert.match(S.optimise(B,m15Spec,[{key:'targetR',values:[1,2]}]).error,/does not vary/);
});

test('quote replay judges target against the actual fill, not the bid-candle open',()=>{
  const B=sequenceCandles();
  const quotes=B.map(b=>[{time:b.time,bid:b.open,ask:b.open+3}]);
  const r=S.run(B,m15Spec,undefined,quotes);
  assert.equal(r.quoteMode,true); assert.equal(r.trades.length,0); assert.equal(r.skippedTarget,1);
});
test('M15 extreme walk-forward keeps the same selected settings when the reserved tail changes',()=>{
  const B=Array.from({length:72},(_,i)=>sequenceCandles().slice(0,90).map(b=>({...b,time:b.time+5400*i}))).flat();
  const options={...m15Spec,targetR:7};
  const base=S.walkForward(B,options);
  assert.equal(base.folds.length,3);
  assert.ok(base.folds.every(f=>f.pick?.targetR===7),'the unused fixed-R value is not swept');
  const altered=B.map((b,i)=>i<base.cut ? b : {...b,open:200,close:200,high:201,low:199});
  assert.deepEqual(S.walkForward(altered,options),base);
});

test('rolling bands agree with the direct population-variance reference, including high-offset prices',()=>{
 for(const n of [1,2,14,200]){
  for(const base of [100,1e9]){
   const prices=Array.from({length:3000},(_,i)=>base+Math.sin(i*.07)*.03+i*.00001);
   const a=S.bands(prices,n,2),m=S.sma(prices,n);
   for(let i=n-1;i<prices.length;i++){
    const sd=Math.sqrt(prices.slice(i-n+1,i+1).reduce((x,v)=>x+(v-m[i])**2,0)/n);
    assert.ok(Math.abs(a.up[i]-(m[i]+2*sd))<=Math.max(1e-8,base*1e-14));
    assert.ok(Math.abs(a.dn[i]-(m[i]-2*sd))<=Math.max(1e-8,base*1e-14));
   }
  }
 }
});
test('block bootstrap varies return, is deterministic, bounded, and handles one-sided samples',()=>{
 const R=Array.from({length:40},(_,i)=>i%3===0?-1:2),a=S.bootstrapRisk(R,500,5,7);
 assert.deepEqual(a,S.bootstrapRisk(R,500,5,7));
 assert.ok(a.totalP05<a.totalP95&&a.lossFraction>=0&&a.lossFraction<=1);
 assert.equal(S.bootstrapRisk(Array(20).fill(1),100,5).lossFraction,0);
 assert.equal(S.bootstrapRisk(Array(20).fill(-1),100,5).ddP95,20);
 assert.equal(S.bootstrapRisk([1,-1]),null);
 assert.throws(()=>S.bootstrapRisk(R,2001,5),/out of bounds/);
});

test('parallel grid partitions preserve sequential rankings and global multiple-testing penalty',()=>{
 const B=Array.from({length:900},(_,i)=>{const c=100+Math.sin(i/9)*5+i*.001;return bar(i,c,c+.5,c-.5,c);});
 const settings=spec({rule:'cross',p:{fast:4,slow:15}}),axes=[{key:'stopK',values:[1,1.5,2,2.5,3]},{key:'targetR',values:[1,2,3]}];
 for(const rank of ['mean','total','pf','dd']){
  const single=S.optimise(B,settings,axes,rank);
  const jobs=S.splitGrid(axes,4);
  const merged=S.mergeGrid(jobs.map(a=>S.optimise(B,settings,a,rank)),settings,rank);
  assert.deepEqual(merged,single);
 }
});

test('Python optimisation evaluates independent variants concurrently and preserves rankings',async()=>{const B=quiet(200),settings=spec({rule:'signals'}),axes=[{key:'p.speed',values:[1,2,3,4]}],code='speed = 1 # @input';let active=0,peak=0;const evaluate=async(src,bars)=>{active++;peak=Math.max(peak,active);await Promise.resolve();active--;return bars.map((_,i)=>i%20===0?1:0);};const parallel=await S.optimisePython(B,settings,axes,'mean',code,evaluate,()=>true,2);assert.equal(peak,2);const serial=await S.optimisePython(B,settings,axes,'mean',code,evaluate);assert.deepEqual(parallel,serial);});

test('yearly figures: a Sunday evening is part of Monday, and a market open at weekends has 365 days (23 Dec 2026)', async () => {
  const { createRequire } = await import('node:module'), T = createRequire(import.meta.url)('../assets/cp-strategy.js'), t0 = Date.UTC(2026, 5, 1) / 1000;   // a Monday
  const bars = (skip) => { const B = []; for (let h = 0; h < 28 * 24; h++) { const time = t0 + h * 3600, d = new Date(time * 1000); if (!skip || !(d.getUTCDay() === 6 || (d.getUTCDay() === 0 && d.getUTCHours() < 22))) B.push({ time, close: 1 }); } return B; };
  const fx = bars(true), sun = fx.findIndex((b) => new Date(b.time * 1000).getUTCDay() === 0), r = T.dayReturns(fx, [{ x: 0, acc: 0 }, { x: sun, acc: 0.1 }, { x: fx.length - 1, acc: 0.1 }]);
  assert.equal(r.year, 252); assert.equal(r.rets.length, 20);   // twenty weekdays, and the last Sunday evening, which is the Monday after
  assert.deepEqual(r.rets.map((x, i) => (x ? [i, +x.toFixed(4)] : null)).filter(Boolean), [[4, 0.1]]);
  const c = T.dayReturns(bars(false), [{ x: 0, acc: 0 }]); assert.equal(c.year, 365); assert.equal(c.rets.length, 27);
});
