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
const setup=(side,within=3)=>compile('If first sweep of the last '+side+' level over 10 bars then close '+(side==='A'?'below the sweep candle low':'above the sweep candle high')+' within '+within+' bars, mark the swept level.');
function later(sign,...values){
 const d=sample(sign);d.pop();
 for(const n of [...values,50]){
  const close=100+sign*n;
  d.push({time:d.at(-1).time+900,open:close,close,low:close-1,high:close+1});
 }
 return d;
}
for(const [side,sign,kind] of [['A',1,'sweptHigh'],['V',-1,'sweptLow']]){
 test(side+' requires a later closed candle and preserves the original pivot',()=>{
  const doc=setup(side);
  assert.deepEqual([...doc.unresolved],[]);
  assert.equal(doc.sessionDrawings[0],kind);
  assert.equal(check(doc,later(sign,14)).pass,false);
  const data=later(sign,15,12);
  const result=check(doc,data);
  assert.equal(result.pass,true);
  assert.equal(result.results[0].delay,2);
  const snap=snapshot(doc.conditions,data,'15m',kind);
  assert.equal(snap.delay,2);
  assert.equal(snap.bars[snap.pivot][0],data[2].time);
  assert.equal(check(doc,later(sign,12,11)).pass,false);
  assert.equal(check(doc,later(sign,17,11)).pass,false);
 });
}
test('the last allowed candle can confirm, the live bar cannot',()=>{
 const doc=setup('A',2);
 assert.equal(check(doc,later(1,15,12)).pass,true);
 const data=later(1,15,15,12);
 assert.notEqual(check(doc,data)?.pass,true);
 const live=later(1,15);live.at(-1).close=101;
 assert.equal(check(doc,live).pass,false);
});
test('reject reversed confirmation directions and unbounded windows',()=>{
 for(const condition of ['above the sweep candle high within 3 bars','below the sweep candle low within 11 bars','below the sweep candle low']){
  const doc=compile('If sweep of A level then close '+condition+', mark the swept level.');
  assert.ok(doc.unresolved.length||doc.missingTerms?.length);
 }
});

test('drawing rechecks the original sweep, intermediate closes and final confirmation',()=>{
 const src=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
 const fn=name=>src.match(new RegExp('^  function '+name+'\\([\\s\\S]*?^  \\}','m'))[0];
 const geometry=new Function(fn('validDrawingCandle')+fn('sessionDrawingGeometry')+';return sessionDrawingGeometry')();
 const data=later(1,15,12);
 const snap={...snapshot(setup('A').conditions,data,'15m','sweptHigh'),edge:'high',sweep:true};
 const get=()=>geometry(snap,data,'15m','range');
 assert.equal(get().from,data[2].time);
 for(const i of [10,11,12]){
  data[i].close+=0.25;
  assert.equal(get(),null);
  data[i].close-=0.25;
 }
 snap.delay=1;
 assert.equal(get(),null);
});
test('unverified intervening OHLC cannot arm an earlier setup',()=>{
 const data=later(1,15,12);
 data[11].low=NaN;
 assert.equal(check(setup('A'),data),null);
});
