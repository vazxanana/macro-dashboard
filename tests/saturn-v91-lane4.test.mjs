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
test('private suggestion cites actual pairs and rounded median without changing the preview',()=>{
 const f=history(),before=f.snapshot(),s=f.private(show);
 assert.match(s,/Read chapter • 10 min/);assert.match(s,/3 of 3 dates.*25 min instead of 10/);
 const why=f.private(review);assert.match(why,/2026-12-01 • estimated 10 min • recorded 20 min/);
 assert.match(why,/2026-12-03 .*100 min[\s\S]*median • 25 min/);
 assert.equal(f.snapshot(),before);assert.match(f.private(show),/Read chapter • 10 min/);
});
test('review compares contention and explicit approval changes only this preview with undo',()=>{
 const f=history(),before=f.snapshot();f.private('allow 15 minutes for goal 2');
 assert.match(f.private(review),/Goal 1 • fits → waiting/);
 assert.match(f.private(use),/Read chapter • 25 min .*Short by 10 min/);
 assert.match(f.private(undo),/Read chapter • 10 min/);assert.equal(f.snapshot(),before);
});
test('no change without review and newer estimates invalidate approval',()=>{
 const f=history();assert.match(f.private(use),/Review the current/);
 f.private(review);f.private('allow 12 minutes for goal 1');assert.match(f.private(use),/Review the current/);
 assert.match(f.private(show),/Read chapter • 12 min/);
});
test('sparse, incomplete, rare and stale overruns are explained without a suggestion',()=>{
 for(const [values,day,reason] of [[[22,30],5,/three earlier/],[[22,30,0],5,/three earlier/],[[20,8,7],5,/Fewer than two thirds/],[[22,30,24],20,/last 14 days/]]){
  const f=history(values,day);assert.doesNotMatch(f.private(show),tip);assert.match(f.private(review),reason);
 }
});
test('two of three dates qualify but a preview already covering the median is left alone',()=>{
 const f=history([18,30,9]);assert.match(f.private(show),/2 of 3 dates.*18 min/);
 f.private('allow 22 minutes for goal 1');assert.doesNotMatch(f.private(show),tip);
 assert.match(f.private(review),/already covers/);
});
test('only latest six eligible dates count and even medians round up',()=>{
 const f=history([120,18,19,20,21,22,23],8),s=f.private(review);
 assert.match(s,/Latest 6 [\s\S]*median • 21 min/);assert.doesNotMatch(s,/2026-12-01/);
});
test('timeline shows changed start times before approval, including breaks',()=>{
 const f=history();f.private('put goal 1 first today');f.private('allow 10 minutes for goal 2');f.private('change daily capacity to 50 minutes');
 f.private('preview daily timeline from 13:00 to 14:00 with 5 minute breaks');
 assert.match(f.private(review),/Goal 2 • 13:15 → 13:30/);assert.match(f.private(use),/13:30–13:40 • Goal 2/);
});
test('skip hides the suggestion for this preview only',()=>{
 const f=history();f.private('skip duration for goal 1');assert.doesNotMatch(f.private(show),tip);
 f.private(preview);assert.match(f.private('allow 10 minutes for goal 1'),tip);
});
test('privacy, expiry, changed workload and forgotten history prevent stale use',()=>{
 for(const change of [f=>f.ask('pause learning'),f=>f.private('pause coaching for goal 1'),f=>f.time+=120000,f=>f.ask('plan today Other'),f=>f.ask('forget plan history'),f=>f.reload()]){
  const f=history();f.private(review);change(f);assert.doesNotMatch(f.private(use),/25 min in this preview|Read chapter/);
 }
});
test('goal changes and a deferred goal cannot reuse a suggestion',()=>{
 for(const q of ['defer goal 1 in preview','next step for goal 1 Read appendix']){
  const f=history();f.private(review);f.ask(q);assert.doesNotMatch(f.private(use),/25 min in this preview/);
 }
});
test('a corrected source in another session invalidates approval even when the median stays unchanged',()=>{
 const f=history();f.private(review);f.correctEarlier(3,80);
 assert.match(f.private(use),/Review the current/);
 assert.match(f.private(review),/recorded 80 min[\s\S]*median • 25 min/);
});
test('existing history estimate explains recurring overruns without proposing another increase',()=>{
 const f=history();const s=f.private(preview);assert.match(s,/3 of 3 matching dates ran over/);
 assert.match(f.private(review),/already covers/);assert.doesNotMatch(s,/instead of/);
});
