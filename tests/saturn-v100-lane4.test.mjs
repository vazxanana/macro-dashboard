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
function cycle(){
 const f=page();f.log(2);f.log(4);f.at(7);
 f.private('preview prevention for mistake 2 and goal 1');f.private('set prevention response to Read checklist');
 f.private('set prevention aim to 4 days in 14 days');assert.match(f.private('accept prevention plan'),/accepted/);
 for(const [day,state] of [[7,'applied'],[8,'missed'],[9,'applied'],[10,'not needed'],[11,'applied'],[13,'missed'],[14,'applied'],[15,'missed'],[16,'applied'],[18,'missed']]){
  f.at(day);f.private('prevention goal 1 '+state);
  if(day===14)f.ask('worked on goal 1');
  if(day===15)f.private('set setback reason for goal 1 on 2026-12-15 to no time');
 }
 f.at(21);return f;
}
test('private preview uses repeated applications, never progress alone and adds no invitation',()=>{
 const f=cycle(),s=f.snapshot(),r=f.private(preview);
 assert.match(r,/Monday • 2 applied/);assert.match(r,/Earliest eligible rehearsal • Monday 2026-12-21 .*Read checklist/);
 assert.match(r,/small sample/);assert.equal(f.snapshot(),s);assert.doesNotMatch(f.recap(),/rehearsal|practice weekdays/i);
});
test('weekday drilldown cites both reports, independent progress and a return',()=>{
 const r=cycle().private(explain('Monday'));
 assert.match(r,/2026-12-07 • applied/);assert.match(r,/2026-12-14 • applied • progress also logged • reported return 2026-12-13 → 2026-12-14/);
 assert.match(r,/source options for goal 1 on 2026-12-14/);
});
test('recurring misses retain recorded reason and point to existing setback review',()=>{
 const r=cycle().private(explain('Tuesday'));
 assert.match(r,/2 missed/);assert.match(r,/2026-12-15 • missed \(no time\) • reported return 2026-12-15 → 2026-12-16/);
 assert.match(r,/review setbacks for goal 1/);
});
test('missing, not needed and mixed reports do not qualify',()=>{
 const f=cycle();assert.match(f.private(explain('Thursday')),/1 not needed • 1 unreported/);
 assert.match(f.private(explain('Friday')),/Mixed reports/);assert.match(f.private(explain('Saturday')),/2 unreported/);
});
test('one-time exception offers another supported day without saving a preference',()=>{
 const f=cycle(),r=f.private(preview+' except Monday');assert.match(r,/Earliest eligible rehearsal • Wednesday 2026-12-23/);
 assert.match(f.private(add),/Nothing added/);assert.match(f.private(preview),/Alternative • Wednesday/);
});
test('chosen coaching weekdays and deadlines override sample ordering',()=>{
 const f=cycle();f.private('coach goal 1 on Wednesday');assert.match(f.private(preview),/Earliest eligible rehearsal • Wednesday/);
 f.ask('set deadline for goal 1 2026-12-22');assert.match(f.private(preview),/Past the goal deadline[\s\S]*No supported rehearsal/);
});
test('retrospective exclusions and corrections remove unsupported candidates',()=>{
 const f=cycle();f.private('exclude week of 2026-12-07 in retrospective for goal 1');
 assert.match(f.private(preview),/No supported rehearsal/);assert.doesNotMatch(f.private(explain('Monday')),/2026-12-07/);
 const g=cycle();g.private(preview);g.private('correct prevention goal 1 on 2026-12-14 to missed');
 assert.match(g.private(add),/Nothing added/);assert.match(g.private(preview),/Earliest eligible rehearsal • Wednesday/);
});
test('no new cycle, outcomes or progress from adding and undoing a single rehearsal',()=>{
 const f=cycle(),review='review prevention for goal 1',before=f.private(review);
 assert.match(f.private(add),/Nothing added/);f.private(preview);assert.match(f.private(add),/Added one rehearsal/);
 assert.match(f.private(preview),/Already planned today/);assert.match(f.private(add),/Nothing added/);
 assert.match(f.private('undo coached task'),/Removed/);assert.equal(f.private(review),before);
});
test('cancellation, clock expiry, revised workload and questions prevent approval',()=>{
 for(const q of ['cancel practice weekday preview','expire','plan today Other','question']){
  const f=cycle();f.private(preview);const snap=f.snapshot();
  if(q==='expire')f.time+=120000;else if(q!=='question')f.ask(q);
  assert.match(f.private(add+(q==='question'?'?':'')),/Nothing added/,q);
  if(q!=='plan today Other')assert.equal(f.snapshot(),snap);
 }
});
test('privacy, hidden labels, lost explicit links and goal pauses suppress details',()=>{
 for(const q of ['pause learning','skip practice today','use planning only recaps','hide practice for mistake 1','pause coaching for goal 1','disable mistake goal links','forget linked mistakes for goal 1']){
  const f=cycle();f.private(preview);f.ask(q);for(const cmd of [preview,add,explain('Tuesday')])assert.doesNotMatch(f.private(cmd),/Read checklist|2026-12-|Rush|Added one/i,q);
 }
});
test('stale sessions never establish a recommended day',()=>{
 const f=cycle();f.at(31);assert.match(f.private(preview),/older than 14 days[\s\S]*No supported rehearsal/);
});
test('same-day progress prevents duplicates and failed saves are reported',()=>{
 const f=cycle();f.ask('worked on goal 1');assert.match(f.private(preview),/Already logged today[\s\S]*Earliest eligible rehearsal • Wednesday/);
 const g=cycle();g.private(preview);g.fail=true;assert.match(g.private(add),/Could not save/);g.fail=false;
 assert.match(g.private(preview),/Earliest eligible rehearsal • Monday/);
});
