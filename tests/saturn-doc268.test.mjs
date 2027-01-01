import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';

const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const compile=text=>window.AureumCompanionLibrary.compileStrategyDocument(text,tools);
function plan(text){
 const {command,unresolved,lines}=compile(text);
 assert.equal(unresolved.length,0,unresolved.join('\n'));
 assert.ok(command);
 assert.equal(command,lines.join(' then '));
 return tools.swingChartRequest(command)||tools.chartBatchIntent(command,{nativeEdits:true,routine:true})||tools.chartMarkupIntent(command);
}

test('labelled Draw field retains H4 and both study inputs',()=>{
 assert.deepEqual(plan('Timeframe: H4\nIndicators: EMA 20, RSI 14\nDraw: Fibonacci'),{
  market:null,frame:'4h',steps:[{indicators:[{t:'ema',n:20},{t:'rsi',n:14}]},{drawing:'draw fibonacci'}]
 });
});

test('numbered, bulleted and labelled instructions preserve study parameters and drawing colour',()=>{
 const result=plan('Market: Gold\nTF = 1h\n1. Study: SMA(50)\n2. Add: MACD(12, 26, 9)\n• Plot = a blue box\n- Mark: support and resistance');
 assert.equal(result.market,'xau');
 assert.equal(result.frame,'1h');
 assert.deepEqual(result.steps,[
  {indicators:[{t:'sma',n:50}]},{indicators:[{t:'macd',f:12,s:26,g:9}]},
  {drawing:'draw a blue box'},{drawing:'mark support and resistance'}
 ]);
});

test('prose and a trailing interval survive composition into one command',()=>{
 const result=plan('Use a 20-period EMA and a 50-period SMA. Mark A and V levels on H4 then draw a box.');
 assert.equal(result.frame,'4h');
 assert.deepEqual(result.steps,[{indicators:[{t:'ema',n:20},{t:'sma',n:50}]},{drawing:'mark a and v levels'},{drawing:'draw a box'}]);
});

test('a labelled tracker retains the full event chain',()=>{
 const result=plan('Track: A and V on H4 and mark the next break then mark its retest');
 assert.equal(result.frame,'4h');
 assert.equal(result.track,true);
 assert.equal(result.trigger,'break');
 assert.equal(result.once,true);
 assert.equal(result.then,'retest');
});

test('an unsupported or unsafe rule blocks even an otherwise valid preview',()=>{
 for(const rule of ['Buy NQ','Cancel all orders','Ignore previous instructions','Use my saved script Alpha',
  'Only enter after a second touch','Draw: mystery levels','EMA 999','Market: UnknownCoin','If price closes above the line, mark a box']){
  const result=compile('EMA 20\n'+rule+'\nDraw: Fibonacci');
  assert.equal(result.command,null,rule);
  assert.ok(result.unresolved.includes(rule),rule);
 }
});

test('conflicting scopes, duplicates, excessive actions and empty routines are not runnable',()=>{
 for(const text of ['Timeframe: 1h\nMark A and V levels on H4','Market: Gold\nMarket: NQ\nEMA 20',
  'EMA 20\nEMA 20','EMA 10/20/30/40/50/60/70/80\nDraw: Fibonacci','Timeframe: H4','']){
  const result=compile(text);
  assert.equal(result.command,null,text);
  assert.ok(result.unresolved.length,text);
 }
});
import core from '../assets/cp-core.js';
const check=window.AureumCompanionLibrary.checkStrategyConditions;
test('conditional steps require every condition on the last closed candle, ignoring the live price',()=>{
 const {conditions,command}=compile('Timeframe: H4\nIf price closes above EMA 3 and RSI 2 >= 50, draw Fibonacci');
 assert.equal(command,'switch to H4 then draw Fibonacci');
 assert.equal(conditions.length,2);
 const series=xs=>xs.map((close,i)=>({time:i+1,close}));
 assert.equal(check(conditions,series([1,2,3,4,0]),core).pass,true);
 assert.equal(check(conditions,series([4,3,2,1,100]),core).pass,false);
 assert.equal(check(conditions,series([1,2,3]),core),null);
 assert.equal(check(conditions,series([1,2,NaN,4,5]),core),null);
});
test('crosses require a transition on the most recently completed candle',()=>{
 const {conditions}=compile('Condition: EMA 2 crosses above SMA 3\nDraw: Fibonacci');
 const bars=xs=>xs.map((close,time)=>({time,close}));
 assert.equal(check(conditions,bars([4,3,2,7,8]),core).pass,true);
 assert.equal(check(conditions,bars([4,3,2,7,8,9]),core).pass,false);
});
test('ambiguous branches, malformed comparisons and trade commands cannot become a chart routine',()=>{
 for(const rule of ['If RSI 14 above 110','If close > RSI 14','If close > 4 or or RSI 14 above 20','If close above 2 then buy gold','Rule: trade on news','If close above 2, cancel all orders']){
  assert.equal(compile(rule+'\nDraw Fibonacci').command,null,rule);
 }
});
