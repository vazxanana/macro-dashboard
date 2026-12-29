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
const suffix=' rehearsal evidence for goal 1 on 2026-12-24',compare='compare'+suffix,exclude='exclude'+suffix,restore='restore'+suffix,back='undo rehearsal evidence change';
const mixed=()=>sample('helped','helped','stuck');
test('dispute compares a contrary latest check-in without writes',()=>{
 const f=mixed(),before=f.snapshot(),r=f.private('dispute'+suffix);
 assert.match(r,/check-in 2026-12-24 • stuck/);assert.match(r,/With this event • Helped 2 • stuck 1 .*latest attempt contradicts/);
 assert.match(r,/Without this event • Helped 2 • stuck 0 .*Repeat the response once/);
 assert.match(r,/changes the coaching decision/);assert.equal(f.snapshot(),before);assert.doesNotMatch(f.private(ask),tip);
});
test('removing a necessary attempt exposes the minimum sample',()=>{
 const f=sample('stuck','stuck'),r=f.private(compare.replace('24','23'));
 assert.match(r,/Practice only the first action/);assert.match(r,/Without this event .*Need linked attempts/);
});
test('unchanged recommendation still shows changed duration range',()=>{
 const f=sample('helped','helped','helped'),r=f.private(compare);
 assert.match(r,/8–10 min/);assert.match(r,/8–9 min/);assert.match(r,/Same coaching decision/);
});
test('exclusion persists while preserving the linked source and debrief',()=>{
 const f=mixed();assert.match(f.private(exclude),/Excluded from coaching/);f.reload();
 const r=f.private(ask);assert.match(r,tip);assert.match(r,/Excluded from coaching • 2026-12-24/);
 assert.match(f.private(show),/Excluded from coaching[\s\S]*linked check-in .*stuck/);
 assert.match(f.private(compare),/currently excluded/);
});
test('other exclusions remain fixed while comparing a selected date',()=>{
 const f=mixed();f.private(exclude.replace('24','21'));const r=f.private(compare);
 assert.match(r,/With this event • Helped 1 • stuck 1/);assert.match(r,/Without this event • Helped 1 • stuck 0/);
 assert.doesNotMatch(f.private(ask),tip);
});
test('restore and undo each reverse one decision without duplicate writes',()=>{
 const f=mixed();f.private(exclude);assert.match(f.private(exclude),/Already excluded/);
 assert.match(f.private(back),/Change undone/);assert.doesNotMatch(f.private(ask),tip);assert.match(f.private(back),/No recent/);
 f.private(exclude);assert.match(f.private(restore),/Included in/);f.private(back);assert.match(f.private(ask),tip);
});
test('corrected source stays excluded until explicit restoration and blocks stale undo',()=>{
 const f=mixed();f.private(exclude);f.private('correct practice 2026-12-24 to helped');
 assert.match(f.private(back),/evidence changed/);assert.match(f.private(compare),/helped • currently excluded/);
 assert.match(f.private(ask),/Helped 2/);f.private(restore);assert.match(f.private(ask),/Helped 3/);
});
test('a new outcome link never inherits the disputed source setting',()=>{
 const f=mixed();f.private(exclude);f.at(25);f.private('practice check-in helped');
 f.private('link practice check-in 2026-12-25 to rehearsal for goal 1 on 2026-12-24');f.private(approve);
 assert.match(f.private(compare),/check-in 2026-12-25 • helped • currently included/);
 assert.match(f.private(ask),/Helped 3/);
});
test('removed and nonexistent sources cannot be disputed',()=>{
 const f=mixed();f.private(exclude);f.private('remove practice check-in 2026-12-24');
 assert.match(f.private(compare),/Choose a visible rehearsal/);assert.doesNotMatch(f.private(ask),/Excluded from coaching/);
 assert.match(f.private(exclude.replace('24','32')),/Choose a visible rehearsal/);
});
test('questions and expired undo cannot mutate coaching',()=>{
 const f=mixed(),s=f.snapshot();f.private(exclude+'?');assert.equal(f.snapshot(),s);
 f.private(exclude);const saved=f.snapshot();f.private(restore+'?');f.private(back+'?');assert.equal(f.snapshot(),saved);
 f.time+=120000;assert.match(f.private(back),/No recent/);assert.match(f.private(ask),tip);
});
test('privacy settings, hidden dates and unrelated goals withhold comparison',()=>{
 for(const q of ['pause learning','pause coaching for goal 1','use planning only recaps','skip practice today','forget linked mistakes for goal 1','forget mistake practice']){
  const f=mixed();f.ask(q);for(const cmd of [compare,exclude])assert.doesNotMatch(f.private(cmd),/2026-|stuck|helped/,q);
 }
 const g=mixed();assert.doesNotMatch(g.private(compare.replace('goal 1','goal 2')),/2026-|stuck|helped/);
 g.at(28);g.private('exclude week of 2026-12-21 in retrospective for goal 1');assert.doesNotMatch(g.private(compare),/2026-|stuck|helped/);
});
test('storage failures keep the original decision and permit undo retry',()=>{
 const f=mixed();f.fail=true;assert.match(f.private(exclude),/Could not save/);f.fail=false;
 assert.doesNotMatch(f.private(ask),tip);f.private(exclude);f.fail=true;assert.match(f.private(back),/Could not save/);
 f.fail=false;assert.match(f.private(back),/undone/);
});
