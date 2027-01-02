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
for(const [side,kind] of [['A','swingHigh'],['V','swingLow']]){
 test('bind the precise '+side+' level to the earlier confirmed pivot',()=>{
  const doc=compile('If first retest of the broken '+side+' level over 10 bars, mark the broken level.');
  assert.deepEqual([...doc.unresolved],[]);
  assert.equal(doc.sessionDrawings[0],kind);
  const data=candles(side==='A'?prices:prices.map(x=>50-x));
  const snap=snapshot(doc.conditions,data,'15m',kind);
  assert.equal(snap.pivot,2);
  assert.equal(snap.bars[snap.pivot][0],data[2].time);
  assert.equal(side==='A'?snap.high:snap.low,side==='A'?16:34);
  data[10].complete=false;
  assert.equal(snapshot(doc.conditions,data,'15m',kind),null);
 });
}
test('breakout drawings require an unambiguous source and matching frame',()=>{
 const doc=compile('If H4 close above the last confirmed swing high over 10 candles, draw that level.');
 const data=candles();
 assert.equal(doc.sessionDrawings[0],'swingHigh');
 assert.equal(snapshot(doc.conditions,data,'15m','swingHigh'),null);
 assert.equal(snapshot(doc.conditions,data,'4h','swingLow'),null);
 assert.equal(snapshot(doc.conditions,data,'4h','swingHigh').high,16);
 const mixed=compile('If close above A level and close below V level, mark the broken level.');
 assert.ok(mixed.unresolved.length);
});

test('drawing checks the exact pivot and all completed candles again after timezone conversion',()=>{
 const src=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
 const fn=name=>src.match(new RegExp('^  function '+name+'\\([\\s\\S]*?^  \\}','m'))[0];
 const geometry=new Function(fn('validDrawingCandle')+fn('sessionDrawingGeometry')+';return sessionDrawingGeometry')();
 const doc=compile('If first retest of the broken A level over 10 bars, mark it.');
 const data=candles();
 const snap=snapshot(doc.conditions,data,'15m','swingHigh');
 const offset=3600;
 const displayed=data.map(b=>({...b,time:b.time+offset}));
 const shifted={...snap,edge:'high',from:snap.from+offset,to:snap.to+offset,bars:snap.bars.map(([t,...v])=>[t+offset,...v])};
 const check=()=>geometry(shifted,displayed,'15m','range');
 assert.equal(check().from,displayed[2].time);
 assert.equal(check().high,16);
 displayed[8].close-=0.5;
 assert.equal(check(),null);
 displayed[8].close+=0.5;
 displayed[10].complete=false;
 assert.equal(check(),null);
 displayed[10].complete=true;
 shifted.pivot=3;
 assert.equal(check(),null);
});
