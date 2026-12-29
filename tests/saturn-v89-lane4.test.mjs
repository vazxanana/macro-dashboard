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
const fits=s=>s.split('Must wait')[0];
function three(){
 const f=page();f.ask('my goal is Archive');f.ask('next step for goal 3 File notes');f.private(preview);
 for(const [i,n] of [[1,20],[2,15],[3,10]])f.private('allow '+n+' minutes for goal '+i);
 return f;
}
test('missing estimates stay explicit, preview never adds tasks or changes goals',()=>{
 const f=page(),s=f.snapshot();assert.match(f.private(preview),/Fits today • 0[\s\S]*Estimate needed/);
 f.private('allow 20 minutes for goal 1');f.private('put goal 1 first today');f.private('change daily capacity to 25 minutes');
 assert.equal(f.snapshot(),s);
});
test('three goals in deadline order skip an oversized step and explain shortfall',()=>{
 const s=three().private(show);
 assert.match(s,/Fits today • 2[\s\S]*Goal 2 .*Draft summary[\s\S]*Goal 3 .*File notes[\s\S]*Goal 1 .*Short by 5 min.*\s5 min unallocated/);
});
test('priority and time edits are reversible and isolated from saved order',()=>{
 const f=three(),before=f.snapshot();
 assert.match(fits(f.private('put goal 1 first today')),/Goal 1 .*Read chapter[\s\S]*Goal 3/);
 assert.match(f.private('change daily capacity to 45 minutes'),/Fits today • 3/);
 assert.match(f.private(undo),/30 min available/);assert.match(fits(f.private('use deadline order')),/Goal 2/);
 assert.equal(f.snapshot(),before);
});
test('buffer, deferral and restoration recalculate independently',()=>{
 const f=three();assert.match(f.private('keep 10 minutes free'),/Fits today • 1/);
 assert.match(f.private('defer goal 2 in preview'),/Goal 2 .*Deferred by you/);
 assert.match(fits(f.private('restore goal 2 in preview')),/Draft summary/);
 assert.match(f.private('change daily capacity to 5 minutes'),/unchanged/);assert.match(f.private(show),/30 min available/);
});
test('unknown task blocks estimates until refreshed, completed work releases capacity',()=>{
 const f=three();f.ask('plan today Prepare');assert.match(f.private(show),/Estimate task 1[\s\S]*Remaining time unknown/);
 f.ask('estimate task 1 at 35 minutes');assert.match(f.private(show),/exceed usable time by 5 min/);
 f.ask('finish task 1');assert.match(f.private(show),/Fits today • 2/);
});
test('median needs distinct completed days and ignores today',()=>{
 const f=page();
 for(const [day,n] of [[1,12],[2,19],[3,80]]){
  f.at(day);f.ask('plan today Read chapter');f.ask('finish task 1');f.ask('task 1 took '+n+' minutes');
  if(day===1){f.at(2);assert.match(f.private(preview),/Read chapter .*Estimate needed/)}
 }
 assert.match(f.private(preview),/Read chapter .*Already on today/);
 f.at(4);assert.match(f.private(preview),/19 min \(median of 3 prior days\)/);
});
test('milestone estimate and deadline are used until explicitly overridden',()=>{
 const f=page();f.ask('discuss goal 1');f.ask('add milestone Read chapter');f.ask('schedule milestone 1 for tomorrow');f.ask('estimate milestone 1 at 18 minutes');
 assert.match(f.private(preview),/due 2026-12-02 .*18 min \(milestone\)/);
 assert.match(f.private('allow 5 minutes for goal 1'),/5 min \(your preview\)/);
});
test('shared steps counted once, paused goals never named',()=>{
 const f=page();f.ask('next step for goal 2 READ CHAPTER');f.private(preview);f.private('allow 10 minutes for goal 1');
 assert.match(f.private('allow 10 minutes for goal 2'),/Shared step already included/);
 f.private('pause coaching for goal 2');assert.doesNotMatch(f.private(preview),/Write notes|Goal 2/);
});
test('reservation time and cap limit capacity without duplicating its step',()=>{
 const f=page();f.at(11);f.private('preview recovery for goal 1 for 10 minutes within 20 minutes starting tomorrow');
 f.private('apply goal recovery');f.at(12);f.private(preview);const s=f.private('allow 15 minutes for goal 2');
 assert.match(s,/reservation cap 20 min[\s\S]*10 known minutes[\s\S]*Short by 5 min[\s\S]*Recovery already reserved/);
});
test('reload, timeout, privacy and goal edits invalidate old previews',()=>{
 for(const change of [f=>f.reload(),f=>f.time+=120000,f=>f.ask('pause learning'),f=>f.ask('next step for goal 1 Changed'),f=>f.private('dismiss daily capacity')]){
  const f=three();change(f);assert.doesNotMatch(f.private(show),/Read chapter|Draft summary|File notes/);
 }
});
test('a late-day budget cannot allocate minutes beyond local midnight',()=>{
 const f=page();f.at(1,23);f.private('preview daily capacity for 120 minutes');
 const s=f.private('allow 70 minutes for goal 1');
 assert.match(s,/60 min available from now.*limited by local midnight/);
 assert.match(s,/Short by 10 min/);
 assert.match(f.private('keep 5 minutes free'),/Short by 15 min/);
});
