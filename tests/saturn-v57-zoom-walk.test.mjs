import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';
async function session(){
 const p=historyPage();
 let view={from:21,to:190};
 const scale=p.cx.chart.timeScale();
 scale.getVisibleLogicalRange=()=>({...view});
 scale.setVisibleLogicalRange=r=>{view={...r};};
 await p.ask('highlight the previous two supply retests');
 await p.ask('approve drawing');
 return {...p,scale,view:()=>view};
}
test('walk a group, avoid wraparound, return to group and preserve the explanation after restore',async()=>{
 const p=await session();
 const original=p.view();
 assert.equal((await p.ask('zoom in on that one')).ok,false);
 assert.deepEqual(p.view(),original);
 assert.match((await p.ask('zoom to oldest marker')).text,/marker 1/);
 assert.equal((await p.ask('zoom to previous marker')).ok,false);
 assert.match((await p.ask('zoom to next marker')).text,/marker 2/);
 assert.equal((await p.ask('zoom to next marker')).ok,false);
 assert.match((await p.ask('zoom to previous marker')).text,/marker 1/);
 assert.equal((await p.ask('focus on the marked group')).ok,true);
 assert.ok(p.view().from<=162&&p.view().to>=194);
 assert.equal((await p.ask('restore my chart view')).ok,true);
 assert.deepEqual(p.view(),original);
 assert.match((await p.ask('why did it qualify')).text,/high 15/);
});
test('ties require a new selection before moving the chart',async()=>{
 const p=await session();
 await p.ask('inspect marker one');
 await p.ask('which marker had the biggest move after five bars');
 assert.equal((await p.ask('zoom in on that one')).ok,false);
 assert.deepEqual(p.view(),{from:21,to:190});
});
test('correction during zoom can be recovered with restore',async()=>{
 const p=await session(),set=p.scale.setVisibleLogicalRange;
 p.scale.setVisibleLogicalRange=r=>{set(r);p.bars[182].high++;};
 assert.equal((await p.ask('zoom to newest marker')).ok,false);
 p.scale.setVisibleLogicalRange=set;
 assert.equal((await p.ask('restore my chart view')).ok,true);
 assert.deepEqual(p.view(),{from:21,to:190});
});
