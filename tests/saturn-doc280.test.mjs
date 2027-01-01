import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
import core from '../assets/cp-core.js';

const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const {compileStrategyDocument,checkStrategyConditions}=window.AureumCompanionLibrary;
const compile=text=>compileStrategyDocument(text,tools);
const high='If price closes above the 08:00-09:00 London high, mark demand';
const low='If close below the 08:00-09:00 UTC low, mark supply';
function evaluate(text,bars){
 const result=compile(text);
 assert.ok(result.command,result.unresolved.join());
 assert.ok(result.conditions?.length);
 return checkStrategyConditions(result.conditions,bars,core,undefined,'15m');
}

// Fifteen-minute opens. Two preceding bars, a full range, the trigger, then the live bar.
function fixture(utc='2026-01-12T08:00',close=116,count=4){
 const start=Date.parse(utc+'Z')/1000;
 const bars=Array.from({length:count+4},(_,i)=>({
  time:start+(i-2)*900,open:100,high:105,low:95,close:100
 }));
 Object.assign(bars[1],{high:130,low:70});
 bars[2].high=115;
 bars[count+1].low=85;
 Object.assign(bars.at(-2),{high:125,low:75,close});
 Object.assign(bars.at(-1),{high:140,low:60,close:close>100?65:135});
 return bars;
}

test('only a strict close outside the completed session range triggers the matching action',()=>{
 for(const [close,up,down] of [[116,true,false],[115,false,false],[100,false,false],[85,false,false],[84,false,true]]){
  const bars=fixture(undefined,close);
  assert.equal(evaluate(high,bars)?.pass,up,'London high at '+close);
  assert.equal(evaluate(low,bars)?.pass,down,'UTC low at '+close);
 }
});

test('London uses the local summer opening and a later trigger cannot enlarge the reference range',()=>{
 const bars=fixture('2026-07-13T07:00');
 assert.equal(evaluate(high,bars)?.pass,true);
 const trigger=bars.at(-2);
 bars.splice(-1,0,{...trigger,time:trigger.time+900,high:120,close:117});
 bars.at(-1).time+=900;
 assert.equal(evaluate(high,bars)?.pass,true);
});

test('the full overnight range crosses midnight and includes its first and last closed bars',()=>{
 const up='If price closes above the 22:00-02:00 UTC high, mark demand';
 const down='If close below the 22:00-02:00 UTC low, mark supply';
 for(const price of [84,85,115,116]){
  const bars=fixture('2026-01-12T22:00',price,16);
  assert.equal(evaluate(up,bars)?.pass,price>115);
  assert.equal(evaluate(down,bars)?.pass,price<85);
 }
});

test('missing coverage, out-of-order timestamps and invalid candles cannot validate a breakout',()=>{
 for(const issue of ['start','gap','duplicate','trigger','wick','unfinished']){
  const bars=fixture();
  if(issue==='start')bars.splice(0,3);
  if(issue==='gap')bars.splice(3,1);
  if(issue==='duplicate')bars[4].time=bars[3].time;
  if(issue==='trigger')bars.at(-2).high=110;
  if(issue==='wick')bars[3].low=106;
  if(issue==='unfinished')bars.pop();
  assert.equal(evaluate(high,bars),null,issue);
 }
});

test('invalid sessions and appended orders cannot become runnable drawings',()=>{
 for(const rule of [high.replace('London','Atlantis'),low.replace('UTC ',''),high.replace('08:00','25:00'),
  high+' then buy gold',low+' and cancel orders','If close below the 08:00-09:00 UTC low, sell gold']){
  const doc=compile(rule);
  assert.ok(doc.unresolved.length,rule);
  assert.ok(!doc.command&&!doc.branches?.length,rule);
 }
});

test('the active chart interval must be provided to verify full range coverage',()=>{
 const result=compile(high);
 assert.ok(result.command);
 assert.equal(checkStrategyConditions(result.conditions,fixture(),core),null);
});

test('first close fires once per range even after a return inside',()=>{
 const text='If first close above the high of the 08:00-09:00 London range, mark demand';
 const bars=fixture();
 assert.equal(evaluate(text,bars).pass,true);
 const trigger=bars.at(-2);
 bars.splice(-1,0,{...trigger,close:100,time:trigger.time+900},{...trigger,time:trigger.time+1800});
 bars.at(-1).time+=1800;
 assert.equal(evaluate(high,bars).pass,true);
 assert.equal(evaluate(text,bars).pass,false);
});
test('a sweep requires a wick through the level and a strict return inside',()=>{
 const rule='If price sweeps the 08:00-09:00 London high, mark supply';
 const bars=fixture(undefined,105);
 assert.equal(evaluate(rule,bars).pass,true);
 bars.at(-2).high=115;
 assert.equal(evaluate(rule,bars).pass,false);
 assert.equal(evaluate(rule,fixture()).pass,false);
});
test('missing bars never grant permission via an exclusion, alternate branch or incorrect frame',()=>{
 const bars=fixture();
 const rules=compile('Unless close below the 08:00-09:00 UTC low\nMark supply').conditions;
 assert.equal(checkStrategyConditions(rules,bars,core,undefined,'30m'),null);
 bars.splice(3,1);
 assert.equal(checkStrategyConditions(rules,bars,core,undefined,'15m'),null);
 const alt=compile('If close above 1 or close below the 08:00-09:00 UTC low, mark demand');
 assert.equal(checkStrategyConditions(alt.conditions,bars,core,undefined,'15m'),null);
});
test('an ambiguous fall-back start does not select just the second hour',()=>{
 const r='If close above the 01:00-02:00 London high, mark demand';
 assert.equal(evaluate(r,fixture('2026-10-25T01:00')),null);
});
