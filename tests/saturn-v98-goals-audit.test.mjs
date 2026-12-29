import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

const review='review smaller step for goal 1',plan='plan smaller step for goal 1';
function sample(){
 const data=new Map();
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 let day=1,brain;
 const reload=()=>{brain=T.brain('member',store,store,()=>new Date(2026,11,day,12).getTime());};
 reload();
 const ask=q=>{const r=brain.respond(q);assert.equal(r?.private,true,q);return r.text;};
 for(const q of ['learn my habits','enable goal coaching','my goal is Review notes','next step for goal 1 Read chapter'])brain.respond(q);
 for(;day<=5;day++){
  brain.respond('plan today Read chapter');
  brain.respond('estimate task 1 at '+(day<=2?10:30)+' minutes');
  if(day<=2){
   brain.respond('finish task 1');
   brain.respond('task 1 took 12 minutes');
   brain.respond('worked on goal 1');
  }
 }
 ask('enable smaller steps for goal 1');
 return {ask,reload,snapshot:()=>JSON.stringify([...data])};
}
for(const q of [plan+'?','forget smaller steps for goal 1?','pause smaller steps for goal 1?',
 'exclude 2026-12-02 from smaller steps for goal 1?']){
 test('questions leave task, evidence and consent unchanged: '+q,()=>{
  const f=sample();
  assert.match(f.ask(review),/Try 12 minutes/);
  const before=f.snapshot();
  assert.match(f.ask(q),/No changes made/);
  assert.match(f.ask(plan),/Review the current/);
  assert.equal(f.snapshot(),before);
 });
}
test('a question about undo leaves the real undo available',()=>{
 const f=sample();
 f.ask(review);assert.match(f.ask(plan),/Added a 12 min/);
 const before=f.snapshot();
 assert.match(f.ask('undo coached task?'),/Nothing changed/);
 assert.equal(f.snapshot(),before);
 assert.match(f.ask('undo coached task'),/Removed/);
 assert.match(f.ask(review),/Try 12 minutes/);
});
for(const q of ['cancel smaller step','cancel smaller step for goal 1','cancel']){
 test('withdraw only a pending smaller session via '+q,()=>{
  const f=sample();
  f.ask(review);const before=f.snapshot();
  assert.match(f.ask(q),/cancelled/);
  assert.match(f.ask(plan),/Review the current/);
  assert.equal(f.snapshot(),before);
 });
}
test('resuming a changed step never repeats the old title or silently opts in',()=>{
 const f=sample();
 f.ask('pause smaller steps for goal 1');
 f.ask('next step for goal 1 Read appendix');
 const before=f.snapshot(),reply=f.ask('resume smaller steps for goal 1');
 assert.match(reply,/step changed/);assert.doesNotMatch(reply,/read chapter/i);
 assert.equal(f.snapshot(),before);
 f.reload();assert.match(f.ask(review),/paused/);
});
test('overlapping coaching exclusions remain independent after reload',()=>{
 const f=sample();
 f.ask('exclude 2026-12-02 from smaller steps for goal 1');
 f.ask('exclude 2026-12-02 from coaching for goal 1');
 f.ask('exclude 2026-12-03 from smaller steps for goal 1');
 f.ask('restore 2026-12-02 for coaching for goal 1');
 f.reload();
 assert.match(f.ask(review),/2026-12-02 • excluded here/);
 f.ask('restore 2026-12-03 for smaller steps for goal 1');
 assert.doesNotMatch(f.ask(review),/Try 12 minutes/);
 f.ask('restore 2026-12-02 for smaller steps for goal 1');
 assert.match(f.ask(review),/Try 12 minutes/);
});
test('restoring an already included date does not claim a change',()=>{
 const f=sample(),before=f.snapshot();
 assert.match(f.ask('restore 2026-12-04 for smaller steps for goal 1'),/not excluded here/);
 assert.equal(f.snapshot(),before);
});
