import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

const suffix=' prevention follow ups for goal 1';
const report='review'+suffix,review='review learning reminder';
function fixture(){
 let now=new Date(2026,11,10,12).getTime();
 const data=new Map(),store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 function open(){
  const brain=T.brain('member',store,store,()=>now);
  return {ask:q=>{const r=brain.respond(q);assert.equal(r?.private,true,q);return r.text;},recap:()=>brain.recap(true)};
 }
 const {ask,recap}=open();
 for(const q of ['learn my habits','enable goal coaching','enable mistake goal links','enable mistake practice','enable learning reminders','my goal is Review notes','my goal is Track ideas'])ask(q);
 for(const [id,day] of [[1,10],[2,15]]){
  now=new Date(2026,11,day,12).getTime();
  ask('log mistake Rush');
  ask('preview link mistake '+id+' to goal 1');
  assert.match(ask('apply mistake link'),/Saved/);
 }
 now=new Date(2026,11,16,12).getTime();
 for(const q of ['enable mistake reminders for goal 1','preview prevention for mistake 2 and goal 1','set prevention response to Read one checklist','accept prevention plan','enable prevention follow ups for goal 1','prevention goal 1 applied'])ask(q);
 now=new Date(2026,11,17,12).getTime();
 assert.match(recap(),/private learning reminder/i);
 return {ask,open};
}
const sensitive=/Review notes|Rush|Read one checklist|2026-12-16/;
for(const [stop,resume] of [['pause','resume'],['forget','enable']]){
 test('restoring prevention consent in another session cannot resurrect the earlier offer after '+stop,()=>{
  const {ask,open}=fixture(),other=open();
  assert.match(ask(review),/Read one checklist/);
  assert.match(other.ask(stop+suffix),/paused|cleared/);
  assert.match(other.ask(resume+suffix),/enabled/);
  assert.doesNotMatch(ask(review),sensitive);
  assert.match(ask(report),/Applied 1[\s\S]*Follow-ups • enabled/);
 });
}
for(const [preview,apply] of [
 ['preview unlink mistake 1','apply mistake link'],
 ['preview move mistake 2 to date 2026-12-14','apply goal correction'],
 ['preview move mistake 2 to goal 2','apply mistake link']
]){
 test('one changed supporting entry retires the pending invitation — '+preview,()=>{
  const {ask,open}=fixture(),other=open();
  assert.match(other.ask(preview),/apply /);
  assert.match(other.ask(apply),/saved/i);
  assert.doesNotMatch(ask(review),sensitive);
  assert.match(ask(report),/Applied 1/);
 });
}
test('unrelated evidence and progress leave the original private invitation valid',()=>{
 const {ask,open}=fixture(),other=open();
 other.ask('log mistake Unrelated');
 other.ask('worked on goal 2');
 const message=ask(review);
 assert.match(message,/Applied 1.*2026-12-16/);
 assert.doesNotMatch(message,/Unrelated|Track ideas/);
});
test('editing a past outcome across tabs updates the manual report and closes the old invitation',()=>{
 const {ask,open}=fixture(),other=open();
 other.ask('correct prevention goal 1 on 2026-12-16 to missed');
 assert.doesNotMatch(ask(review),sensitive);
 assert.match(ask(report),/Missed • 2026-12-16/);
});
for(const command of ['pause learning','disable goal coaching','hide practice for mistake 1','use planning only recaps','pause coaching for goal 1']){
 test('cross-session privacy blocks live and manual follow-ups — '+command,()=>{
  const {ask,open}=fixture();
  open().ask(command);
  assert.doesNotMatch(ask(review),sensitive);
  assert.doesNotMatch(ask(report),sensitive);
 });
}
