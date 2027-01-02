import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
import core from '../assets/cp-core.js';
const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const {compileStrategyDocument,matchStrategyBranches,checkStrategyConditions}=window.AureumCompanionLibrary;
const compile=text=>compileStrategyDocument(text,tools);
const {conditionLeaves,strategyFrames,strategyGapSnapshot}=window.AureumCompanionLibrary;
const bars=n=>Array.from({length:26},(_,i)=>({time:(i+1)*14400,close:i===24?n:10,high:i===24?Math.max(n,11):11,low:9,open:10}));
const check=(q,n)=>checkStrategyConditions(compile('If '+q+', draw Fibonacci').conditions,bars(n),core)?.pass;
test('natural action-first phrasing compiles one drawing with two alternate triggers',()=>{
 const r=compile('Draw demand if price closes above the previous high or a bullish sweep forms.');
 assert.ok(r.command,r.unresolved.join());
 assert.equal(r.lines.length,1);
 assert.equal(checkStrategyConditions(r.conditions,bars(12),core).pass,true);
 const data=bars(10);
 assert.equal(checkStrategyConditions(r.conditions,data,core).pass,false);
 data.at(-2).low=7;
 assert.equal(checkStrategyConditions(r.conditions,data,core).pass,true);
});
test('AND binds first and parentheses can change precedence',()=>{
 for(const n of [9,10,11,12,13]){
  assert.equal(check('close below 10 or close above 11 and close below 13',n),n<10||n>11&&n<13);
  assert.equal(check('(close below 10 or close above 11) and close above 10',n),n>11);
 }
 assert.equal(check('either close > 4 or RSI 14 above 20',12),true);
 assert.equal(check('close > 4 or RSI 14 above 20',12),true);
 assert.equal(check('close > 4 or EMA(200) above 20',12),undefined);
});
test('same-action matches do not duplicate drawings or bypass branch conflicts',()=>{
 const r=compile('Setup,Condition,Action\nA,close above 1 or close above 2,mark supply\nB,close below 5,mark demand');
 assert.equal(matchStrategyBranches(r.branches,bars(10),core).index,0);
 assert.equal(r.branches[0].lines.length,1);
 assert.match(matchStrategyBranches(r.branches,bars(3),core).reason,/More than one/);
});
test('grouped higher-frame definitions fetch once and ignore the unfinished bar',async()=>{
 const r=compile('Define strong = close above 11 or close below 9\nCondition: H4 (strong and close above open) and M15 close below 11\nMark demand');
 assert.ok(r.command,r.unresolved.join());
 assert.equal(conditionLeaves(r.conditions).map(c=>c.frame).join(','),'4h,4h,4h,15m');
 const base=bars(10),higher=bars(12),loaded=[];
 const frames=await strategyFrames(r.conditions,'15m',base,async key=>{loaded.push(key);return higher;});
 assert.deepEqual(loaded,['4h']);
 assert.equal(checkStrategyConditions(r.conditions,base,core,frames).pass,true);
 assert.equal(checkStrategyConditions(r.conditions,base,core,new Map()),null);
});
test('singular gap reference must be guaranteed by every alternative',()=>{
 const r=compile('If bullish FVG or bearish FVG, mark it');
 assert.equal(r.triggerGap,true);
 assert.equal(strategyGapSnapshot(r.conditions,bars(12)).length,3);
 for(const rule of ['bullish FVG or bullish sweep','bullish FVG or H4 bearish FVG','bearish FVG or first retest of a bullish FVG within 3 bars'])
  assert.equal(compile('If '+rule+', mark it').command,null);
});
test('incomplete logic, excessive checks and embedded order requests stop the whole routine',()=>{
 for(const rule of ['close above 1 or','or close above 1','(close > 3 or close < 2','close > 1 or ()','close > 1 or buy now','1M (close > 2 or close < 3)',Array(9).fill('close > 1').join(' or ')])
  assert.equal(compile('If '+rule+', mark demand').command,null,rule);
});
