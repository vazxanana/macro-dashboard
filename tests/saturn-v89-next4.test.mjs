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
const why='why did goal 1 wait?',compare='compare daily capacity with 35 minutes',use='use compared budget',restore='restore previous preview';
test('first fit and retaining the displaced smaller step require different budgets',()=>{
 const f=three(),s=f.private(why);
 assert.match(s,/Short by 5 min.*[\s\S]*First fit • 5 extra min • 35 min total.*[\s\S]*Keep all current steps too • 15 extra min • 45 min total/);
 assert.match(f.private('how many extra minutes for goal 2?'),/Already fits/);
});
test('a higher priority becoming affordable changes the exact minimum',()=>{
 const f=three();f.private('allow 40 minutes for goal 2');f.private('allow 45 minutes for goal 1');
 const s=f.private(why);assert.match(s,/First fit • 55 extra min • 85 min total/);
});
test('comparison lists displaced, newly included and retained goals without changing the preview',()=>{
 const f=three(),before=f.snapshot(),s=f.private(compare);
 assert.match(s,/Newly fit • goal 1\sNo longer fit • goal 3\sStill fit • goal 2/);
 assert.match(s,/earlier priority/);assert.match(f.private(show),/30 min requested/);
 assert.equal(f.snapshot(),before);
});
test('switch and restore keep priorities, estimates and storage intact',()=>{
 const f=three(),before=f.snapshot();f.private('put goal 1 first today');f.private(compare);
 assert.match(f.private(use),/35 min requested.*[\s\S]*Your order • 1/);
 assert.match(f.private(restore),/30 min requested.*[\s\S]*Read chapter • 20 min/);
 assert.equal(f.snapshot(),before);assert.match(f.private(use),/Compare again/);
});
test('smaller budget respects buffer and preserves the last preview after invalid requests',()=>{
 const f=three();f.private('keep 5 minutes free');
 assert.match(f.private('compare daily capacity with 20 minutes'),/No longer fit • goal 3/);
 assert.match(f.private('compare daily capacity with 4 minutes'),/unchanged/);
 assert.match(f.private(use),/Compare again/);assert.match(f.private(show),/30 min requested/);
});
test('deferred and unknown steps receive actionable reasons without invented minutes',()=>{
 const f=three();f.private('defer goal 1 in preview');
 assert.match(f.private(why),/Deferred by you.*[\s\S]*restore goal 1 in preview/);
 f.private('restore goal 1 in preview');f.ask('plan today Other');
 assert.match(f.private(why),/Unestimated commitments/);assert.doesNotMatch(f.private(why),/First fit/);
 assert.match(f.private(compare),/Estimate unfinished work/);
});
test('reservation cap prevents impossible extra-time claims',()=>{
 const f=page();f.at(11);f.private('preview recovery for goal 1 for 10 minutes within 20 minutes starting tomorrow');
 f.private('apply goal recovery');f.at(12);f.private(preview);f.private('allow 15 minutes for goal 2');
 const s=f.private('explain capacity for goal 2');assert.match(s,/No larger budget.*[\s\S]*Reservation cap • 20 min/);
 assert.doesNotMatch(s,/First fit/);
});
test('local midnight bounds comparisons and expiry protects changes',()=>{
 const f=page();f.at(1,23);f.private(preview);f.private('allow 65 minutes for goal 1');
 assert.match(f.private(why),/Local midnight/);
 assert.match(f.private('compare daily capacity with 70 minutes'),/midnight limits/);
 f.time+=60000;assert.match(f.private(use),/Compare again/);
});
test('plan changes, priority edits and stale contexts invalidate old offers',()=>{
 for(const change of [f=>f.ask('plan today Other'),f=>f.private('put goal 1 first today'),f=>f.time+=120000,f=>f.ask('pause learning'),f=>f.reload()]){
  const f=three();f.private(compare);change(f);
  assert.doesNotMatch(f.private(use),/35 min requested|Read chapter/);
 }
});
test('private reasons exclude paused goals and handle missing estimates',()=>{
 const f=page();f.private('pause coaching for goal 1');f.private(preview);
 assert.doesNotMatch(f.private(why),/Read chapter|Review notes/);
 assert.match(f.private('explain capacity for goal 2'),/Estimate needed/);
});
test('explanation identifies earlier steps and distinguishes committed overrun from extra time',()=>{
 const f=three();assert.match(f.private(why),/Earlier steps • goal 2 \(15 min\)/);
 f.ask('plan today Prepare');f.ask('estimate task 1 at 32 minutes');
 assert.match(f.private(why),/2 min already over budget[\s\S]*First fit • 37 extra min • 67 min total/);
});
