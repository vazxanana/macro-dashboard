import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function session(){
 const p=historyPage();
 p.bars[159].open=10;
 p.bars[179].high=12;
 p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;};
 await p.ok('show a trade oppurtunity');
 assert.match(await p.ok('have we seen this setup before?'),/actual demand.*historical matches/);
 return p;
}
async function pair(){
 const p=await session();
 await p.ok('compare examples 1 and 2');
 return p;
}
test('comparison order labels remain stable and one undo removes both marks',async()=>{
 const p=await pair();
 const preview=await p.ok('mark both compared examples');
 assert.match(preview,/A • example 1.*B • example 2.*approve drawing/s);
 assert.match(await p.ok('approve drawing?'),/Pending/);
 assert.equal(p.layers.length,0);
 await p.ok('approve drawing');
 assert.equal(p.layers.length,1);
 const labels=[],canvas=new Proxy({fillText:s=>labels.push(s)},{get:(o,k)=>o[k]??(()=>{})});
 p.layers[0].paneViews()[0].renderer().draw({useMediaCoordinateSpace:fn=>fn({context:canvas,mediaSize:{width:500,height:200}})});
 assert.ok(labels.some(s=>s.startsWith('A ')));
 assert.ok(labels.some(s=>s.startsWith('B ')));
 await p.ok('undo Saturn drawing');
 assert.deepEqual(p.layers,[]);
});
test('changing the drawing style requires a new confirmation',async()=>{
 const p=await pair();
 await p.ok('preview historical pair with zones');
 const approval=tasks.planContext('approve drawing',p.env);
 await p.ok('preview example pair as a range box');
 assert.equal((await tasks.run(approval,p.env)).ok,false);
 assert.match(await p.ok('review example preview'),/range box/);
 await p.ok('cancel example preview');
 assert.match(await p.ok('compare their zones'),/Example 1 vs Example 2/);
 assert.deepEqual(p.layers,[]);
});
test('preview the same observations using different geometries without changing chart data',async()=>{
 for(const style of ['a high line','a low line','a close line','a channel','a body box','a shared range','a shared body','fibonacci','reversed fibonacci','fib extensions']){
  const p=await pair(),before=JSON.stringify(p.bars);
  assert.match(await p.ok('preview example pair with '+style),/Intervening prices are excluded/);
  await p.ok('approve drawing');
  assert.equal(p.layers.length,1,style);
  assert.equal(JSON.stringify(p.bars),before);
 }
});
test('a question about a drawing cannot create an approvable preview',async()=>{
 const p=await pair();
 assert.match(await p.ok('can you preview example pair as a channel?'),/Illustration only/);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.deepEqual(p.layers,[]);
});
test('a change to the comparison, an earlier candle or the panel blocks approval',async()=>{
 for(const change of [p=>p.ok('reverse the example comparison'),p=>p.bars[4].high++,p=>p.state.activeChart=2,p=>p.setNow(31001)]){
  const p=await pair();
  await p.ok('preview example pair with zones');
  await change(p);
  assert.equal((await p.ask('approve drawing')).ok,false);
  assert.deepEqual(p.layers,[]);
 }
});
