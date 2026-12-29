import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

const confirm='confirm step change for goal 1',undo='undo step change for goal 1';
const show='review steps for goal 1',hint=/private goal step/;
function session(){
 const data=new Map();
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 let day=1;
 const tab=()=>T.brain('member',store,store,()=>new Date(2026,11,day,12).getTime());
 const brain=tab();
 const ask=q=>{const r=brain.respond(q);assert.equal(r?.private,true,q);return r.text;};
 for(const q of ['learn my habits','enable goal coaching','my goal is Read'])brain.respond(q);
 const save=q=>{assert.match(ask(q),/confirm step change/);assert.match(ask(confirm),/saved/);};
 return {ask,tab,save,preview:()=>brain.recap(true,true),next:()=>day++,snapshot:()=>JSON.stringify([...data])};
}
for(const q of ['no','cancel','never mind','scratch that',confirm+' and remove it']){
 test('a withdrawn or mixed approval cannot add a step after '+q,()=>{
  const f=session(),before=f.snapshot();
  f.ask('add step for goal 1 Start');
  f.ask(q);
  assert.match(f.ask(confirm),/No matching/);
  assert.equal(f.snapshot(),before);
 });
}
test('a new goal with an identical name cannot inherit pending text',()=>{
 const f=session(),other=f.tab();
 f.ask('add step for goal 1 Private draft');
 other.respond('remove goal 1');other.respond('my goal is Read');
 const before=f.snapshot();
 assert.match(f.ask(confirm),/No matching/);
 assert.equal(f.snapshot(),before);
 assert.doesNotMatch(f.ask(show),/Private draft/);
});
test('clearing and recreating the same list cannot revive an earlier private step',()=>{
 const f=session(),other=f.tab();
 f.save('add step for goal 1 Old wording');
 f.save('revise step 1 for goal 1 to New wording');
 for(const q of ['clear steps for goal 1',confirm,'add step for goal 1 New wording',confirm])other.respond(q);
 assert.match(f.ask(undo),/No matching/);
 assert.doesNotMatch(f.ask(show),/Old wording/);
});
test('an independent same-day progress log survives undoing a completion',()=>{
 const f=session();
 f.save('add step for goal 1 Read notes');
 f.save('finish step 1 for goal 1');
 f.tab().respond('worked on goal 1');
 assert.match(f.ask(undo),/undone/);
 assert.match(f.ask(show),/0\/1 done/);
 assert.match(f.ask('what goals did i work on today'),/Read/);
});
test('resuming reminders that were never enabled cannot create consent',()=>{
 const f=session();
 f.save('add step for goal 1 Read notes');
 const before=f.snapshot();
 assert.match(f.ask('resume step reminders for goal 1'),/enable step reminders/);
 assert.doesNotMatch(f.preview(),hint);
 assert.equal(f.snapshot(),before);
});
test('temporary opt-in ends at the next local date',()=>{
 const f=session();
 f.save('add step for goal 1 Read notes');
 assert.match(f.ask('enable step reminders for goal 1 today'),/today only/);
 assert.match(f.preview(),hint);
 f.next();
 assert.doesNotMatch(f.preview(),hint);
 assert.match(f.ask(show),/Step reminders off/);
});
test('pausing only today preserves permission tomorrow',()=>{
 const f=session();
 f.save('add step for goal 1 Read notes');
 f.ask('enable step reminders for goal 1');
 f.ask('pause step reminders for goal 1 today');
 assert.doesNotMatch(f.preview(),hint);
 f.next();assert.match(f.preview(),hint);
});
test('step invitations follow the explicit coaching day',()=>{
 const f=session();
 f.save('add step for goal 1 Read notes');
 f.ask('enable step reminders for goal 1');
 f.ask('coach goal 1 on Wednesday');
 assert.doesNotMatch(f.preview(),hint);
 f.next();assert.match(f.preview(),hint);
});
