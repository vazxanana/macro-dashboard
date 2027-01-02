import assert from 'node:assert/strict';
import test from 'node:test';
import {panel} from './helpers/saturn-review-panel.mjs';

const yes=()=>true;
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const cases=[
 ['cancel',0,'cancel',{state:'cancelled'}],
 ['close',2,'close-open',{state:'closed'}],
 ['half',2,'half',{state:'part'}],
 ['breakeven',2,'breakeven',{state:'moved',stop:100}],
 ['modify',2,'edit',{state:'moved',price:100,lots:0.15,stop:105,target:85},{stop:105,target:85}],
 ['modify',0,'edit',{state:'moved',price:94,lots:0.23,stop:89,target:113},{entry:94,stop:89,target:113}]
];

for(const [action,index,act,late,changes] of cases){
 const name=(index?'open ':'pending ')+action;
 async function setup(){
  const {state,trades,run}=panel();
  if(action==='breakeven')state.px=96;
  const ticket=trades[index].ticket;
  const fresh=async()=>{
   const r=await run({action,ticket,...changes});
   assert.ok(r.review?.valid(),r.text);
   return r.review;
  };
  const review=await fresh();
  const timers=new Map();
  state.schedule=(fn,ms)=>timers.set(ms,fn);
  let release;
  const wait=new Promise(resolve=>{release=resolve;});
  const expire=ms=>{
   assert.ok(timers.has(ms),'Missing '+ms+' ms deadline');
   timers.get(ms)();
  };
  return {state,ticket,review,expire,wait,release,fresh};
 }

 test(name+' times out after submission without replay or late confirmation',async()=>{
  const {state,ticket,review,expire,wait,release,fresh}=await setup();
  state.results=()=>wait;
  const result=review.execute(yes);
  await tick();
  assert.equal(state.writes.length,1);
  assert.equal(state.writes[0].trade,ticket);
  assert.equal(state.writes[0].act,act);
  await review.execute(yes);
  expire(20000);
  const message=await result;
  assert.match(message,/timed out.*may still.*check open/is);
  assert.doesNotMatch(message,/nothing sent|verified changes|cancelled 1|closed 1|reduced 1/i);
  assert.equal(review.valid(),false);
  const next=await fresh();
  release([{key:state.accounts[0].key,...late}]);
  await tick();
  assert.ok(next.valid(),'a late success must not clear the next review');
  await review.execute(yes);
  assert.equal(state.writes.length,1);
 });

 test(name+' stops after 10 seconds of unavailable book data before submission',async()=>{
  const {state,review,expire,wait,release,fresh}=await setup();
  state.pending=wait;
  const result=review.execute(yes);
  await tick();
  expire(10000);
  assert.match(await result,/nothing sent|not submitted|no .+ sent/i);
  assert.equal(review.valid(),false);
  assert.equal(state.writes.length,0);
  state.pending=null;
  const next=await fresh();
  release();
  await tick();
  assert.ok(next.valid());
  await review.execute(yes);
  assert.equal(state.writes.length,0);
 });
}
