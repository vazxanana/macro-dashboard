'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const bars=[100,99,102,98,105,106,108].map((p,i)=>({time:i*60,open:p,high:p,low:p,close:p}));
const run=(body,opts={},rows=bars,version=6)=>MS.run('pine','//@version='+version+'\nindicator("Once fixture")\n'+body,rows,{baseSec:60,...opts});
const plots=r=>r.plots.map(p=>p.v);
// https://www.tradingview.com/pine-script-docs/language/conditional-structures/#once-structure
test('each once statement activates independently and only on its first qualifying closed bar',()=>{
 const body='var int first = -1\nvar int unconditional = 0\nonce\n    unconditional += 1\nonce close > 100\n    first := bar_index\nplot(unconditional)\nplot(first)';
 assert.deepEqual(plots(run(body)),[[1,1,1,1,1,1,1],[-1,-1,2,2,2,2,2]]);
});
test('written function call sites keep independent once state',()=>{
 const body='pick(bool enabled) =>\n    var int hit = -1\n    once enabled\n        hit := bar_index\n    hit\nplot(pick(bar_index >= 1))\nplot(pick(bar_index >= 3))';
 assert.deepEqual(plots(run(body)),[[-1,1,1,1,1,1,1],[-1,-1,-1,3,3,3,3]]);
});
test('provisional fires roll back but varip effects persist until a confirmed fire',()=>{
 const frames=[
  [{open:105,high:109,low:105,close:109,confirmed:false},{open:105,high:109,low:105,close:106,confirmed:true}],
  [{open:106,high:108,low:106,close:108,confirmed:false},{open:106,high:108,low:106,close:108,confirmed:true}],
  [{open:108,high:110,low:108,close:110,confirmed:true}],
 ];
 const rows=[...bars.slice(0,5),...frames.map((t,i)=>({time:(5+i)*60,...t.at(-1)}))];
 const body='var int normal = 0\nvarip int intrabar = 0\nonce barstate.isrealtime and close > 107\n    normal += 1\n    intrabar += 1\nplot(normal)\nplot(intrabar)';
 assert.deepEqual(run(body,{realtimeBars:frames},rows).realtimeTrace.map(t=>t.values),[[1,1],[0,1],[1,2],[1,3],[1,3]]);
});
test('once is side-effect only; rejects direct assignment and non-boolean conditions',()=>{
 assert.throws(()=>run('x = once true\n    1\nplot(x)'),/once.*cannot return/i);
 assert.throws(()=>run('f() =>\n    once true\n        label.new(bar_index,close)\nx=f()\nplot(x)'),/once.*cannot return/i);
 assert.throws(()=>run('once close\n    label.new(bar_index,close)\nplot(close)'),/once condition.*bool/i);
 assert.throws(()=>run('once true\n    label.new(bar_index,close)\nplot(close)',{},bars,5),/Pine v6|Unexpected/i);
});
test('a permanently true once signal submits a single historical entry',()=>{
 const source='//@version=6\nstrategy("Once entry", pyramiding=4)\nonce bar_index > 0\n    strategy.entry("L",strategy.long)\nif bar_index==4\n    strategy.close("L")';
 const r=MS.run('pine',source,bars,{baseSec:60,scriptFirst:true,pointValue:1,executionModel:'tradingview-ohlc'});
 assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.qty]),[[2,5,1]]);
});
