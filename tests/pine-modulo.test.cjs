'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
const bars=Array.from({length:8},(_,i)=>({time:i*60,open:100,high:100,low:100,close:100}));
function run(body,header='indicator("Modulo")',opts={}){
 return MS.run('pine','//@version=6\n'+header+'\n'+body,bars,{baseSec:60,...opts});
}
// https://www.tradingview.com/pine-script-docs/language/operators/#arithmetic-operators
test('Pine modulo uses a floored quotient for negative and fractional operands',()=>{
 const expressions=['-1 % 100','1 % -100','-5.5 % 2','-6 % 3','7 % 4','-7 % -4','7 % 0'];
 const r=run(expressions.map(e=>'plot('+e+')').join('\n'));
 assert.deepEqual(r.plots.map(p=>p.v[0]),[99,-99,0.5,0,3,-3,null]);
});
test('Pine modulo assignment follows the same rule and does not change arithmetic precision',()=>{
 const r=run('x = -5.5\nx %= 2\nplot(x)');
 assert.deepEqual(r.plots[0].v,Array(bars.length).fill(0.5));
});
test('floor modulo makes a wrapped strategy schedule fire on the right bar',()=>{
 const r=run('if (bar_index-2)%4 == 3\n    strategy.entry("L",strategy.long)\nif bar_index==2\n    strategy.close("L")','strategy("Wrapped signal")',{scriptFirst:true,executionModel:'tradingview-ohlc',pointValue:1});
 assert.deepEqual(r.strategy.trades.slice(0,1).map(t=>[t.i,t.j]),[[2,3]]);
});
