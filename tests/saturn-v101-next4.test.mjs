import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

function page(){
 const data=new Map(),f={time:new Date(2026,11,1,12).getTime()};
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>{if(f.fail)throw Error('full');data.set(k,v)},removeItem:k=>data.delete(k)});
 let brain;
 f.tab=()=>T.brain('member',store,store,()=>f.time);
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
function cycle(second=false,first=2){
 const f=page();f.log(first);f.log(4);if(second){f.log(5,2,'Delay');f.log(6,2,'Delay')}f.at(7);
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
const show='rehearsal debrief for goal 1',link='link practice check-in 2026-12-21 to rehearsal for goal 1 on 2026-12-21',approve='confirm rehearsal link',unlink='unlink rehearsal outcome for goal 1 on 2026-12-21';
function session(response='Read checklist',state='helped'){
 const f=cycle();f.private(today);assert.match(f.private(confirm),/Added one/);
 f.private('preview practice for mistake 1 with '+response);assert.match(f.private('start practice plan'),/Practice started/);
 f.private('practice check-in '+state);return f;
}
function linked(){
 const f=session();assert.match(f.private(link),/confirm rehearsal link/);
 assert.match(f.private(approve),/Linked/);return f;
}
test('no result inferred from completed time, progress or same-day practice alone',()=>{
 const f=session();f.ask('finish task 1');f.ask('task 1 took 8 minutes');f.ask('worked on goal 1');
 const s=f.snapshot(),r=f.private(show);assert.match(r,/finished • planned 10 min • recorded 8 min • goal progress logged/);
 assert.match(r,/No outcome linked/);assert.match(r,/Available check-ins • 2026-12-21 helped/);
 assert.equal(f.snapshot(),s);
});
test('hold, copied title, undone task and different goal never identify a session',()=>{
 const f=reserved();assert.match(f.private(show),/No matching scheduled/);
 const g=cycle();g.private(today);g.private(confirm);g.private(undo);g.ask('plan today Rehearse — Read checklist');
 assert.match(g.private(show),/No matching scheduled/);assert.doesNotMatch(session().private('rehearsal debrief for goal 2'),/Read checklist/);
});
test('a link is a two-step private choice that persists without marking the task complete',()=>{
 const f=session(),s=f.snapshot();assert.match(f.private(link),/Link 2026-12-21 “helped”/);assert.equal(f.snapshot(),s);
 f.private(approve);f.reload();assert.match(f.private(show),/Task still open[\s\S]*Your linked check-in • 2026-12-21 • helped/);
 assert.match(f.private(link),/Already linked/);
});
test('correction and removal follow the source without reviving a deleted link',()=>{
 const f=linked();f.private('correct practice 2026-12-21 to stuck');assert.match(f.private(show),/linked check-in .*stuck[\s\S]*What got in the way/);
 f.private('remove practice check-in 2026-12-21');f.private('practice check-in helped');
 assert.match(f.private(show),/No outcome linked/);
});
test('replacement preview preserves the original and unlink retains both reports',()=>{
 const f=linked();f.at(22);f.private('practice check-in skipped');
 const next=link.replace('12-21','12-22');assert.match(f.private(next),/Replace .*helped.*skipped/);
 f.private('cancel rehearsal link');assert.match(f.private(show),/linked check-in .*helped/);
 f.private(next);f.private(approve);assert.match(f.private(show),/skip gives no evidence/);
 assert.match(f.private(unlink),/unlinked/);assert.match(f.private(show),/Available check-ins .*helped.*skipped/);
});
test('compares matched completed dates without counting the rehearsal day or today',()=>{
 const f=session();f.ask('worked on goal 1');f.at(22);f.ask('worked on goal 1');f.log(23);f.log(24);
 const r=f.private(show);assert.match(r,/2 completed dates each/);assert.match(r,/Before • 0 linked mistake dates • 0 progress dates • 2026-12-19, 2026-12-20/);
 assert.match(r,/After • 1 linked mistake date • 1 progress date • 2026-12-22 \(progress\), 2026-12-23 #3/);
 assert.match(r,/cannot establish/);
});
test('same-day review is cautious and unmatched practice wording does not qualify',()=>{
 const f=session('Other action');const r=f.private(show);assert.match(r,/No paired completed dates/);
 assert.doesNotMatch(r,/Other action|2026-12-21 helped/);assert.match(f.private(link),/Choose a current matching/);
});
test('a subsequent rehearsal bounds the earlier one and older sessions are addressable',()=>{
 const f=session();f.at(23);f.private(today);assert.match(f.private(confirm),/Added one/);f.private('practice check-in stuck');
 assert.match(f.private(link.replace('12-21','12-23')),/before another rehearsal/);
 assert.match(f.private(show),/rehearsal 2026-12-23/);assert.match(f.private(show+' on 2026-12-21'),/rehearsal 2026-12-21/);
});
test('stale approvals, clock changes, questions and cancellation do not attach outcomes',()=>{
 for(const q of ['expire','back','reload','cancel rehearsal link','correct practice 2026-12-21 to stuck','question']){
  const f=session();f.private(link);
  if(q==='expire')f.time+=120000;else if(q==='back')f.time-=1;else if(q==='reload')f.reload();else if(q!=='question')f.ask(q);
  assert.doesNotMatch(f.private(approve+(q==='question'?'?':'')),/Linked/);assert.match(f.private(show),/No outcome linked/);
 }
 const f=linked();f.private(unlink+'?');assert.match(f.private(show),/Your linked/);
});
test('privacy, hiding, erased links and excluded dates withhold evidence',()=>{
 for(const q of ['pause learning','skip practice today','pause coaching for goal 1','hide practice for mistake 1','use planning only recaps','forget linked mistakes for goal 1','forget mistake practice']){
  const f=linked();if(q.startsWith('hide'))f.private('forget practice plan');
  f.ask(q);assert.doesNotMatch(f.private(show),/2026-|Read checklist|helped/,q);
 }
 const f=linked();f.at(28);f.private('exclude week of 2026-12-21 in retrospective for goal 1');assert.doesNotMatch(f.private(show),/Read checklist|helped/);
});
test('failed approval and unlink writes preserve prior state',()=>{
 const f=session();f.private(link);f.fail=true;assert.match(f.private(approve),/Could not save/);f.fail=false;
 assert.match(f.private(show),/No outcome linked/);f.private(link);f.private(approve);f.fail=true;
 assert.match(f.private(unlink),/Could not save/);f.fail=false;assert.match(f.private(show),/Your linked/);
});
test('untimed approved rehearsals support debrief and edits do not silently relabel it',()=>{
 const f=cycle();f.private(preview);f.private(add);assert.match(f.private(show),/Task still open/);
 f.ask('edit task 1 Unrelated');assert.match(f.private(show),/task or response changed/);
});
