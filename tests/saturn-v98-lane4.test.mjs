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
 f.preview=()=>brain.recap(true,true);
 for(const q of ['learn my habits','enable goal coaching','my goal is Review notes','next step for goal 1 Read chapter'])f.ask(q);
 return f;
}
const enable='enable smaller steps for goal 1',review='review smaller step for goal 1',plan='plan smaller step for goal 1',tip=/A smaller session/,recommend=/Try 12 minutes/;
function record(f,n,minutes,actual,log=!!actual){
 f.at(n);f.ask('plan today '+(n===2?'READ CHAPTER':'Read chapter'));f.ask('estimate task 1 at '+minutes+' minutes');
 if(actual){f.ask('finish task 1');f.ask('task 1 took '+actual+' minutes')}
 if(log)f.ask('worked on goal 1');
}
function sample(on=true){
 const f=page();record(f,1,10,9);record(f,2,10,12);
 for(const n of [3,4,5])record(f,n,30);
 f.at(6);if(on)f.private(enable);return f;
}
test('goal-specific opt in and dated evidence behind a bounded smaller session',()=>{
 const f=sample(false);assert.doesNotMatch(f.recap(),tip);assert.match(f.private(review),/enable smaller steps/);
 f.private(enable);const before=f.snapshot(),r=f.private(review);
 assert.match(r,/2026-12-02 • finished • 12 min recorded • progress logged/);
 assert.match(r,/3 longer open dates and 2 finished dates/);assert.match(r,recommend);assert.equal(f.snapshot(),before);
});
test('recap previews do not consume the invitation or expose the proposed duration',()=>{
 const f=sample(),s=f.snapshot(),r=f.preview();assert.match(r,tip);assert.doesNotMatch(r,/12 minutes|2026-12-02/);
 assert.equal(f.snapshot(),s);assert.match(f.recap(),tip);f.reload();assert.doesNotMatch(f.recap(),tip);
});
test('a week and a fresh open date are both required',()=>{
 const f=sample();assert.match(f.recap(),tip);record(f,7,30);f.at(8);assert.doesNotMatch(f.recap(),tip);
 f.at(13);assert.match(f.recap(),tip);f.at(14);assert.doesNotMatch(f.recap(),tip);
 const g=sample();g.recap();g.at(13);assert.doesNotMatch(g.recap(),tip);
});
test('exclusion suppresses weak evidence and restoration keeps sources intact',()=>{
 const f=sample();f.private('exclude 2026-12-02 from smaller steps for goal 1');
 assert.match(f.private(review),/excluded here[\s\S]*Need two/);assert.doesNotMatch(f.recap(),tip);
 f.private('restore 2026-12-02 for smaller steps for goal 1');assert.match(f.private(review),recommend);
});
test('progress on an open day is never counted as a miss',()=>{
 const f=sample();record(f,6,40,null,true);f.at(7);const r=f.private(review);
 assert.match(r,/progress logged despite open task/);assert.doesNotMatch(r,recommend);assert.doesNotMatch(f.recap(),tip);
});
test('short finishes without goal logs and missing recorded times are insufficient',()=>{
 const f=page();record(f,1,10,9,false);record(f,2,10,12);for(const n of [3,4,5])record(f,n,30);
 f.at(6);f.private(enable);assert.match(f.private(review),/finished without a progress log[\s\S]*Need two/);
 const g=sample();g.at(6);g.ask('plan today Read chapter');
 g.ask('estimate task 1 at 10 minutes');g.ask('finish task 1');g.ask('worked on goal 1');g.at(7);
 assert.match(g.private(review),/no recorded duration/);
});
test('similar open plans and recovered or stale outcomes suppress suggestions',()=>{
 const f=sample();record(f,6,10);record(f,7,11);record(f,8,35);record(f,9,35);f.at(10);
 assert.match(f.private(review),/Too many smaller/);
 const g=sample();record(g,6,10,9);g.at(7);assert.doesNotMatch(g.private(review),recommend);
 const h=sample();h.at(14);assert.match(h.private(review),/past week/);
});
test('shared titles, changed steps and same-day plans cannot reuse the suggestion',()=>{
 for(const qs of [['my goal is Other','next step for goal 2 Read chapter'],['next step for goal 1 Read appendix'],['plan today Read chapter'],['worked on goal 1']]){
  const f=sample();for(const q of qs)f.ask(q);assert.doesNotMatch(f.recap(),tip);assert.doesNotMatch(f.private(review),recommend);
 }
});
test('review then approval creates one timed task, with undo and no progress claim',()=>{
 const f=sample();assert.match(f.private(plan),/Review the current/);f.private(review);assert.match(f.private(plan),/12 min session/);
 assert.doesNotMatch(f.recap(),tip);assert.match(f.private(plan),/already on/);assert.match(f.private('undo coached task'),/Removed/);
 assert.match(f.private(review),recommend);
});
test('expired or revised proposals require review',()=>{
 for(const q of ['expire','plan today Other','pause learning','forget plan history']){
  const f=sample();f.private(review);if(q==='expire')f.time+=120000;else f.ask(q);
  assert.doesNotMatch(f.private(plan),/Added a/);
 }
});
test('pause resume and forget remain goal specific across reloads',()=>{
 const f=sample();f.private('pause smaller steps for goal 1');f.reload();assert.doesNotMatch(f.recap(),tip);
 f.private('resume smaller steps for goal 1');assert.match(f.recap(),tip);
 f.private('forget smaller steps for goal 1');f.reload();assert.match(f.private(review),/enable smaller steps/);
 f.private(enable);assert.match(f.private(review),recommend);
});
test('quiet coaching, chosen weekdays and failed writes prevent proactive disclosure',()=>{
 for(const q of ['pause learning','disable goal coaching','pause coaching for goal 1','use planning only recaps','skip goal coaching today','coach goal 1 on Monday']){
  const f=sample();f.ask(q);assert.doesNotMatch(f.recap(),tip,q);assert.doesNotMatch(f.private(review),recommend,q);
 }
 const f=sample();f.fail=true;assert.doesNotMatch(f.recap(),tip);f.fail=false;assert.match(f.recap(),tip);
});
