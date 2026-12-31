import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

const move='move rehearsal for goal 1 to Monday',confirm='confirm rehearsal move for goal 1';
const review='review rehearsal for goal 1',undo='undo rehearsal move';
function session(two=false){
 const data=new Map();
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 let day=2;
 const tab=()=>{
  const brain=T.brain('member',store,store,()=>new Date(2026,11,day,12).getTime());
  return q=>{const r=brain.respond(q);assert.equal(r?.private,true,q);return r.text;};
 };
 const ask=tab(),goals=two?[1,2]:[1];
 for(const q of ['learn my habits','enable goal coaching','enable mistake goal links','enable mistake practice','enable learning reminders','my goal is Review notes','my goal is Track ideas'])ask(q);
 for(const i of goals)for(const id of [2*i-1,2*i]){
  day=id+1;
  ask('log mistake '+(i===1?'Rush':'Delay'));
  ask('preview link mistake '+id+' to goal '+i);
  assert.match(ask('apply mistake link'),/Saved/);
 }
 day=7;
 for(const i of goals){
  ask('preview prevention for mistake '+(2*i)+' and goal '+i);
  ask('set prevention response to Read checklist');
  ask('set prevention aim to 4 days in 14 days');
  assert.match(ask('accept prevention plan'),/accepted/);
 }
 for(day of [7,9,14,16])for(const i of goals)ask('prevention goal '+i+' applied');
 day=21;
 ask('preview rehearsal for goal 1 on Wednesday for 10 minutes within 30 minutes');
 assert.match(ask('confirm rehearsal for goal 1'),/Reserved 2026-12-23/);
 day=22;
 return {ask,tab,snapshot:()=>JSON.stringify([...data])};
}
for(const q of ['no','cancel','never mind','cancel rehearsal','scratch that',confirm+' and apply']){
 test('withdraw the pending move and keep the original hold after '+q,()=>{
  const f=session(),before=f.snapshot();
  assert.match(f.ask(move),/confirm rehearsal move/);
  assert.match(f.ask(q),/cancelled|separately/);
  assert.match(f.ask(confirm),/Preview/);
  assert.match(f.ask(review),/Reserved 2026-12-23/);
  assert.equal(f.snapshot(),before);
 });
}
for(const changes of [['hide practice for mistake 1'],['hide practice for mistake 1','restore practice for mistake 1'],
 ['skip practice today','resume practice today'],['preview unlink mistake 1','apply mistake link']]){
 test('undo never reinstates a stale reservation after '+changes.join(', '),()=>{
  const f=session(),other=f.tab();
  f.ask(move);assert.match(f.ask(confirm),/Moved/);
  for(const q of changes)other(q);
  const before=f.snapshot(),reply=f.ask(undo);
  assert.match(reply,/No rehearsal booking undone/);
  assert.doesNotMatch(reply,/Read checklist|Rush|2026-/);
  assert.equal(f.snapshot(),before);
 });
}
test('moving cannot disclose that hidden practice uses the same response',()=>{
 const f=session(true);
 f.ask('preview rehearsal for goal 2 on Monday for 10 minutes within 30 minutes');
 assert.match(f.ask('confirm rehearsal for goal 2'),/Reserved 2026-12-28/);
 f.ask('hide practice for mistake 3');
 const prior=f.snapshot();
 for(const q of [move,'my plans changed for goal 1']){
  const reply=f.ask(q);
  assert.match(reply,/private reservation/i);
  assert.doesNotMatch(reply,/matching rehearsal|Read checklist|Delay|confirm rehearsal move/i);
 }
 assert.equal(f.snapshot(),prior);
});
