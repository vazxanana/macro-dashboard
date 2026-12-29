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
 f.correctEarlier=(day,n)=>T.brain('member',store,store,()=>new Date(2026,11,day,12).getTime()).respond('task 1 took '+n+' minutes');
 f.snapshot=()=>JSON.stringify([...data]);
 for(const q of ['learn my habits','enable goal coaching','my goal is Review notes','next step for goal 1 Read chapter','set deadline for goal 1 2026-12-10'])f.ask(q);
 for(const q of ['my goal is Write notes','next step for goal 2 Draft summary','set deadline for goal 2 2026-12-08'])f.ask(q);
 return f;
}
const preview='preview daily capacity for 30 minutes',show='show daily capacity',undo='undo capacity edit';
const review='review duration for goal 1',use='use suggested duration for goal 1',tip=/matching work exceeded/;
function history(values=[20,25,100],day=5){
 const f=page();
 values.forEach((value,i)=>{
  f.at(i+1);f.ask('plan today '+(i===1?'READ CHAPTER':'Read chapter'));
  if(value!==null)f.ask('estimate task 1 at 10 minutes');
  f.ask('finish task 1');if(value)f.ask('task 1 took '+value+' minutes');
 });
 f.at(day);f.private(preview);f.private('allow 10 minutes for goal 1');
 return f;
}
const omit='exclude duration from 2026-12-03 for goal 1';
const restore='restore duration from 2026-12-03 for goal 1';
test('disputed observations change advice only in this preview and require fresh review',()=>{
 const f=history([17,19,100,60],6),before=f.snapshot();
 assert.match(f.private(review),/median • 40 min/);
 assert.match(f.private(omit),/Excluded 2026-12-03.*goal 1/i);
 assert.match(f.private(use),/Review the current/);
 const revised=f.private(review);
 assert.match(revised,/median • 19 min/);
 assert.doesNotMatch(revised,/recorded 100 min/);
 assert.match(f.private(restore),/Restored 2026-12-03/);
 assert.match(f.private(review),/median • 40 min/);
 f.private(omit);f.private(undo);
 assert.match(f.private(review),/median • 40 min/);
 assert.equal(f.snapshot(),before);
});
test('excluded dates leave the history estimate and cannot authorize a sparse suggestion',()=>{
 const f=history();
 f.private(omit);assert.match(f.private(review),/three earlier/);
 f.private(preview);
 assert.match(f.private(show),/25 min .median of 3 prior days/);
 assert.match(f.private(omit),/23 min .median of 2 prior days/);
 assert.match(f.private('excluded durations for goal 1'),/2026-12-03/);
 assert.match(f.private('exclude duration from 2026-12-01 for goal 1'),/needs an estimate|estimate required|allow .*minutes/i);
 assert.match(f.private(restore),/63 min .median of 2 prior days/);
});
test('reject unrelated dates and goal numbers, plus expired or reloaded requests',()=>{
 const f=history();
 for(const q of [omit.replace('12-03','12-33'),omit.replace('12-03','12-05'),omit.replace('goal 1','goal 2'),omit.replace('goal 1','goal 8')])
  assert.match(f.private(q),/No matching|visible goal/i);
 assert.match(f.private(restore),/not excluded/i);
 f.private(omit);
 assert.match(f.private(omit),/already excluded/i);
 f.time+=120000;
 assert.match(f.private(restore),/fresh preview/);
 f.private(preview);assert.match(f.private('excluded durations for goal 1'),/none/i);
 f.reload();assert.match(f.private(omit),/fresh preview/);
});
test('shared step titles cannot silently assign past durations to either goal',()=>{
 const f=history();
 f.ask('next step for goal 2 Read chapter');
 const current=f.private(preview);
 assert.doesNotMatch(current,/median of|matching work exceeded/);
 assert.match(current,/shared title/i);
 f.private('allow 10 minutes for goal 1');
 assert.doesNotMatch(f.private(show),/matching work exceeded/);
 assert.match(f.private(review),/shared.*goal 2/i);
 f.private('allow 10 minutes for goal 2');
 f.private(omit);
 assert.match(f.private('review duration for goal 2'),/recorded 100 min/);
});
