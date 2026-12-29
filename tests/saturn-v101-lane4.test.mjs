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
const changed='my plans changed for goal 1',move='move rehearsal for goal 1 to Monday',yes='confirm rehearsal move for goal 1',back='undo rehearsal move';
function later(){
 const f=reserved();f.at(22);return f;
}
test('plans changed finds the earliest different supported day without releasing or saving',()=>{
 const f=later(),s=f.snapshot(),r=f.private(changed);
 assert.match(r,/Reserved 2026-12-23 • 10 min → 2026-12-28/);
 assert.match(r,/Applied on 2026-12-07 and 2026-12-14/);assert.match(r,/original stays until confirmation/);
 assert.equal(f.snapshot(),s);assert.match(f.private(review),/Reserved 2026-12-23/);
});
test('explicit date and weekday agree and a revised budget survives confirmation and reload',()=>{
 const f=later(),r=f.private(move+' within 45 minutes');
 assert.match(r,/daily budget 30 → 45 min/);
 assert.equal(f.private('reschedule rehearsal for goal 1 to 2026-12-28 within 45 minutes'),r);
 assert.match(f.private(yes),/Moved from 2026-12-23.*Reserved 2026-12-28/);
 f.reload();f.at(23);assert.match(f.private('preview daily capacity for 60 minutes'),/0 reservations/);
 f.at(28);assert.match(f.private(review),/45 min budget • 35 min left/);
});
test('undo restores the original date and budget, and is single use',()=>{
 const f=later();f.private(move+' within 40 minutes');f.private(yes);
 assert.match(f.private(back),/undone/);assert.match(f.private(back),/No recent/);
 f.at(23);assert.match(f.private(review),/30 min budget • 20 min left/);
});
test('moving to today converts once, with undo restoring the future hold',()=>{
 const f=reserved();assert.match(f.private('reschedule rehearsal for goal 1 to today'),/Add one task today/);
 assert.match(f.private(yes),/Added one 10 min/);assert.match(f.private(yes),/No saved/);
 assert.match(f.private('preview daily capacity for 30 minutes'),/1 unfinished task and 0 reservations/);
 assert.match(f.private(back),/undone/);assert.match(f.private(review),/Reserved 2026-12-23/);
});
test('booking confirmation and move confirmation cannot substitute for each other',()=>{
 const f=later();f.private(move);assert.match(f.private(confirm),/Preview/);
 assert.match(f.private(review),/Reserved 2026-12-23/);
 f.at(23);f.private(review);assert.match(f.private(yes),/Preview/);assert.match(f.private(review),/Add one task today/);
});
test('invalid or unsupported revision clears the old proposal without losing the hold',()=>{
 for(const q of ['Wednesday','Tuesday','2026-12-29','2026-12-99','next','Monday within 5 minutes']){
  const f=later();f.private(move);assert.doesNotMatch(f.private('move rehearsal for goal 1 to '+q),/confirm rehearsal move/,q);
  assert.doesNotMatch(f.private(yes),/Moved from/);assert.match(f.private(review),/Reserved 2026-12-23/);
 }
});
test('new task conflict and insufficient budget prevent moving to today',()=>{
 const f=reserved();f.ask('plan today Read checklist');assert.match(f.private(move),/Already planned/);
 const g=reserved();g.ask('plan today Other');assert.match(g.private(move),/Estimate unfinished/);
 g.ask('estimate task 1 at 25 minutes');assert.match(g.private(move),/Short by 5 min/);
 assert.match(g.private(move+' within 35 minutes'),/0 min left/);
});
test('another goal reserving the same response blocks the destination',()=>{
 const f=cycle(true);f.private(draft);f.private(confirm);f.at(22);
 f.private('preview rehearsal for goal 2 on Monday for 10 minutes within 30 minutes');
 assert.match(f.private('confirm rehearsal for goal 2'),/Reserved 2026-12-28/);
 assert.match(f.private(move),/Matching rehearsal already reserved/);
 assert.match(f.private(changed),/No supported alternative/);
 assert.match(f.private(review),/Reserved 2026-12-23/);
});
test('linked records must still qualify on the proposed day',()=>{
 const f=cycle();f.private(draft);f.private(confirm);f.at(23);
 assert.match(f.private(move),/confirm rehearsal move/);
 const g=cycle(false,-2);g.private(draft);assert.match(g.private(confirm),/Reserved 2026-12-23/);
 g.at(22);assert.match(g.private(move),/supporting practice history expires/);
 assert.match(g.private(review),/Reserved 2026-12-23/);
});
test('cancellation, expiry, changed source, new workload and question wording invalidate approval',()=>{
 for(const q of ['cancel rehearsal move','expire','reload','question','plan today Other','correct prevention goal 1 on 2026-12-14 to missed']){
  const f=later();f.private(move);if(q==='expire')f.time+=120000;else if(q==='reload')f.reload();else if(q!=='question')f.ask(q);
  assert.doesNotMatch(f.private(yes+(q==='question'?'?':'')),/Moved from/,q);assert.match(f.private(review),/Reserved 2026-12-23/);
 }
});
test('privacy changes withhold old and proposed dates and task text',()=>{
 for(const q of ['pause learning','skip practice today','hide practice for mistake 1','pause coaching for goal 1','use planning only recaps']){
  const f=later();f.private(move);f.ask(q);for(const cmd of [yes,changed])assert.doesNotMatch(f.private(cmd),/2026-|Read checklist|Moved from/,q);
 }
});
test('storage failure retains original booking and undo refuses a changed plan',()=>{
 const g=later();g.private(move);const other=g.tab();
 other.respond(release);other.respond(draft);assert.match(other.respond(confirm).text,/Reserved/);
 assert.match(g.private(yes),/original reservation changed/);assert.match(g.private(review),/Reserved 2026-12-23/);
 const f=later();f.private(move);f.fail=true;assert.match(f.private(yes),/Could not save/);f.fail=false;
 assert.match(f.private(review),/Reserved 2026-12-23/);
 f.private(move);f.private(yes);f.ask('plan today Other');assert.match(f.private(back),/Plan changed/);
 assert.match(f.private(review),/Reserved 2026-12-28/);
});
