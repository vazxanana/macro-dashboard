import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

function page(early=false){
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
 if(early){f.at(2);f.ask('worked on goal 1')}
 f.at(9);f.ask('worked on goal 1');f.at(16);return f;
}
const preview='preview recovery for goal 1 for 15 minutes within 60 minutes',apply='apply goal recovery',edit='change recovery step to Read Page A',why='show recovery evidence';
test('private evidence and revisions are read only before approval',()=>{
 const f=page(),s=f.snapshot();assert.match(f.private(preview),/Read chapter/);
 assert.match(f.private(why),/Open goal due 2026-12-10[\s\S]*2026-12-07 through 2026-12-13.*2026-12-09[\s\S]*source options for goal 1 on 2026-12-09/);
 assert.match(f.private(edit),/Read Page A/);assert.match(f.private('make recovery 8 minutes'),/Read Page A • 8 min/);
 assert.match(f.private('set recovery budget to 20 minutes'),/12 min remain/);
 assert.equal(f.snapshot(),s);
});
test('explicit approval appends one step, leaves deadline and goal intact and supports undo',()=>{
 const f=page();f.private(preview);f.private(edit);assert.match(f.private(apply),/Added/);
 assert.match(f.ask('goal dashboard'),/2026-12-10.*Read chapter/);
 assert.match(f.private(apply),/Preview a recovery/);assert.match(f.private('undo goal recovery'),/undone/);
});
test('future custom reservation survives reload and requires a fresh capacity check',()=>{
 const f=page();f.private(preview);f.private(edit);f.private('move recovery to tomorrow');
 assert.match(f.private(apply),/Reserved 2026-12-17/);f.reload();f.at(17);
 assert.match(f.private('preview recovery for goal 1'),/Read Page A • 15 min/);
 assert.match(f.private(why),/Reserved step • Read Page A.*no progress entry/);
 assert.match(f.private(apply),/Added/);
});
test('invalid edits cannot approve an older draft silently',()=>{
 for(const q of ['make recovery 90 minutes','set recovery budget to 0 minutes','move recovery to 2026-12-31','move recovery to someday']){
  const f=page();f.private(preview);assert.match(f.private(q),/on hold/);
  assert.match(f.private(apply),/on hold/);assert.match(f.private('keep previous recovery'),/Read chapter • 15 min/);
  assert.match(f.private(apply),/Added/);
 }
});
test('undo revision restores only the last edit and dismissal discards the preview',()=>{
 const f=page();f.private(preview);f.private(edit);f.private('make recovery 5 minutes');
 assert.match(f.private('undo recovery revision'),/Read Page A • 15 min/);
 f.private('dismiss goal recovery');assert.match(f.private(apply),/Preview a recovery/);
});
test('exact dates honor preferred weekday and never silently roll forward',()=>{
 const f=page();f.private('coach goal 1 on Friday');f.private(preview);
 assert.match(f.private('move recovery to tomorrow'),/coaching day is Friday/);
 assert.match(f.private('move recovery to 2026-12-18'),/Reserve for 2026-12-18/);
});
test('exact today refuses unknown workload and first opening can be restored',()=>{
 const f=page();f.ask('plan today Prepare notes');f.private(preview);
 assert.match(f.private('move recovery to today'),/unfinished work without estimates.*No opening/);
 assert.match(f.private('find the next recovery opening'),/Reserve for 2026-12-17/);
});
test('stale task, goal, time and privacy invalidate the conversation',()=>{
 for(const change of [f=>f.ask('plan today Different'),f=>f.ask('worked on goal 1'),f=>f.time+=120000,f=>f.ask('pause learning'),f=>f.reload()]){
  const f=page();f.private(preview);f.private(edit);change(f);
  assert.doesNotMatch(f.private(why),/Read Page A|Review notes/);assert.doesNotMatch(f.private(apply),/Added|Reserved/);
 }
});
test('a failed save can retry without duplicating a task',()=>{
 const f=page();f.private(preview);f.private(edit);f.fail=true;assert.match(f.private(apply),/couldn’t save/);
 f.fail=false;assert.match(f.private(apply),/Added/);assert.match(f.private(apply),/Preview a recovery/);
});
test('excluded retrospective week cannot independently trigger recovery or leak progress dates',()=>{
 const f=page(true);f.private('exclude week of 2026-12-07 in retrospective for goal 1');f.private(preview);
 const s=f.private(why);assert.match(s,/Last week excluded/);assert.doesNotMatch(s,/2026-12-09/);
 f.ask('clear deadline for goal 1');
 f.ask('discuss goal 1');f.ask('aim for 3 days a week on this goal');
 assert.match(f.private('review goal recovery'),/No eligible/);
 f.private('restore week of 2026-12-07 in retrospective for goal 1');
 assert.match(f.private('review goal recovery'),/Last week had 1 logged day against/);
});
test('a later standing step change prevents silent reuse of the saved custom action',()=>{
 const f=page();f.private(preview);f.private(edit);f.private('move recovery to tomorrow');f.private(apply);
 f.at(17);f.ask('next step for goal 1 Read appendix');
 assert.match(f.private('preview recovery for goal 1'),/Provide a duration/);
 assert.match(f.private(preview),/Read appendix • 15 min/);
});
