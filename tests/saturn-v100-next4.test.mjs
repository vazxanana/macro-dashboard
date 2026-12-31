import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

function page(){
 const data=new Map(),f={time:new Date(2026,11,1,12).getTime()};
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>{if(f.fail)throw Error('full');data.set(k,v)},removeItem:k=>data.delete(k)});
 let brain;
 f.reload=()=>{brain=T.brain('member',store,store,()=>f.time)};f.reload();
 f.at=(day,hour=12)=>{f.time=new Date(2026,11,day,hour).getTime()};
 f.ask=q=>brain.respond(q)?.text;
 f.private=q=>{const r=brain.respond(q);assert.equal(r?.private,true,q);return r.text};
 f.snapshot=()=>JSON.stringify([...data]);f.preview=()=>brain.recap(true,true);
 f.recap=()=>brain.recap(true);
 let n=0;
 f.log=(day,goal=1,label='Rush')=>{
  f.at(day);assert.match(f.ask('log mistake '+label),/Logged/);n++;
  if(goal){f.ask('preview link mistake '+n+' to goal '+goal);assert.match(f.ask('apply mistake link'),/Saved/)}
 };
 for(const q of ['learn my habits','enable goal coaching','enable mistake goal links','enable mistake practice','enable learning reminders','my goal is Review notes','my goal is Track ideas'])f.ask(q);
 return f;
}
const preview='preview practice weekdays for goal 1',add='add practice rehearsal for goal 1';
const explain=name=>'explain '+name+' practice for goal 1';
function cycle(second=false){
 const f=page();f.log(2);f.log(4);if(second){f.log(5,2,'Delay');f.log(6,2,'Delay')}f.at(7);
 f.private('preview prevention for mistake 2 and goal 1');f.private('set prevention response to Read checklist');
 f.private('set prevention aim to 4 days in 14 days');assert.match(f.private('accept prevention plan'),/accepted/);
 if(second){
  f.private('preview prevention for mistake 4 and goal 2');f.private('set prevention response to Read checklist');
  f.private('set prevention aim to 4 days in 14 days');assert.match(f.private('accept prevention plan'),/accepted/);
 }
 for(const [day,state] of [[7,'applied'],[8,'missed'],[9,'applied'],[10,'not needed'],[11,'applied'],[13,'missed'],[14,'applied'],[15,'missed'],[16,'applied'],[18,'missed']]){
  f.at(day);f.private('prevention goal 1 '+state);
  if(second)f.private('prevention goal 2 '+state);
  if(day===14)f.ask('worked on goal 1');
  if(day===15)f.private('set setback reason for goal 1 on 2026-12-15 to no time');
 }
 f.at(21);return f;
}
const draft='preview rehearsal for goal 1 on Wednesday for 10 minutes within 30 minutes',today=draft.replace('Wednesday','today');
const confirm='confirm rehearsal for goal 1',review='review rehearsal for goal 1',release='release rehearsal for goal 1',undo='undo rehearsal booking';
function reserved(){
 const f=cycle();f.private(draft);assert.match(f.private(confirm),/Reserved 2026-12-23/);return f;
}
test('weekday or date selects the same supported rehearsal and shows sources without writes',()=>{
 const f=cycle(),s=f.snapshot(),r=f.private(draft);
 assert.equal(r,f.private(draft.replace('Wednesday','2026-12-23')));
 assert.match(r,/Wednesday 2026-12-23 • 10 min • Rehearse — Read checklist/);
 assert.match(r,/2026-12-09 and 2026-12-16/);assert.match(r,/20 min left/);assert.equal(f.snapshot(),s);
});
test('unsupported, past and invalid budget requests never arm a booking',()=>{
 for(const q of [draft.replace('Wednesday','Tuesday'),draft.replace('Wednesday','2026-12-20'),draft.replace('10 minutes','31 minutes'),draft.replace('10 minutes','0 minutes')]){
  const f=cycle();f.private(draft);assert.doesNotMatch(f.private(q),/confirm rehearsal/);assert.doesNotMatch(f.private(confirm),/Reserved/);
 }
});
test('approval must be explicit, fresh and uncancelled',()=>{
 for(const action of ['expire','cancel rehearsal preview','reload','question']){
  const f=cycle();const s=f.snapshot();f.private(draft);
  if(action==='expire')f.time+=120000;else if(action==='reload')f.reload();else if(action!=='question')f.private(action);
  assert.doesNotMatch(f.private(confirm+(action==='question'?'?':'')),/Reserved/);assert.equal(f.snapshot(),s);
 }
});
test('saved one-day hold survives reload, blocks duplicates and never creates a task by itself',()=>{
 const f=reserved();f.reload();assert.match(f.private(review),/Reserved 2026-12-23/);
 assert.match(f.private(draft),/Reserved 2026-12-23/);assert.doesNotMatch(f.private(add),/Added/);
 f.at(23);assert.match(f.private('preview daily capacity for 30 minutes'),/0 unfinished tasks and 1 reservation.*10 known minutes/);
 f.at(24);assert.match(f.private(review),/No saved/);
 const g=cycle(true);g.private(draft);g.private(confirm);
 assert.match(g.private(draft.replace('goal 1','goal 2')),/Matching rehearsal already reserved/);
});
test('review on the selected day rechecks workload and converts one reservation to one timed task',()=>{
 const f=reserved();f.at(23);assert.match(f.private(confirm),/Preview/);
 assert.match(f.private(review),/Add one task today/);assert.match(f.private(confirm),/Added one 10 min/);
 assert.match(f.private('preview daily capacity for 30 minutes'),/1 unfinished task and 0 reservations.*10 known minutes/);
 assert.match(f.private(today),/Already planned today/);assert.doesNotMatch(f.private(confirm),/Added/);
});
test('undo restores the prior reservation when a timed task is withdrawn',()=>{
 const f=reserved();f.at(23);f.private(review);f.private(confirm);assert.match(f.private(undo),/undone/);
 assert.match(f.private(review),/Add one task today/);assert.match(f.private(undo),/No recent/);
});
test('future reservation can be undone or released after reload without erasing reports',()=>{
 const f=reserved();assert.match(f.private(undo),/undone/);assert.match(f.private(review),/No saved/);
 f.private(draft);f.private(confirm);f.reload();assert.match(f.private(release+'?'),/direct command/);
 assert.match(f.private(release),/released/);assert.match(f.private(explain('Wednesday')),/2 applied/);
});
test('unknown estimates and exact shortfall keep the held date available for revision',()=>{
 const f=reserved();f.at(23);f.ask('plan today Other');assert.match(f.private(review),/Estimate unfinished/);
 f.ask('estimate task 1 at 25 minutes');assert.match(f.private(review),/Short by 5 min/);
 f.ask('estimate task 1 at 20 minutes');assert.match(f.private(review),/0 min left/);
});
test('today accepts one timed rehearsal, avoids ordinary matching tasks and protects edited work from undo',()=>{
 const f=cycle();f.private(today);assert.match(f.private(confirm),/Added one 10 min/);
 f.ask('estimate task 1 at 15 minutes');assert.match(f.private(undo),/Plan changed/);
 const g=cycle();g.ask('plan today Read checklist');assert.match(g.private(today),/Already planned/);
});
test('edits to workload or evidence and privacy changes invalidate approval',()=>{
 for(const q of ['plan today Other','correct prevention goal 1 on 2026-12-16 to missed','pause learning','skip practice today','pause coaching for goal 1','hide practice for mistake 1','use planning only recaps']){
  const f=cycle();f.private(draft);f.ask(q);assert.doesNotMatch(f.private(confirm),/Reserved|Read checklist|2026-12-23/,q);
 }
});
test('failed saves and failed undo leave the prior state intact',()=>{
 const f=cycle();f.private(draft);f.fail=true;assert.match(f.private(confirm),/Could not save/);
 f.fail=false;assert.match(f.private(review),/No saved/);f.private(draft);f.private(confirm);f.fail=true;
 assert.match(f.private(undo),/Could not undo/);f.fail=false;assert.match(f.private(undo),/undone/);
});
test('late starts cannot exceed local midnight',()=>{
 const f=cycle();f.time=new Date(2026,11,21,23,55).getTime();
 assert.match(f.private(today),/Short by 5 min/);
});
