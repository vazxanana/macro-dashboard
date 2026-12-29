import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

const suffix=' rehearsal evidence for goal 1 on 2026-12-21';
const exclude='exclude'+suffix,restore='restore'+suffix,compare='compare'+suffix;
const undo='undo rehearsal evidence change';
const link='link practice check-in 2026-12-21 to rehearsal for goal 1 on 2026-12-21';
const approve='confirm rehearsal link';
function session(){
 const data=new Map();
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 let day=2;
 const tab=()=>{
  const brain=T.brain('member',store,store,()=>new Date(2026,11,day,12).getTime());
  return q=>{const r=brain.respond(q);assert.equal(r?.private,true,q);return r.text;};
 };
 const ask=tab();
 for(const q of ['learn my habits','enable goal coaching','enable mistake goal links','enable mistake practice','my goal is Review notes'])ask(q);
 for(const id of [1,2]){
  day=id*2;
  ask('log mistake Rush');ask('preview link mistake '+id+' to goal 1');
  assert.match(ask('apply mistake link'),/Saved/);
 }
 day=7;
 ask('preview prevention for mistake 2 and goal 1');
 ask('set prevention response to Read checklist');
 ask('set prevention aim to 4 days in 14 days');
 assert.match(ask('accept prevention plan'),/accepted/);
 for(day of [7,14])ask('prevention goal 1 applied');
 day=21;
 ask('preview rehearsal for goal 1 on today for 10 minutes within 30 minutes');
 assert.match(ask('confirm rehearsal for goal 1'),/Added one/);
 ask('preview practice for mistake 1 with Read checklist');
 ask('start practice plan');ask('practice check-in helped');
 ask(link);assert.match(ask(approve),/Linked/);
 return {ask,tab,snapshot:()=>JSON.stringify([...data])};
}
for(const initial of ['exclude','restore']){
 test('a stale undo cannot overwrite a newer '+initial+' in another tab',()=>{
  const f=session(),other=f.tab();
  if(initial==='restore')f.ask(exclude);
  const first=initial==='exclude'?exclude:restore,second=initial==='exclude'?restore:exclude;
  f.ask(first);other(second);other(first);
  const before=f.snapshot();
  assert.match(f.ask(undo),/evidence changed/i);
  assert.equal(f.snapshot(),before);
  assert.match(f.tab()(compare),initial==='exclude'?/currently excluded/:/currently included/);
  assert.match(other(undo),/Change undone/);
 });
}
test('unlinking and relinking the same outcome invalidates the old restoration undo',()=>{
 const f=session(),other=f.tab();
 f.ask(exclude);f.ask(restore);
 other('unlink rehearsal outcome for goal 1 on 2026-12-21');
 other(link);assert.match(other(approve),/Linked/);
 assert.match(f.ask(undo),/evidence changed/i);
 assert.match(f.tab()(compare),/currently included/);
});
test('an undo rejected while a source is hidden cannot be replayed later',()=>{
 const f=session();
 f.ask('worked on goal 1');f.ask(exclude);
 f.ask('exclude 2026-12-21 from coaching for goal 1');
 assert.match(f.ask(undo),/Choose a visible rehearsal/);
 f.ask('restore 2026-12-21 for coaching for goal 1');
 assert.match(f.ask(undo),/No recent/);
 assert.match(f.ask(compare),/currently excluded/);
});
test('an undo rejected after a correction cannot revive when the rating is changed back',()=>{
 const f=session();
 f.ask(exclude);f.ask('correct practice 2026-12-21 to stuck');
 assert.match(f.ask(undo),/evidence changed/i);
 f.ask('correct practice 2026-12-21 to helped');
 assert.match(f.ask(undo),/No recent/);
 assert.match(f.ask(compare),/currently excluded/);
});
