import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
import core from '../assets/cp-core.js';

const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const {compileStrategyDocument,checkStrategyConditions,conditionLeaves,strategyFrames,matchStrategyBranches}=window.AureumCompanionLibrary;
const compile=text=>compileStrategyDocument(text,tools);
const bars=(closed,live=10)=>Array.from({length:26},(_,i)=>{
 const close=i===25?live:i===24?closed:10;
 return {time:(i+1)*14400,open:10,high:Math.max(close,11),low:Math.min(close,9),close};
});
function rules(text){
 const doc=compile(text);
 assert.ok(doc.command,doc.unresolved.join());
 assert.equal(doc.unresolved.length,0);
 return doc.conditions;
}

test('inline exceptions and exclusion headings block only when the last closed candle matches',()=>{
 for(const text of ['Draw Fibonacci unless close above 11','Mark demand except if close above 11',
  'Skip if: close above 11\nDraw Fibonacci','Invalidation: close above 11\nDraw Fibonacci']){
  const conditions=rules(text);
  assert.equal(conditions.length,1);
  for(const [closed,live,blocked] of [[12,9,true],[10,12,false],[11,12,false]]){
   const verdict=checkStrategyConditions(conditions,bars(closed,live),core);
   assert.equal(verdict.pass,!blocked,text);
   assert.equal(verdict.results[0].excluded,blocked?'close above 11':null,text);
  }
 }
});

test('unless applies to the entire conjunction, not each predicate independently',()=>{
 const conditions=rules('Unless: close above 9 and close below 12\nDraw Fibonacci');
 assert.equal(conditions[0].not.length,2);
 for(const n of [8,9,10,11,12,13])
  assert.equal(checkStrategyConditions(conditions,bars(n),core).pass,!(n>9&&n<12));
});

test('grouped NOT preserves OR precedence and does not erase a required positive condition',()=>{
 const conditions=rules('Condition: close above 8 and not (close above 11 or close below 10)\nMark demand');
 assert.equal(conditionLeaves(conditions).length,3);
 for(const n of [7,8,9,10,11,12])
  assert.equal(checkStrategyConditions(conditions,bars(n),core).pass,n>8&&!(n>11||n<10));
});

test('missing higher timeframe or insufficient indicator history cannot satisfy a negated group',async()=>{
 const ruleset=rules('Unless: H4 (close above 11 or close below 9)\nDraw Fibonacci');
 const base=bars(10),loads=[];
 assert.equal(checkStrategyConditions(ruleset,base,core),null);
 const missing=await strategyFrames(ruleset,'15m',base,async()=>null);
 assert.equal(checkStrategyConditions(ruleset,base,core,missing),null);
 const frames=await strategyFrames(ruleset,'15m',base,async tf=>{loads.push(tf);return bars(12,10);});
 assert.deepEqual(loads,['4h']);
 assert.equal(checkStrategyConditions(ruleset,base,core,frames).pass,false);
 const insufficient=rules('Unless: close above 11 or EMA 200 above 12\nDraw Fibonacci');
 assert.equal(checkStrategyConditions(insufficient,base,core),null);
});

test('CSV exclusions remain attached to their original branch',()=>{
 const doc=compile('Setup,Condition,Unless,Action\nFirst,close above 1,close above 11,Draw Fibonacci\nSecond,close above 1,close below 12,Mark demand');
 assert.equal(doc.unresolved.length,0);
 assert.equal(matchStrategyBranches(doc.branches,bars(10),core).index,0);
 assert.equal(matchStrategyBranches(doc.branches,bars(12),core).index,1);
});

test('unsafe or malformed exclusions and negated gap references produce no executable plan',()=>{
 for(const text of ['Draw Fibonacci unless close above 11 and buy gold','Unless: close below 9 then cancel orders\nDraw Fibonacci',
  'Condition: not (close above 11 or)\nMark demand','Draw Fibonacci except if unknown signal',
  'Unless: bullish FVG\nMark it','If not bullish FVG, mark it',
  'Condition: close above 11\nUnless: bullish FVG\nMark it']){
  const result=compile(text);
  assert.ok(result.unresolved.length,text);
  assert.ok(!result.command&&!result.branches?.length&&!result.triggerGap,text);
 }
});

test('H4 headings retain their frame across inline exclusions and logical groups',()=>{
 for(const [expr,high,low] of [
  ['close above 100 unless close below 150',120,170],
  ['(close above 100 or close below 50) and not close below 25',20,170]
 ]){
  const conditions=rules('Timeframe: M15\nH4 bias: '+expr+'\nDraw a box');
  assert.ok(conditionLeaves(conditions).every(r=>r.frame==='4h'));
  assert.equal(checkStrategyConditions(conditions,bars(low),core,new Map([['4h',bars(high)]])).pass,false);
  assert.equal(checkStrategyConditions(conditions,bars(high),core,new Map([['4h',bars(low)]])).pass,true);
 }
 const mixed=rules('Timeframe: M15\nH4 bias: close above 100 unless M15 close below 150\nDraw a box');
 assert.equal(checkStrategyConditions(mixed,bars(170),core,new Map([['4h',bars(120)],['15m',bars(170)]])).pass,true);
});
test('plain negatives include equality and show the default RSI period',()=>{
 const conditions=rules('Mark demand unless RSI is above 70.');
 assert.match(conditions[0].label,/rsi 14 is above 70/);
 for(const x of [69,70,71])assert.equal(checkStrategyConditions(conditions,bars(10),{rsi:()=>[x]}).pass,x<=70);
 const comparison=rules('If price is not above 11, mark demand');
 assert.equal(checkStrategyConditions(comparison,bars(11),core).pass,true);
 assert.equal(checkStrategyConditions(comparison,bars(12),core).pass,false);
});
