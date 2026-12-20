'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), vm=require('node:vm');
const engine=require('../assets/ms-script.js'),{compile}=require('../assets/cp-pine-export.js');
const bars=[10,11,14,10,12,8,18,22].map((close,i)=>({time:1700000000000+60000*i,open:close,high:close+1,low:close-1,close,volume:100+i}));
const compilePine=(body,version=6,header='indicator("Export")')=>compile('//@version='+version+'\n'+header+'\n'+body,engine);
const nan=x=>x==null?NaN:x;
const fixtures={
  get:(a,i,k)=>a[i-k]??NaN,
  ta:{
    change:(a,i)=>a[i]-a[i-1],
    sma:(a,n,i)=>nan(engine.M.sma(a.slice(0,i+1),n)[i]),
    ema:(a,n,i)=>a.slice(1,i+1).reduce((v,x)=>x*(2/(n+1))+v*(1-2/(n+1)),a[0]),
    rsi:(a,n,i)=>nan(engine.M.rsi(a.slice(0,i+1),n)[i])
  },
  time:(f,i)=>{assert.equal(f,'D');return Math.floor(bars[i].time/86400000)*86400000;},
  str:{tostring:(x,format)=>format==='0.0'?x.toFixed(1):String(x)}
};
function run(code,inputs){
  const plots=[],lines=[],labels=[],limits=[];
  const draw={plot:(...a)=>plots.push(a),line:{new:(...a)=>lines.push(a)},label:{new:(...a)=>labels.push(a)},setLimits:(...a)=>limits.push(a),export:()=>({plots,lines,labels})};
  const context=vm.createContext({bars,inputs,helpers:fixtures,draw});
  new vm.Script(code).runInContext(context,{timeout:500});
  const result=new vm.Script('runIndicator(bars, inputs, helpers, draw)').runInContext(context,{timeout:500});
  assert.deepEqual(Object.keys(result),['plots','lines','labels']);
  assert.deepEqual(Object.keys(context).sort(),['bars','draw','helpers','inputs','runIndicator']);
  return {...result,limits};
}
test('v5 and v6 emit one runIndicator declaration; documented division and floored modulo',()=>{
  for(const version of [5,6]){
    const code=compilePine('plot(5 / 2, "Divide")\nplot(-3 % 2, "Modulo")',version);
    assert.match(code,/^function runIndicator\(bars, inputs, helpers, draw\) \{/);
    const {plots}=run(code);
    assert.deepEqual(plots.slice(0,2).map(p=>p[2]),[version===5?2:2.5,1]);
  }
});
test('OHLCV input overrides and helper outputs agree bar by bar with the Pine runtime',()=>{
  const src='//@version=6\nindicator("Math")\nlen = input.int(3, "Period", minval=2)\nx = ta.sma(close, len)\ny = ta.ema(close, len)\nz = ta.rsi(close, len)\nplot(x, "SMA")\nplot(y, "EMA")\nplot(z, "RSI")\nplot(ta.change(close), "Change")';
  for (const input of [undefined,{len:2},{Period:2}]){
    const {plots}=run(compile(src,engine),input);
    const original=engine.run('pine',src,bars.map(b=>({...b,time:b.time/1000})),{inputs:input?{Period:2}:{}});
    for(const p of original.plots)assert.deepEqual(plots.filter(q=>q[0]===p.title).map(q=>q[2]),p.v.map(nan));
  }
  assert.throws(()=>run(compile(src,engine),{len:0}),/Invalid input/);
});
test('persistent var and varip, :=, safe lookback, and local Pine formula',()=>{
  const result=run(compilePine('shift(v) => v * 2\nvar float chosen = na\nvarip int hits = 0\nif close > open[1]\n    chosen := shift(high[1])\n    hits := hits + 1\nplot(chosen, "Held")\nplot(hits, "Count")\nplot(high[hits], "Dynamic")'));
  assert.deepEqual(result.plots.filter(p=>p[0]==='Held').map(p=>p[2]),[NaN,22,24,24,22,22,18,38]);
  assert.deepEqual(result.plots.filter(p=>p[0]==='Count').map(p=>p[2]),[0,1,2,2,3,3,4,5]);
  assert.equal(result.plots.find(p=>p[0]==='Dynamic'&&p[1]===4)[2],12);
});
test('drawing settings, time and alpha are explicit; helper export is returned',()=>{
  const src=compilePine('day = time("D")\nif bar_index == 1 and not na(time[1])\n    line.new(0, high[1], bar_index, high, color=color.new(#787b86, 35), style=line.style_dashed, width=2)\n    label.new(bar_index, low, str.tostring(close, "0.0"), color=color.orange, size=size.tiny, textalign=text.align_left)\nplot(day, "Day")',6,'indicator("Draw", overlay=true, max_lines_count=12, max_labels_count=25)');
  const {plots,lines,labels,limits}=run(src);
  assert.deepEqual(limits,[[12,25]]);
  assert.deepEqual(lines,[[0,11,1,12,'rgba(120, 123, 134, 0.65)',2,'line.style_dashed']]);
  assert.deepEqual(labels,[[1,10,'11.0','#ff9800','size.tiny','text.align_left']]);
  assert.equal(plots[0][2],1699920000000);
});
test('fails closed for unsupported mechanics without dropping any source code',()=>{
  for(const bad of [
    'plot(request.security("SPY", "D", close))','plotshape(close>open)',
    'plot(ta.atr(14))','plot(close, linewidth=2)','plot(ta.change(close, 2))',
    'plot(close < open ? ta.sma(close, 2) : close)','x = array.new_float(1)\nplot(close)',
    'plot(close, color=#aabbccdd)','plot(close, title="bad\\nstring")',
    'line.new(0, open, 1, close, extend=extend.right)','plot(close > na ? 2 : 3)'
  ])assert.throws(()=>compilePine(bad), undefined,bad);
  assert.throws(()=>compilePine('plot(close)',6,'strategy("no")'),/not a strategy/);
  assert.throws(()=>compile('//@version=4\nindicator("no")\nplot(close)',engine),/version 5 or 6/);
  assert.throws(()=>compilePine('plot('+ '('.repeat(30)+'close'+')'.repeat(30)+')'),/nest/);
});
test('a hostile-looking Pine title remains inert text in the emitted function',()=>{
  const {plots}=run(compilePine("plot(close, '); globalThis.injected = 1; //')"));
  assert.equal(plots[0][0],'); globalThis.injected = 1; //');
});
