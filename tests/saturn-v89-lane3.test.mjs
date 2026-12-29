import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tasks,marked} from './helpers/markedZones.mjs';
const supply='explain marked supply history',demand='show demand zone history';
async function ok(p,q){
 const r=await p.ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;
}
test('no completed history is distinct from an untouched zone',async()=>{
 const p=await marked();p.bars.at(-1).high=13;
 assert.match(await ok(p,supply),/Insufficient history.*forming candle is excluded/);
 p.add(10,11);p.bars.at(-1).high=20;
 assert.match(await ok(p,'refresh the zone history'),/No verified touch.*No closing invalidation/);
});
test('ignore pre-approval extremes and report only new evidence',async()=>{
 const p=await marked(false,{high:14,low:7});
 p.add(10,14,7);
 assert.match(await ok(p,supply),/No verified touch/);
 assert.match(await ok(p,'what about demand history'),/No verified touch/);
 const second=await marked(false,{high:14});second.add(13,14);
 assert.match(await ok(second,'review supply deepest penetration'),/reached 13.*28.57%.*Earlier extremes excluded/);
});
test('group continuous touches, require full exit, explain separate reentries',async()=>{
 const p=await marked();p.add(10,12);p.add(11,13);p.add(10,12);p.add();p.add();p.add(13,14);p.add();p.add(10,15);
 assert.match(await ok(p,supply+' on drawing 1'),/First verified touch.*3 touching candles.*2 retests.*Visit 3.*reached 15/);
 assert.match(await ok(p,'was it retested'),/full candle clear.*Retest 1.*Clear exit.*Reentry.*2 clear candles.*Retest 2/);
 assert.match(await ok(p,'show the first retest'),/Visit 2.*reached 14/);
 assert.match(await ok(p,'explain latest zone retest'),/Visit 3.*reached 15/);
 assert.match(await ok(p,'when was the first touch'),/3 touching candles.*Clear exit/);
 assert.equal(p.layers.length,1);
});
test('demand penetration counts down from the upper boundary',async()=>{
 const p=await marked();p.add();p.add(9,11,6.5);p.add(9,11,7);
 await ok(p,demand);
 assert.match(await ok(p,'how deep did it go'),/reached 6.5.*1.5 from the near edge.*50%/);
 assert.match(await ok(p,'when did it exit and reenter'),/0 retests.*No clear exit yet/);
});
test('wick beyond and close on far boundary do not invalidate',async()=>{
 const p=await marked();p.add();p.add(5,11,4);
 assert.match(await ok(p,demand),/100%.*1 beyond the far edge.*No closing invalidation/);
 p.add(4,11,3);p.add(7,11,6);p.add(10,11,8);
 assert.match(await ok(p,'was it invalidated'),/close 4 below 5.*First subsequent close inside.*was 7.*remains invalid/);
 assert.match(await ok(p,'was it retested'),/0 retests.*Invalidated/);
 assert.match(await ok(p,'how deep did it go'),/reached 4/);
});
test('supply gap break is not a retest even on later return',async()=>{
 const p=await marked();p.add(10,13);p.add();p.add(17,18,16,17);p.add(13,14,12,13);
 assert.match(await ok(p,supply),/0 retests.*close 17 above 15.5.*skipped the zone.*remains invalid/);
 assert.match(await ok(p,'did it close back inside'),/was 13/);
});
test('break on the first candle never fabricates a touch',async()=>{
 const p=await marked();p.add(16,17);
 assert.match(await ok(p,supply),/No verified touch.*Invalidated.*Approval candle range excluded/);
});
test('read-only history and followup preserve unrelated approval',async()=>{
 const p=await marked();p.add(10,13);await ok(p,'draw a box around the last 10 candles');
 await ok(p,supply);await ok(p,'how deep did it go');await ok(p,'approve drawing');
 assert.equal(p.layers.length,2);
});
for(const [name,change] of Object.entries({panel:p=>p.state.activeChart=1,timeout:p=>p.env.now=()=>121000,
 truncated:p=>p.bars.splice(59,1),revised:p=>p.bars[59].high++,invalid:p=>p.bars[59].close=99,
 hidden:p=>p.cx.visible=()=>false,replay:p=>p.cx.replay=()=>true,removed:p=>p.ask('undo Saturn drawing')})){
 test('reject stale story after '+name,async()=>{
  const p=await marked();p.add(10,12);await ok(p,supply);
  const step=p.plan('was it retested');await change(p);
  assert.equal((await tasks.run(step,p.env)).ok,false);
 });
}
test('a numbered retest remains available outside the short summary',async()=>{
 const p=await marked();p.add(10,12);
 for(let i=0;i<5;i++){p.add();p.add(10,12.5+i/2);}
 assert.match(await ok(p,'review supply retests'),/5 retests.*Latest three retests.*Retest 3.*Retest 5/);
 assert.match(await ok(p,'show zone retest number 2'),/Retest 2.*Visit 3.*reached 13/);
});
test('a missing snapshot gives an explicit explanation',async()=>{
 const p=await marked();p.bars.splice(59,1);
 const result=await p.ask(supply);assert.equal(result.ok,false);assert.match(result.text,/Insufficient history.*approval candle/);
});
