import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {talk35} from './helpers/talk.mjs';
import {historyPage} from './helpers/setupHistory55.mjs';

async function correction(t){
 const p=historyPage(),writes=[];
 const scale=p.cx.chart.timeScale();
 scale.getVisibleLogicalRange=()=>({from:38,to:160});
 scale.setVisibleLogicalRange=range=>writes.push(range);
 assert.equal((await p.ask('highlight the previous two supply retests')).ok,true);
 assert.equal((await p.ask('approve drawing')).ok,true);
 const initial=p.layers[0];
 const f=await talk35(false,{speechChart:()=>p.state,receipt:async q=>{
  const plan=tasks.planContext(q,p.env)||tasks.plan(q);
  return plan?tasks.run(plan,p.env):{ok:false,text:'Unknown command.'};
 }});
 t.after(()=>f.live.dispose());
 const unchanged=()=>{
  assert.deepEqual(f.asked,[]);
  assert.deepEqual(writes,[]);
  assert.equal(p.layers.length,1);
  assert.equal(p.layers[0],initial);
 };
 await f.voice('zoom to marker two sorry');
 unchanged();
 const expire=f.scheduled.get(1800);
 assert.equal(typeof expire,'function');
 return {f,expire,unchanged,state:p.state};
}
test('incomplete spoken correction times out without executing the original marker',async t=>{
 const {f,expire,unchanged}=await correction(t);
 expire();await f.flush();
 unchanged();
});
for(const reply of ['cancel','stop','marker one then approve drawing','one and approve drawing','marker one or marker two','one or two']){
 test('split marker correction remains inactive after '+reply,async t=>{
  const {f,expire,unchanged}=await correction(t);
  await f.voice(reply);
  unchanged();
  // A queued callback from the previous transcript must not resurrect its command.
  expire();await f.flush();
  unchanged();
 });
}
for(const [field,value] of [['activeChart',2],['frame','4h']]){
 test('changed '+field+' between correction fragments prevents zoom',async t=>{
  const {f,expire,unchanged,state}=await correction(t);
  state[field]=value;
  await f.voice('marker one');
  unchanged();
  expire();await f.flush();
  unchanged();
 });
}
