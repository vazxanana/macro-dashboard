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
const preview='compare goals 1 and 2 within 20 minutes',apply='apply goal comparison',undo='undo goal comparison',show='show goal comparison';
test('private deadline order and time evidence, with no silent writes',()=>{
 const f=page(),before=f.snapshot(),s=f.private(preview);
 assert.match(s,/Goal 2 • Write notes • due 2026-12-08[\s\S]*Draft summary • 15 min \(example estimate\) • include[\s\S]*Read chapter .*Short by 10 min/);
 assert.equal(f.snapshot(),before);
});
test('revisable estimates, preference and budget produce a new preview',()=>{
 const f=page();f.private(preview);
 assert.match(f.private('prioritize goal 1'),/Read chapter .*include/);
 assert.match(f.private('use suggested goal order'),/Draft summary .*include/);
 assert.match(f.private('give goal 1 5 minutes'),/2 tasks • 0 min left/);
 assert.match(f.private('change comparison budget to 40 minutes'),/2 tasks • 20 min left/);
});
test('approval appends only the chosen steps, cannot repeat and supports guarded undo',()=>{
 const f=page();f.private(preview);f.private('give goal 1 5 minutes');
 assert.match(f.private(apply),/Added 2.*No progress/);assert.match(f.private(apply),/fresh/);
 assert.match(f.private(undo),/Removed only/);assert.match(f.private(undo),/No unchanged/);
});
test('unfinished unestimated tasks block approval, known estimates reduce free time',()=>{
 const f=page();f.ask('plan today Prepare desk');assert.match(f.private(preview),/estimate task 1.*[\s\S]*0 tasks/);
 assert.match(f.private(apply),/Nothing added/);
 f.ask('estimate task 1 at 8 minutes');assert.match(f.private(preview),/8 known minutes.*[\s\S]*Short by 3 min/);
 assert.match(f.private('give goal 2 10 minutes'),/1 task • 2 min left/);
});
test('identical and already planned steps cannot be counted twice',()=>{
 const f=page();f.ask('next step for goal 2 READ CHAPTER');
 assert.match(f.private(preview),/Same step already selected/);f.private(apply);
 assert.match(f.private(preview),/Already on today’s plan/);assert.match(f.private(apply),/Nothing added/);
});
test('active coaching recommends comparing only when multiple goals qualify',()=>{
 const f=page();f.private('coach goal 1 on Tuesday');assert.doesNotMatch(f.private('review goal coaching'),/compare goals/);
 f.private('coach goal 2 on Tuesday');assert.match(f.private('review goal coaching'),/compare goals 1 and 2 within 30 minutes/);
 f.private('pause coaching for goal 2');assert.doesNotMatch(f.private(preview),/Write notes|Draft summary/);
});
test('weekly pressure precedes a closer deadline, and logged progress is respected',()=>{
 const f=page();f.ask('discuss goal 1');f.ask('aim for 6 days a week on this goal');
 assert.match(f.private(preview),/Every remaining day.*[\s\S]*Read chapter .*include/);
 f.ask('worked on goal 1');assert.match(f.private(preview),/Progress already logged today/);
});
test('expiry, invalid edits, changes, dismiss and privacy block stale approval',()=>{
 for(const change of [f=>f.time+=120000,f=>f.private('give goal 1 0 minutes'),f=>f.ask('next step for goal 2 Changed'),f=>f.ask('pause learning'),f=>f.private('dismiss goal comparison'),f=>f.reload()]){
  const f=page();f.private(preview);change(f);assert.doesNotMatch(f.private(apply),/Added|Read chapter/);
 }
});
test('failed save allows retry, later plan edits prevent unsafe undo',()=>{
 const f=page();f.private(preview);f.fail=true;assert.match(f.private(apply),/Could not save/);
 f.fail=false;assert.match(f.private(apply),/Added 1/);f.ask('plan today Extra');assert.match(f.private(undo),/No unchanged/);
});
test('today’s recovery reservation consumes time and caps the budget',()=>{
 const f=page();f.at(11);f.private('preview recovery for goal 1 for 10 minutes within 20 minutes starting tomorrow');
 assert.match(f.private('apply goal recovery'),/Reserved/);f.at(12);
 const s=f.private('compare goals 1 and 2 within 60 minutes');
 assert.match(s,/reservation cap 20 min[\s\S]*10 known minutes/);assert.match(s,/Recovery already reserved/);
 assert.match(f.private('give goal 2 10 minutes'),/1 task • 0 min left/);
});
test('a user can explicitly hold one step back even when both fit',()=>{
 const f=page();f.private('compare goals 1 and 2 within 60 minutes');
 assert.match(f.private('only include goal 1'),/Draft summary .*Excluded by you/);
 assert.match(f.private('include both goals'),/2 tasks/);
 f.private('only include goal 2');assert.match(f.private(show),/Read chapter .*Excluded by you/);
 assert.match(f.private(apply),/Added 1/);
});

test('comparison priority is temporary and ordinary priority still works after dismissal',()=>{
 const f=page(),before=f.snapshot();
 f.private(preview);f.private('prioritize goal 2');
 assert.equal(f.snapshot(),before);
 f.private('dismiss goal comparison');
 f.private('prioritize goal 2');
 f.reload();
 assert.match(f.private('show goals'),/1\. Write notes/);
});
