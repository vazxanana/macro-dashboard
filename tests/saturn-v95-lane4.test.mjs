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
const compare='compare duration for goal 1';
function history(recent=[[18,20],[18,20],[18,20]],earlier=[[10,20],[10,20],[10,20]],day=7){
 const f=page();
 [...earlier,...recent].forEach(([estimate,actual],i)=>{
  f.at(i+1);f.ask('plan today '+(i===2?'READ CHAPTER':'Read chapter'));
  if(estimate)f.ask('estimate task 1 at '+estimate+' minutes');
  f.ask('finish task 1');if(actual)f.ask('task 1 took '+actual+' minutes');
 });
 f.at(day);f.private(preview);f.private('allow 10 minutes for goal 1');return f;
}
const triplet=(estimate,actual)=>Array.from({length:3},()=>[estimate,actual]);
test('two dated groups separate closer estimates from shorter work',()=>{
 const f=history(),s=f.private(compare+'?');
 assert.match(s,/Earlier • 3\/3 over estimate • 30 min/);assert.match(s,/Recent • 3\/3 over estimate • 6 min/);
 assert.match(s,/2026-12-04 • estimated 18 min • recorded 20 min/);
 assert.match(s,/Higher estimates reduced.*Work did not get shorter/);assert.match(s,/Estimates were closer/);
 assert.match(s,/Recent overruns still repeat/);assert.match(f.private(review),/compare duration for goal 1/);
});
test('shorter durations are visible even with unchanged estimates',()=>{
 const r=history(triplet(10,11)).private(compare);
 assert.match(r,/Average estimate unchanged .*actual duration fell by 9 min/);assert.match(r,/Shorter work reduced/);
});
test('both changes can contribute and recent overruns may stop',()=>{
 const r=history(triplet(15,15)).private(compare);
 assert.match(r,/Both higher estimates and shorter work/);assert.match(r,/Recent overruns did not repeat/);
});
test('overcorrection does not earn an accuracy claim',()=>{
 const r=history(triplet(35,20)).private(compare);
 assert.match(r,/actual minus estimate -15 min/);assert.match(r,/Estimates were further off/);
 assert.doesNotMatch(r,/Estimates were closer/);
});
test('one outlier cannot establish improved accuracy',()=>{
 const r=history([[10,20],[10,20],[10,10]]).private(compare);
 assert.match(r,/absolute error 6.7 min/);assert.match(r,/Mixed accuracy evidence/);
});
test('new repeated misses distinguish longer tasks and smaller estimates',()=>{
 const r=history(triplet(8,25),triplet(10,10)).private(compare);
 assert.match(r,/Longer work and lower estimates/);assert.match(r,/signed gap rose by 17 min/);
});
test('isolated overruns do not establish a repeated problem',()=>{
 const rows=[[10,11],[10,9],[10,10]];
 assert.match(history(rows,rows).private(compare),/No repeated overrun/);
});
test('incomplete records and stale samples withhold conclusions',()=>{
 for(const r of [history([[10,0],[10,20],[10,20]]),history([[0,15],[10,20],[10,20]])])
  assert.match(r.private(compare),/Need six matching dates/);
 const stale=history(undefined,undefined,19).private(compare);
 assert.match(stale,/Stale comparison/);assert.doesNotMatch(stale,/Estimates were closer/);
});
test('excluded dates disappear and restoring them recomputes evidence',()=>{
 const f=history();f.private('exclude duration from 2026-12-02 for goal 1');
 const s=f.private(compare);assert.doesNotMatch(s,/2026-12-02/);assert.match(s,/Need six/);
 f.private('restore duration from 2026-12-02 for goal 1');assert.match(f.private(compare),/Estimates were closer/);
});
test('latest six distinct dates backfill after exclusion and corrections are live',()=>{
 const f=history(triplet(15,20),[[5,150],...triplet(10,20)],8);
 assert.doesNotMatch(f.private(compare),/2026-12-01/);f.private('exclude duration from 2026-12-02 for goal 1');
 assert.match(f.private(compare),/2026-12-01/);f.correctEarlier(7,42);
 assert.match(f.private(compare),/2026-12-07 .*recorded 42 min/);
});
test('learning, muted goals, expired previews and deferrals prevent disclosure',()=>{
 for(const action of ['pause learning','pause coaching for goal 1','skip duration for goal 1','defer goal 1 in preview','forget plan history','expire']){
  const f=history();if(action==='expire')f.time+=120000;else f.ask(action);
  assert.doesNotMatch(f.private(compare),/Read chapter|2026-12-0|absolute error/,action);
 }
});
test('comparison neither approves changes nor discards a reviewed proposal',()=>{
 const f=history(),before=f.snapshot(),p=f.private(show);f.private(compare);
 assert.match(f.private(use),/Review the current/);assert.equal(f.private(show),p);assert.equal(f.snapshot(),before);
 f.private(review);f.private(compare);assert.match(f.private(use),/20 min in this preview/);
 assert.match(f.private(undo),/Read chapter • 10 min/);
});
test('shared titles show dates without attributing a trend to one goal',()=>{
 const f=history();f.ask('next step for goal 2 Read chapter');f.private(preview);f.private('allow 10 minutes for goal 1');
 const s=f.private(compare);assert.match(s,/Shared title with goal 2/);assert.match(s,/2026-12-06/);
 assert.doesNotMatch(s,/Estimates were closer/);
});
test('opposing misses do not cancel out of absolute or overrun minutes',()=>{
 const s=history([[20,30],[20,10],[20,20]]).private(compare);
 assert.match(s,/Recent • 1\/3 over estimate • 10 min/);
 assert.match(s,/actual minus estimate 0 min • absolute error 6.7 min/);
});
