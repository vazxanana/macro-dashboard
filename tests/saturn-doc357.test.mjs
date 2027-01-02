import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
import core from '../assets/cp-core.js';
const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const {compileStrategyDocument,checkStrategyConditions,strategyHistory}=window.AureumCompanionLibrary;
const compile=s=>compileStrategyDocument(s,tools);
const bars=(values,step=900)=>values.map((close,i)=>({time:1700000000+step*i,close,high:close+5,low:close-5,open:close}));
const evaluate=(doc,values)=>checkStrategyConditions(doc.conditions,bars(values),core,null,'15m');
const prices=[10,11,15,12,10,7,10,12,19,20,17,5];
const candles=(values=prices)=>values.map((close,i)=>({time:1700000000+900*i,open:close,close,high:close+1,low:close-1}));
const {strategySessionSnapshot:snapshot}=window.AureumCompanionLibrary;
const sample=(sign=1)=>{
 const data=candles([10,11,15,12,10,7,10,12,13,14,15,5].map(v=>100+sign*v));
 data[10][sign===1?'high':'low']=100+sign*18;
 return data;
};
const check=(doc,data)=>checkStrategyConditions(doc.conditions,data,core,null,'15m');
for(const [side,kind,sign] of [['A','sweptHigh',1],['V','sweptLow',-1]]){
 test(side+' sweep requires a strict wick and a close back inside',()=>{
  const doc=compile('If price sweeps the last confirmed '+side+' level over 10 candles, mark the swept level.');
  assert.equal(doc.sessionDrawings[0],kind);
  const data=sample(sign),level=100+sign*16;
  assert.equal(check(doc,data).pass,true);
  const snap=snapshot(doc.conditions,data,'15m',kind);
  assert.equal(snap.pivot,2);
  assert.equal(snapshot(doc.conditions,data,'15m',sign===1?'swingHigh':'swingLow'),null);
  data[10].close=level;
  assert.equal(check(doc,data).pass,false);
  data[10].close=level+sign;
  assert.equal(check(doc,data).pass,false);
  data[10].close=level-sign;
  data[10][sign===1?'high':'low']=level;
  assert.equal(check(doc,data).pass,false);
  data[10][sign===1?'high':'low']=level+sign*3;
  data[10].open=level+sign;
  assert.equal(check(doc,data).pass,false);
 });
}
test('a previous wick consumes the first sweep and a prior breakout invalidates the level',()=>{
 const first=compile('Mark the first sweep of the last swing high over 10 candles.');
 const any=compile('Mark supply on a sweep of the A high over 10 bars.');
 assert.equal(first.sessionDrawings[0],'sweptHigh');
 const data=sample();
 data[9].high=119;
 assert.equal(check(first,data).pass,false);
 assert.equal(check(any,data).pass,true);
 data[9].close=117;
 assert.equal(check(any,data).pass,false);
});
test('sweeps and closes cannot target each other’s chart action',()=>{
 for(const line of ['If sweep of the last V low, mark the broken level.','If close below the last V low, mark the swept level.']){
  assert.ok(compile(line).unresolved.length);
 }
});
test('history reports both wick and close without treating a compound rule as a single price gap',async()=>{
 const doc=compile('If first sweep of the A high over 10 bars, mark supply.');
 const data=sample();
 const history=await strategyHistory(doc,'15m',data,core,null,1,null,false,null,true);
 assert.match(history.rows[0].reason,/level 116 .*high 118 .*close 115/);
 data[10].close=117;
 const miss=await strategyHistory(doc,'15m',data,core,null,1,null,false,null,true);
 assert.equal(miss.rows[0].nearEvidence[0].distance,undefined);
 assert.match(miss.rows[0].reason,/no close back inside/);
});

test('explicit recovery language binds only to its correct side and retains further rules',()=>{
 const a=compile('If price sweeps the last A high over 10 bars and closes back below it and close above 100, mark the swept level.');
 assert.equal(a.conditions.length,2);
 assert.equal(check(a,sample()).pass,true);
 const v=compile('If price sweeps the last V low over 10 bars and closes back above the level, mark demand.');
 assert.equal(check(v,sample(-1)).pass,true);
 const invalid=compile('If price sweeps the last A high and closes back above it, mark supply.');
 assert.ok(invalid.unresolved.length||invalid.missingTerms?.length);
});
