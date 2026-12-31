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
 f.recap=()=>brain.recap(true);
 f.snapshot=()=>JSON.stringify([...data]);
 for(const q of ['learn my habits','enable goal coaching','my goal is Review notes','next step for goal 1 Read chapter','set deadline for goal 1 2026-12-10'])f.ask(q);
 for(const q of ['my goal is Write notes','next step for goal 2 Draft summary','set deadline for goal 2 2026-12-08'])f.ask(q);
 return f;
}
const preview='preview daily capacity for 30 minutes',show='show daily capacity',undo='undo capacity edit';
const longer='what if task 1 takes 5 minutes longer?',shorter='what if task 1 takes 5 minutes less',goal='what if goal 2 takes 15 minutes';
function schedule(budget=50){
 const f=page();
 for(const q of ['plan today Prep','estimate task 1 at 10 minutes','plan today Call','estimate task 2 at 5 minutes'])f.ask(q);
 f.private('preview daily capacity for '+budget+' minutes');
 f.private('allow 10 minutes for goal 2');f.private('allow 10 minutes for goal 1');
 f.private('preview daily timeline from 13:00 to 14:00 with 5 minute breaks');
 return f;
}
test('longer task shifts commitments and displaces a later deadline',()=>{
 const r=schedule().private(longer);
 assert.match(r,/Task 1 • 10 → 15 min/);assert.match(r,/Task 2 • 13:15–13:20 → 13:20–13:25 • starts 5 min later/);
 assert.match(r,/Goal 2 • due 2026-12-08 • 13:25–13:35 → 13:30–13:40/);
 assert.match(r,/Goal 1 • due 2026-12-10 .*waiting \(Short by 5 min/);assert.match(r,/Later availability is unknown/);
});
test('shortening a task restores a slot and brings other work forward',()=>{
 const r=schedule(45).private(shorter);assert.match(r,/starts 5 min earlier/);
 assert.match(r,/Goal 1 .*waiting .*→ 13:35–13:45/);assert.match(r,/now fits today/);
});
test('absolute goal length and relative changes share the same baseline',()=>{
 const f=schedule();assert.equal(f.private(goal),f.private('what if goal 2 takes 5 minutes longer'));
 assert.match(f.private('what if goal 2 takes 1 minute shorter'),/Goal 1 .*starts 1 min earlier/);
});
test('overlong goal waits and later work can use the gap',()=>{
 const r=schedule().private('what if goal 2 takes 40 minutes');
 assert.match(r,/Goal 2 .*waiting \(Short by 15 min/);assert.match(r,/Goal 1 .*starts 15 min earlier/);
});
test('busy windows move the whole block and amplify a shift',()=>{
 const f=schedule(60);f.private('I am busy from 13:10 to 13:20');
 const r=f.private(longer);assert.match(r,/13:00–13:10 → 13:20–13:35/);
 assert.match(r,/Task 2 .*starts 15 min later/);
});
test('buffer and hard stop constrain even fixed commitments without wrapping to tomorrow',()=>{
 const f=schedule(90);f.private('keep 5 minutes free');
 const r=f.private('what if task 1 takes 1440 minutes');
 assert.match(r,/13:55 work cutoff • 14:00 hard stop/);assert.match(r,/1395 min beyond cutoff/);
 assert.match(r,/Task 1 .*over cutoff by 1385 min/);
});
test('read-only comparison preserves storage, schedule and prior undo',()=>{
 const f=schedule(),base=f.private(show);f.private('keep 5 minutes free');
 const before=f.snapshot(),s=f.private(show);f.private(longer);f.private(shorter);
 assert.equal(f.snapshot(),before);assert.equal(f.private(show),s);assert.equal(f.private(undo),base);
});
test('comparison preserves budget alternative and recomputes after changed tasks',()=>{
 const f=schedule();f.private('compare daily capacity with 60 minutes');f.private(longer);
 assert.match(f.private('use compared budget'),/60 min budget/);
 f.ask('estimate task 1 at 20 minutes');assert.match(f.private(longer),/20 → 25 min/);
 f.ask('finish task 1');assert.match(f.private(longer),/Choose a numbered/);
 assert.match(f.private('what if task 2 takes 6 minutes'),/Task 2 • 5 → 6/);
});
test('no deadline miss is assumed but due today is flagged',()=>{
 const f=page();f.ask('set deadline for goal 1 2026-12-01');f.private(preview);f.private('allow 10 minutes for goal 1');
 const r=f.private('what if goal 1 takes 31 minutes');assert.match(r,/Due today or overdue/);assert.match(r,/12:00 start/);
});
test('invalid durations, inactive targets and unestimated commitments are rejected',()=>{
 const f=schedule();
 for(const n of ['10 minutes','10 minutes less','1441 minutes','0 minutes longer'])assert.match(f.private('what if task 1 takes '+n),/different duration/);
 f.private('defer goal 2 in preview');assert.match(f.private(goal),/Choose a numbered/);
 f.ask('plan today Unknown');assert.match(f.private(longer),/Estimate all/);
});
test('paused, quiet, skipped and expired previews withhold details',()=>{
 for(const q of ['pause learning','use planning only recaps','skip duration for goal 2','pause coaching for goal 2','disable goal coaching','next step for goal 2 New title','expire']){
  const f=schedule();if(q==='expire')f.time+=120000;else f.ask(q);
  assert.doesNotMatch(f.private(goal),/What if|13:|2026-12/,q);
 }
});
test('new preview after a pause conceals the paused goal from task scenarios',()=>{
 const f=schedule();f.private('pause coaching for goal 2');f.private(preview);f.private('allow 10 minutes for goal 1');
 const r=f.private(longer);assert.doesNotMatch(r,/Goal 2|2026-12-08/);assert.match(r,/Goal 1/);
});
test('natural over and under questions use relative time without accumulating',()=>{
 const f=schedule();assert.equal(f.private('What if task 1 runs 5 minutes over?'),f.private(longer));
 assert.equal(f.private('what if task 1 runs 5 minutes under'),f.private(shorter));
});
test('passed hard stop prevents a stale projection before preview expiry',()=>{
 const f=schedule();f.private('preview daily timeline from 12:00 to 12:01');
 f.time+=60000;assert.match(f.private(longer),/available window has ended/);
});
