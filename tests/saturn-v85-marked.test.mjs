import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tasks,marked,review} from './helpers/markedZones.mjs';
test('approval starts with no completed evidence and ignores forming updates',async()=>{
 const p=await marked();p.bars.at(-1).high=99;
 assert.match((await p.ask(review)).text,/Waiting for the first close/);
 assert.match((await p.ask('which zone broke first')).text,/No completed break/);
 assert.equal(p.layers.length,1);
});
test('separate visits, touches, breaks, recoveries and numbered follow-ups',async()=>{
 const p=await marked();
 p.add(10,12);p.add(16,17);p.add(17,18,16,17);p.add(15.5,16);p.add(10,11,8);
 assert.match((await p.ask('what happened since you marked supply?')).text,/5 completed candles.*\nsupply 12 to 15.5.*visits 2, touching candles 3, closing breaks 1, closes back across the boundary 1/);
 assert.match((await p.ask('show the first supply visit')).text,/2 consecutive touching candles/);
 assert.match((await p.ask('show 2 supply touch')).text,/High 17, low 9, close 16/);
 assert.match((await p.ask('when was the latest supply return')).text,/close 15.5/);
 assert.match((await p.ask('which zone was touched first')).text,/supply first/);
 assert.match((await p.ask('which zone broke first')).text,/supply first/);
 assert.match((await p.ask('what about demand')).text,/demand 5 to 8.*visits 1/);
 assert.equal((await p.ask('show 2 demand visit')).ok,false);
 assert.equal(p.layers.length,1);
});
test('delta across an ongoing visit and same-candle ties',async()=>{
 const p=await marked();p.add(10,12,8);await p.ask(review);
 assert.match((await p.ask('which zone was touched first')).text,/Intrabar order is unknown/);
 p.add(4,11,3);
 assert.match((await p.ask('what changed since that zone review')).text,/1 new completed.*\n.*\ndemand.*visits 0, touching candles 1, closing breaks 1/);
 assert.match((await p.ask('show the last demand break')).text,/close 4/);
 assert.match((await p.ask('what changed since that zone review')).text,/0 new completed/);
});
for(const [name,change] of Object.entries({panel:p=>p.state.activeChart=1,expired:p=>p.env.now=()=>121000,
 removed:p=>p.bars.splice(59,1),revised:p=>p.bars[59].high++,invalid:p=>p.bars[59].close=99,
 hidden:p=>p.cx.visible=()=>false,replay:p=>p.cx.replay=()=>true})){
 test('marked evidence unavailable after '+name,async()=>{
  const p=await marked();p.add(10,12);await p.ask(review);
  const step=p.plan('show the first supply visit');change(p);
  assert.equal((await tasks.run(step,p.env)).ok,false);
 });
}
test('numbered drawing and delayed follow-up cannot change current selection',async()=>{
 const p=await marked();p.add(10,12);await p.ask('review marked supply drawing 1');
 const step=p.plan('show the first supply visit');
 assert.ok((await p.ask(review)).ok);
 assert.equal((await tasks.run(step,p.env)).ok,false);
 assert.ok((await p.ask('show the first supply visit')).ok);
 assert.equal((await p.ask('review marked supply drawing 2')).ok,false);
});

async function zoomPage(){
 const p=await marked(true);p.add(10,12);p.add();p.add(16,17);p.add(10,11,8);
 let range={from:1,to:15};
 const scale={getVisibleLogicalRange:()=>range,setVisibleLogicalRange:r=>{range=r;}};
 p.cx.chart={timeScale:()=>scale};
 await p.ask(review);
 return {...p,scale};
}
test('zoom to a second visit, then a different event, restoring original viewport',async()=>{
 const p=await zoomPage();
 assert.match((await p.ask('zoom in on the second supply visit')).text,/Focused on supply visit 2/);
 assert.ok(p.scale.getVisibleLogicalRange().from>40);
 assert.match((await p.ask('focus on the first demand touch')).text,/Focused on demand touch 1/);
 assert.ok((await p.ask('restore my chart view')).ok);
 assert.deepEqual(p.scale.getVisibleLogicalRange(),{from:1,to:15});
});
test('new close requires a refresh before moving to latest event',async()=>{
 const p=await zoomPage();p.add(16,17);
 assert.match((await p.ask('zoom on the latest supply break')).text,/refresh zone review/);
 assert.deepEqual(p.scale.getVisibleLogicalRange(),{from:1,to:15});
 await p.ask('refresh zone review');
 assert.ok((await p.ask('zoom on the latest supply break')).ok);
});
test('revised evidence during zoom prevents success and keeps restore available',async()=>{
 const p=await zoomPage(),move=p.scale.setVisibleLogicalRange;
 p.scale.setVisibleLogicalRange=r=>{move(r);p.bars[59].high=11;};
 assert.match((await p.ask('focus on first supply touch')).text,/changed during zoom/);
 assert.ok((await p.ask('restore my chart view')).ok);
});

test('read-only evidence remains available but linked panels never zoom',async()=>{
 const p=await marked();p.add(10,12);await p.ask(review);
 assert.match((await p.ask('zoom on first supply touch')).text,/single chart/);
 assert.match((await p.ask('show first supply touch')).text,/supply touch 1/);
});
