'use strict';
// The writing styles that stopped published scripts most often (25 Dec 2026), each in a few lines of our own.
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../assets/ms-script.js'),H=require('../assets/astraea-htf.js');
const B=Array.from({length:300},(_,i)=>{const c=100+10*Math.sin(i/9)+i/50,o=100+10*Math.sin((i-1)/9)+(i-1)/50;return {time:Date.UTC(2024,0,1)/1000+i*3600,open:o,high:Math.max(o,c)+1,low:Math.min(o,c)-1,close:c,volume:10+i%7};});
const run=(code,opts={})=>H.runScript(code,B,M,3600,{}, {scriptFirst:true,executionModel:'tradingview-ohlc',market:'btcusd',mintick:.01,...opts});
const lasts=(body,opts,v=5)=>run(`//@version=${v}\nindicator("t")\n${body}`,opts).plots.map(p=>p.v.at(-1));

test('a row of stars after // is a comment, not the start of a block to skip',()=>{
  assert.deepEqual(lasts('//*****************\nplot(3)\n//****\nplot(4)'),[3,4]);
  const v=lasts('import a/Lib/1 as l\nplot(l.two())',{librarySources:{'a/Lib/1':'//@version=5\nlibrary("Lib")\n//****** Private ******\nexport two() => 2'}});assert.deepEqual(v,[2]);
});
test('type as a name, typed loop counters, +1 as a switch answer',()=>{
  assert.deepEqual(lasts('type = 2\nt = 0\nfor int i = 1 to 3\n    t += i\nx = switch\n    close < 0 => -1\n    => +1\nplot(type)\nplot(t)\nplot(x)'),[2,6,1]);
});
test('switch branches that end with a comma',()=>{
  assert.deepEqual(lasts('k = "B"\nx = switch k\n    "A" => 1,\n    "B" => 2,\n    => 3\nplot(x)'),[2]);
});
test('methods: on a literal, on a colour, on na, called as a function, and of a built-in name',()=>{
  assert.deepEqual(lasts('method twice(float x) => x * 2\nplot((3).twice())\nplot(twice(4.0))'),[6,8]);
  assert.deepEqual(lasts('method solid(color c) => color.t(c) == 0 ? 1 : 0\ncolor tone = color.new(color.red, 0)\nplot(tone.solid())'),[1]);
  assert.deepEqual(lasts('method known(float x) => na(x) ? 0 : 1\nfloat level = na\nplot(level.known())'),[0]);
  assert.deepEqual(lasts('method get(map<string, float> m, string k) => m.get(k)\nm = map.new<string, float>()\nm.put("a", 7)\nplot(m.get("a"))'),[7]);
});
test('a function may end in [a, b] = other()',()=>{
  assert.deepEqual(lasts('g() => [1, 2]\nf() =>\n    x = 0\n    [a, b] = g()\n[c, d] = f()\nplot(c)\nplot(d)'),[1,2]);
});
test('whole numbers where a fraction or a number stands for a bool',()=>{
  assert.deepEqual(lasts('f(int n, bool on) => on ? n : 0\nplot(f(7 / 2.0, 1))'),[3]);
});
test('sessions as scripts write them; free text gives na and a note',()=>{
  const at=(s,tf='timeframe.period')=>lasts(`plot(na(time(${tf}, "${s}")) ? 0 : 1)`)[0];
  assert.equal(at('0000-2400:1234567'),1);assert.equal(at('0000 - 0000:1234567'),1);assert.equal(at(':1234567'),1);assert.equal(at('0000-0000:1234567','"W"'),1);
  const r=run('//@version=5\nindicator("t")\nplot(na(time(timeframe.period, "Top Right")) ? 0 : 1)');assert.equal(r.plots[0].v.at(-1),0);assert.ok(r.notes.some(n=>n.includes('is not a session')));
});
test('a length of 0 or na reads na; a length beyond the candles does not stop the script',()=>{
  const v=lasts('plot(ta.sma(close, 0))\nplot(ta.highest(high, 9000))\nplot(ta.sma(close, 3))');assert.equal(v[0],null);assert.ok(v[2]>0);
});
test('a bare name in a symbol input splits at the colon like EXCHANGE:NAME',()=>{
  const r=run('//@version=5\nindicator("t")\ns = input.symbol("TSLA")\nif barstate.islast\n    label.new(bar_index, close, array.get(str.split(s, ":"), 1))');
  assert.equal(r.drawings[0].text,'TSLA');
});
test('crypto candles say they are Kraken’s',()=>{
  const s=H.syminfoOf('btc');assert.equal(s.tickerid,'KRAKEN:BTCUSD');assert.equal(s.type,'crypto');assert.equal(s.basecurrency,'BTC');
});
test('company figures of version 4 are na and named',()=>{
  const r=run('//@version=4\nstudy("t")\nplot(financial(syminfo.tickerid, "EPS_DILUTED", "FQ"))\nplot(1)');assert.equal(r.plots[0].v.at(-1),null);assert.ok(r.notes.some(n=>/financial/.test(n)));
});
test('version 4 entries with 1 or true as the direction, sizes and fees as text',()=>{
  const r=run('//@version=4\nstrategy("t", commission_type="percent", commission_value=0.1, initial_capital=0)\nstrategy.entry("L", 1, when=bar_index == 20)\nstrategy.close("L", when=bar_index == 40)');
  assert.equal(r.strategy.trades.length,1);assert.ok(r.notes.some(n=>n.includes('capital of 0')));
});
test('a weekly script with as many plots as weeks keeps its plots',()=>{
  const r=run('//@version=5\nindicator("t", timeframe="D")\n'+Array.from({length:12},(_,i)=>`plot(close + ${i})`).join('\n'));assert.equal(r.plots.length,12);assert.ok(r.plots.every(p=>p&&p.v.length===B.length));
  const few=B.slice(0,72);const q=H.runScript('//@version=5\nindicator("t", timeframe="D")\nplot(close)\nplot(open)\nplot(high)',few,M,3600,{}, {scriptFirst:true,market:'btcusd'});assert.ok(q.plots.every(p=>p&&p.v.length===72));
});
test('the added library functions',()=>{
  const v=lasts('import jdehorty/MLExtensions/2 as ml\nimport PineCoders/VisibleChart/3 as c\nimport PineCoders/ConditionalAverages/1 as pc\nplot(ml.regime_filter(ohlc4, -0.1, false) ? 1 : 0)\nplot(pc.totalForTimeWhen(1.0, 36000000))\nplot(c.leftBarIndex())\nplot(ml.regime_filter(ohlc4, 1e9, true) ? 1 : 0)');
  assert.deepEqual(v,[1,10,0,0]);
});
test('still refused: a direction that is not one, text that is not Pine',()=>{
  assert.throws(()=>run('//@version=5\nstrategy("t")\nstrategy.entry("L", "up")'),/strategy\.long/);
  assert.throws(()=>run('//@version=5\nindicator("t")\nplot(ta.nothing(close))'),/not supported|Unknown/);
});
