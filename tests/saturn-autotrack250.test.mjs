import test from 'node:test';
import assert from 'node:assert/strict';
import api from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function marked(){
 const p=historyPage();
 for(const bar of p.bars)Object.assign(bar,{open:100,close:100,high:101,low:99});
 p.bars[160].high=110;
 p.bars[170].low=90;
 const receipt=await api.run(api.directDrawing('mark A and V levels',p.env),p.env);
 assert.ok(receipt.ok,receipt.text);
 const close=(price=100,high=Math.max(101,price),low=Math.min(99,price))=>{
  const current=p.bars.at(-1);
  Object.assign(current,{high,low,close:price});
  p.bars.push({time:current.time+3600,open:100,close:100,high:101,low:99});
  return current.time;
 };
 return {p,receipt,close};
}
const quiet=remaining=>({events:[],added:[],remaining});

test('track a break immediately but wait for two completed neighbours before adding its new pivot',async()=>{
 const {p,receipt,close}=await marked();
 const manual={};
 p.layers.unshift(manual);
 const watch=api.swingTracker(receipt,p.env);
 assert.deepEqual(watch.check(),quiet(2));
 const from=close(111,114);
 assert.deepEqual(watch.check(),{events:[{side:'A',price:110,time:from,close:111}],added:[],remaining:1});
 close();
 assert.deepEqual(watch.check(),quiet(1));
 const confirmed=close();
 assert.deepEqual(watch.check(),{events:[],added:[{side:'A',price:114,from,confirmed}],remaining:2});
 assert.deepEqual(watch.check(),quiet(2));
 assert.equal(p.layers.length,2);
 assert.ok(api.drawingUndo(receipt,p.env)().ok);
 assert.deepEqual(p.layers,[manual]);
 assert.equal(watch.check(),null);
});

test('a delayed check processes every closed bar and alerts once for a newly confirmed level',async()=>{
 const {p,receipt,close}=await marked();
 const watch=api.swingTracker(receipt,p.env);
 const from=close(89,101,86);
 close();
 const confirmed=close();
 const last=close(85,101,82);
 const result=watch.check();
 assert.deepEqual(result.events,[
  {side:'V',price:90,time:from,close:89},
  {side:'V',price:86,time:last,close:85},
  {side:'V',price:90,time:last,close:85,kind:'retest'}
 ]);
 assert.deepEqual(result.added,[{side:'V',price:86,from,confirmed}]);
 assert.equal(result.remaining,1);
 assert.deepEqual(watch.check(),quiet(1));
 assert.equal(p.layers.length,1);
});

test('an owner change, replaced series or missing timeline anchor invalidates tracking',async()=>{
 for(const issue of ['account','series','gap']){
  const {p,receipt,close}=await marked();
  assert.equal(api.swingTracker({...receipt},p.env),null);
  const watch=api.swingTracker(receipt,p.env);
  close(111);
  if(issue==='account')p.env.alertUserReady=()=>false;
  if(issue==='series')p.cx.series={...p.cx.series};
  if(issue==='gap')p.bars.splice(199,1);
  assert.equal(watch.check(),null,issue);
 }
});
