import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

const preview='preview practice weekdays for goal 1',add='add practice rehearsal for goal 1';
function session(){
 const data=new Map();
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 let day=2;
 const tab=()=>{
  const brain=T.brain('member',store,store,()=>new Date(2026,11,day,12).getTime());
  return q=>{const r=brain.respond(q);assert.equal(r?.private,true,q);return r.text;};
 };
 const ask=tab();
 for(const q of ['learn my habits','enable goal coaching','enable mistake goal links','enable mistake practice','enable learning reminders','my goal is Review notes'])ask(q);
 const log=id=>{
  ask('log mistake Rush');ask('preview link mistake '+id+' to goal 1');
  assert.match(ask('apply mistake link'),/Saved/);
 };
 log(1);day=4;log(2);day=7;
 ask('preview prevention for mistake 2 and goal 1');
 ask('set prevention response to Read checklist');
 ask('set prevention aim to 4 days in 14 days');
 assert.match(ask('accept prevention plan'),/accepted/);
 for(day of [7,9,14,16])ask('prevention goal 1 applied');
 day=21;
 return {ask,log,tab,at:n=>{day=n;},snapshot:()=>JSON.stringify([...data])};
}

for(const [off,on] of [['skip practice today','resume practice today'],['disable mistake practice','enable mistake practice']]){
 for(const other of [false,true]){
  test('require fresh weekday evidence after '+off+(other?' in another tab':''),()=>{
   const f=session(),settings=other?f.tab():f.ask;
   assert.match(f.ask(preview),/Monday 2026-12-21/);
   settings(off);settings(on);
   const before=f.snapshot();
   assert.match(f.ask(add),/Nothing added/);
   assert.equal(f.snapshot(),before);
   assert.match(f.ask(preview),/Read checklist/);
   assert.match(f.ask(add),/Added one rehearsal/);
   assert.match(f.ask('undo coached task'),/Removed/);
  });
 }
}
test('hiding and restoring a label retires the open rehearsal',()=>{
 const f=session();
 assert.match(f.ask(preview),/Read checklist/);
 f.ask('hide practice for mistake 1');
 f.ask('restore practice for mistake 1');
 const before=f.snapshot();
 assert.match(f.ask(add),/Nothing added/);
 assert.equal(f.snapshot(),before);
 assert.match(f.ask(preview),/Read checklist/);
});
test('a new link today cannot substitute for a second completed linked date',()=>{
 const f=session();
 f.ask('preview unlink mistake 1');
 f.ask('apply mistake link');
 f.log(3);
 const before=f.snapshot();
 for(const command of [preview,'explain Monday practice for goal 1',add]){
  const text=f.ask(command);
  assert.match(text,/Only completed dates count/);
  assert.doesNotMatch(text,/Rush|Read checklist|Added one rehearsal/);
 }
 assert.equal(f.snapshot(),before);
 f.at(22);
 assert.match(f.ask(preview),/Wednesday 2026-12-23/);
});
test('a hide and restore in another tab still retires the original approval',()=>{
 const f=session(),other=f.tab();
 assert.match(f.ask(preview),/Read checklist/);
 assert.match(other('hide practice for mistake 1'),/Hidden from practice/);
 assert.match(other('restore practice for mistake 1'),/restored/);
 const before=f.snapshot();
 assert.match(f.ask(add),/Nothing added/);
 assert.equal(f.snapshot(),before);
 assert.match(f.ask(preview),/Read checklist/);
});
