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
 for(const [day,state] of [[7,'applied'],[8,'missed'],[9,'applied'],[10,'applied'],[11,'applied'],[13,'missed'],[14,'applied'],[15,'missed'],[16,'applied'],[17,'applied'],[18,'missed']]){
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
const ask='suggest my next rehearsal for goal 1',tip=/Optional next session/;
function sample(...ratings){
 const f=session('Read checklist',ratings[0]);
 for(const [j,state] of ratings.entries()){
  const n=[21,23,24][j];
  if(j){
   f.at(n);f.private(today);assert.match(f.private(confirm),/Added one/);
   f.private('practice check-in '+state);
  }
  f.ask('finish task 1');f.ask('task 1 took '+(8+j)+' minutes');
  assert.match(f.private(link.replaceAll('12-21','12-'+n)),/confirm rehearsal link/);
  assert.match(f.private(approve),/Linked/);
 }
 return f;
}
test('helpful repeats cite the response, dated evidence and measured time range',()=>{
 const f=sample('helped','helped'),r=f.private(ask);
 assert.match(r,/2 of 2 linked attempts/);assert.match(r,/2026-12-21 • check-in 2026-12-21 • helped/);
 assert.match(r,/Rehearse “Read checklist” once/);assert.match(r,/8–9 min/);
 assert.match(f.private(show),/review rehearsal feedback/);
});
test('repeated friction suggests a smaller trial with a helpful counterexample',()=>{
 const r=sample('stuck','helped','stuck').private('what should I rehearse next for goal 1?');
 assert.match(r,/Counterexamples\nRehearsal 2026-12-23 .*helped/);
 assert.match(r,/practice just its first action/);assert.match(r,/Compare with 2026-12-23/);
});
test('helpful majority cites a contrary date and a specific source command',()=>{
 const f=sample('stuck','helped','helped'),r=f.private(ask);
 assert.match(r,/Counterexamples\nRehearsal 2026-12-21 .*stuck/);
 assert.match(r,/2 of 3 linked attempts/);assert.match(r,/rehearsal debrief for goal 1 on 2026-12-21/);
 assert.match(r,/9–10 min/);
});
test('even split never picks a winner',()=>{
 const r=sample('helped','stuck').private(ask);assert.match(r,/Even split/);assert.doesNotMatch(r,tip);
});
test('latest contrary attempt suppresses a majority suggestion',()=>{
 const r=sample('helped','helped','stuck').private(ask);assert.match(r,/latest attempt contradicts/);assert.doesNotMatch(r,tip);
});
test('skips and unlinked outcomes are distinct and cannot establish effectiveness',()=>{
 const f=sample('helped','skipped','helped');f.private(unlink);
 const r=f.private(ask);assert.match(r,/Helped 1 • stuck 0 • skipped 1 • no linked rating 1/);
 assert.match(r,/Unrated rehearsal dates • 2026-12-21/);assert.doesNotMatch(r,tip);
});
test('corrections and removals change coaching immediately across reload',()=>{
 const f=sample('helped','helped');f.private('correct practice 2026-12-23 to stuck');f.reload();
 assert.match(f.private(ask),/Even split/);f.private('remove practice check-in 2026-12-23');
 assert.match(f.private(ask),/Need linked attempts/);
});
test('stale attempts and expired records do not drive new suggestions',()=>{
 const f=sample('helped','helped');f.at(31);
 assert.match(f.private(ask),/past seven days/);assert.doesNotMatch(f.private(ask),tip);
 f.at(38);assert.doesNotMatch(f.private(ask),/Read checklist|Optional next session/);
});
test('privacy gates and source exclusions prevent disclosure',()=>{
 for(const q of ['pause learning','pause coaching for goal 1','skip practice today','use planning only recaps','forget linked mistakes for goal 1','forget mistake practice']){
  const f=sample('helped','helped');f.ask(q);assert.doesNotMatch(f.private(ask),/Read checklist|2026-|Optional next session/,q);
 }
 const g=sample('helped','helped');g.at(28);g.private('exclude week of 2026-12-21 in retrospective for goal 1');
 assert.doesNotMatch(g.private(ask),/2026-12-2|Optional next session/);
});
test('unrelated goals and ordinary matching tasks cannot supply feedback',()=>{
 const f=sample('helped');f.at(22);f.ask('plan today Rehearse — Read checklist');f.private('practice check-in helped');
 assert.match(f.private(ask),/Helped 1/);assert.doesNotMatch(f.private('suggest next rehearsal for goal 2'),/Read checklist|2026-/);
});
test('reading the comparison leaves an unconfirmed link untouched',()=>{
 const f=session();f.private(link);assert.match(f.private(ask),/no linked rating 1/);assert.match(f.private(approve),/Linked/);
});
test('coaching is on demand and leaves stored data and reminders unchanged',()=>{
 const f=sample('helped','helped'),s=f.snapshot();const r=f.private(ask);
 assert.equal(f.private('review rehearsal feedback for goal 1'),r);assert.equal(f.snapshot(),s);
 assert.doesNotMatch(f.preview(),/Optional next session|Read checklist|linked attempts/);
});
