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
const due='which goal is due first?',other='try the other one',back='undo comparison edit';
function milestone(f){
 f.ask('discuss goal 1');f.ask('add milestone Read chapter');f.ask('schedule milestone 1 for tomorrow');f.ask('estimate milestone 1 at 18 minutes');
}
test('uses the selected milestone deadline and saved estimate without editing either',()=>{
 const f=page();milestone(f);const before=f.snapshot(),s=f.private(preview);
 assert.match(s,/Goal 1 .*step due 2026-12-02.*tomorrow.*goal due 2026-12-10/);
 assert.match(s,/Read chapter • 18 min \(milestone estimate\) • include/);
 assert.match(f.private(due),/Goal 1 is due first/);assert.equal(f.snapshot(),before);
});
test('unrelated milestone does not change order',()=>{
 const f=page();f.ask('discuss goal 1');f.ask('add milestone Other');f.ask('schedule milestone 1 for today');
 f.private(preview);assert.match(f.private(due),/Goal 2 is due first/);
});
test('deadline-first choice can be reversed independently of the weekly target',()=>{
 const f=page();f.ask('discuss goal 1');f.ask('aim for 6 days a week on this goal');
 assert.match(f.private(preview),/Read chapter .*include/);
 assert.match(f.private('put deadlines first'),/Draft summary .*include/);
 assert.match(f.private(back),/Read chapter .*include/);
});
test('urgent omissions surface a warning even with manual priority',()=>{
 const f=page();f.at(9);assert.match(f.private(preview),/overdue by 1 day/);
 assert.match(f.private('prioritize goal 1'),/Due commitment left out • goal 2/);
});
test('tied deadlines avoid a false winner',()=>{
 const f=page();f.ask('set deadline for goal 1 2026-12-08');f.private(preview);
 assert.match(f.private(due),/share the earliest date/);
});
test('switches relative to the included step and recovers the previous draft',()=>{
 const f=page();f.private(preview);assert.match(f.private(other),/Read chapter .*include/);
 assert.match(f.private(back),/Draft summary .*include/);
 assert.match(f.private('what if I have 30 minutes?'),/2 tasks/);
 assert.match(f.private(other),/one included/);assert.match(f.private(back),/20 min budget/);
});
test('combined budget includes committed work',()=>{
 const f=page();f.ask('plan today Prepare');f.ask('estimate task 1 at 8 minutes');
 assert.match(f.private(preview),/Both steps need 38 min/);
 assert.match(f.private('what if I only have 38 minutes?'),/2 tasks • 0 min left/);
});
test('rejected edit holds approval until recovery',()=>{
 const f=page();f.private(preview);f.private('give goal 1 5 minutes');
 assert.match(f.private('give goal 2 0 minutes'),/on hold/);
 assert.match(f.private(apply),/on hold/);assert.match(f.private('restore comparison preview'),/2 tasks/);
 assert.match(f.private(apply),/Added 2/);
});
test('task refresh preserves estimates and rechecks capacity',()=>{
 const f=page();f.private(preview);f.private('give goal 1 5 minutes');f.ask('plan today Prepare');
 assert.match(f.private(apply),/refresh goal comparison/);
 assert.match(f.private('refresh goal comparison'),/Capacity unknown/);
 f.ask('estimate task 1 at 5 minutes');
 assert.match(f.private('refresh goal comparison'),/Read chapter • 5 min • Short by 5 min/);
});
test('goal edits, expiry and privacy prevent recovery',()=>{
 for(const change of [f=>f.ask('next step for goal 1 Changed'),f=>f.time+=120000,f=>f.ask('pause learning'),f=>f.reload()]){
  const f=page();f.private(preview);change(f);
  assert.doesNotMatch(f.private('refresh goal comparison'),/Read chapter|Draft summary/);
  assert.doesNotMatch(f.private(apply),/Added/);
 }
});
test('a due-today commitment takes precedence over future weekly pressure',()=>{
 const f=page();f.ask('set deadline for goal 2 2026-12-01');f.ask('discuss goal 1');f.ask('aim for 6 days a week on this goal');
 assert.match(f.private(preview),/due today[\s\S]*Draft summary .*include/);
});
test('a larger example budget is withheld when a reservation cap prevents fitting both steps',()=>{
 const f=page();f.ask('my goal is Archive');f.ask('next step for goal 3 File notes');
 f.ask('set deadline for goal 3 2026-12-02');f.at(3);
 f.private('preview recovery for goal 3 for 10 minutes within 25 minutes starting tomorrow');
 assert.match(f.private('apply goal recovery'),/Reserved/);f.at(4);
 const s=f.private(preview);assert.match(s,/reservation cap prevents/);assert.doesNotMatch(s,/what if I have 40 minutes/);
});
