import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
import core from '../assets/cp-core.js';
const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const {compileStrategyDocument,matchStrategyBranches,checkStrategyConditions,strategyFrames}=window.AureumCompanionLibrary;
const compile=text=>compileStrategyDocument(text,tools);
const bars=(step,cutoff,prices)=>prices.map((close,i)=>({time:cutoff-(prices.length-1-i)*step,close}));
const base=bars(900,145800,[6,8,12,4]);
const higher=bars(14400,144000,[1,3,12,5]);
const sample='Execution timeframe: M15\nH4 bias: close above 10 and EMA 2 above 5\nTrigger: M15 close above previous close\nDraw: Fibonacci';

test('compound timeframe rules inherit a prefix only on the same line',()=>{
 const plan=compile(sample+'\nCondition: close above 10');
 assert.ok(plan.command);
 assert.deepEqual(Array.from(plan.conditions,c=>c.frame),['4h','4h','15m',undefined]);
 assert.equal(compile('Confirmation: RSI 14 above 50 on the daily chart\nDraw Fibonacci').conditions[0].frame,'1d');
 for(const bad of ['H7 close above 2','1M close above 2','H4 close above 2 on M15','M0 close above 1']){
  assert.equal(compile('Condition: '+bad+'\nDraw Fibonacci').command,null,bad);
 }
});
test('load each extra interval once, reuse active chart, ignore later or unclosed prices',async()=>{
 const {conditions}=compile(sample);
 const reads=[];
 const frames=await strategyFrames(conditions,'15m',base,async f=>{reads.push(f);return [...higher,{time:158400,close:1}];});
 assert.deepEqual(reads,['4h']);
 assert.equal(frames.get('15m'),base);
 assert.equal(frames.get('4h').at(-1).time,144000);
 assert.ok(checkStrategyConditions(conditions,base,core,frames).pass);
 assert.equal(checkStrategyConditions(conditions,base,core),null);
 const inverted=await strategyFrames(conditions,'15m',base,async()=>bars(14400,144000,[1,3,5,12]));
 assert.equal(checkStrategyConditions(conditions,base,core,inverted).pass,false);
});
test('no substitution of execution candles for stale, duplicate, incomplete or missing external candles',async()=>{
 const {conditions}=compile(sample);
 for(const data of [null,[],higher.slice(0,-1),[...higher,higher.at(-1)],higher.map((b,i)=>i===2?{...b,live:true}:b),higher.map((b,i)=>i===1?{...b,close:NaN}:b),higher.slice().reverse()]){
  assert.equal(await strategyFrames(conditions,'15m',base,async()=>data),null);
 }
});
test('branches share a single reference snapshot and draw on the selected timeframe',async()=>{
 const plan=compile('Timeframe: M15\nBullish setup:\nH4 close above 10\nDraw Fibonacci\nBearish setup:\nH4 close below 10\nDraw a blue box');
 const reads=[];
 const frames=await strategyFrames(plan.branches.flatMap(b=>b.conditions),'15m',base,async f=>{reads.push(f);return higher;});
 assert.deepEqual(reads,['4h']);
 assert.equal(matchStrategyBranches(plan.branches,base,core,frames).index,0);
 assert.match(matchStrategyBranches(plan.branches,base,core).reason,/Not enough/);
});
test('lower timeframe reads stop at the higher timeframe decision boundary',async()=>{
 const {conditions}=compile('Timeframe: H4\nM15 close above 10\nDraw Fibonacci');
 const frames=await strategyFrames(conditions,'4h',higher,async()=>bars(900,145800,[4,12,4,3,1]));
 assert.equal(frames.get('15m').at(-1).time,144000);
 assert.ok(checkStrategyConditions(conditions,higher,core,frames).pass);
});
