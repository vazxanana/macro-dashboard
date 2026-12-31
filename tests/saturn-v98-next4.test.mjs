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
const audit='show smaller step feedback for goal 1',clear='forget smaller step feedback for goal 1';
const rate='smaller step for goal 1 was ',long=rate+'too long',short=rate+'too short',right=rate+'just right';
function session(f=sample(),n=7){
 f.private(review);assert.match(f.private(plan),/Added a/);
 if(n){f.ask('finish task 1');f.ask('task 1 took '+n+' minutes');f.ask('worked on goal 1')}
 return f;
}
function future(f,start=7){
 record(f,start,30);record(f,start+1,30);f.at(start+2);return f.private(review);
}
test('only explicitly accepted sessions can receive feedback, including after undo',()=>{
 const f=sample();assert.match(f.private(long),/No accepted/);
 session(f,0);f.private('undo coached task');record(f,6,12,7);assert.match(f.private(long),/No accepted/);
});
test('completion, time and progress are independently required',()=>{
 const f=session(sample(),0);assert.match(f.private(long),/finish the task/);
 f.ask('finish task 1');assert.match(f.private(long),/record the actual/);
 f.ask('task 1 took 7 minutes');assert.match(f.private(long),/log goal progress/);
 f.ask('worked on goal 1');assert.match(f.private(long),/Recorded/);
});
test('shortening uses the rated date, measured time and a bounded change after reload',()=>{
 const f=session();f.private(long);f.reload();const r=future(f);
 assert.match(r,/Try 9 minutes/);assert.match(r,/2026-12-06 you rated 12 min “too long” after recording 7 min/);
 assert.match(r,/History alone suggests 12 min.*12 → 9 min/);assert.match(f.private(plan),/Added a 9 min/);
});
test('longer sessions follow measured overruns without jumping straight to an outlier',()=>{
 const f=session(sample(),20);f.private(short);
 assert.match(future(f),/Try 15 minutes[\s\S]*History alone suggests 20 min.*12 → 15/);
});
test('feedback contradicting measured time gives a reason for staying put',()=>{
 const f=session();f.private(short);assert.match(future(f),/Try 12 minutes[\s\S]*does not support/);
});
test('duplicate ratings do not stack and dated correction invalidates prior approval',()=>{
 const f=session();f.private(long);const before=f.snapshot();assert.match(f.private(long),/Already recorded/);
 assert.equal(f.snapshot(),before);future(f);
 assert.match(f.private('smaller step for goal 1 on 2026-12-06 was just right'),/Corrected/);
 assert.match(f.private(plan),/Review the current/);assert.match(f.private(review),/Try 12 minutes[\s\S]*time you liked/);
 assert.doesNotMatch(f.private(audit),/too long/);
});
test('conflicting recent feedback is explained rather than compounded',()=>{
 const f=session();f.private(long);future(f);session(f,11);f.private(short);
 assert.match(future(f,10),/previous rating on 2026-12-06 pointed the other way/);
 f.private(clear+' on 2026-12-06');assert.match(f.private(review),/9 → 11/);
});
test('source correction invalidates feedback and permits an explicit rerating',()=>{
 const f=session();f.private(long);f.ask('task 1 took 11 minutes');assert.match(f.private(audit),/source changed/);
 assert.doesNotMatch(f.private(audit),/too long/);f.private(long);assert.match(future(f),/Try 11 minutes/);
 const g=session();g.private(long);g.ask('forget actual time for task 1');g.ask('task 1 took 7 minutes');
 assert.match(g.private(audit),/source changed/);assert.doesNotMatch(g.private(audit),/too long/);
});
test('a date exclusion hides feedback and prevents reuse until restored',()=>{
 const f=session();f.private(long);future(f);
 f.private('exclude 2026-12-06 from smaller steps for goal 1');assert.match(f.private(audit),/excluded/);
 assert.doesNotMatch(f.private(review),/you rated/);
 f.private('restore 2026-12-06 for smaller steps for goal 1');assert.match(f.private(review),/Try 9 minutes/);
});
test('feedback expiry and review preserve records without allowing stale ratings',()=>{
 const f=session();f.private(long);f.at(21);const before=f.snapshot();assert.match(f.private(audit),/outside the 14-day/);
 assert.equal(f.snapshot(),before);assert.match(f.private('smaller step for goal 1 on 2026-12-06 was just right'),/last 14 days/);
 f.at(36);assert.match(f.private(audit),/No accepted/);
});
test('private gates suppress both reads and changes while clearing remains possible',()=>{
 for(const q of ['pause learning','use planning only recaps','pause smaller steps for goal 1','pause coaching for goal 1','skip goal coaching today','next step for goal 1 New work']){
  const f=session();f.private(long);f.ask(q);assert.doesNotMatch(f.private(audit),/2026-|too long/,q);
  assert.doesNotMatch(f.private(right),/Corrected|Recorded/,q);assert.match(f.private(clear),/cleared/);
 }
});
test('storage failures never claim success and forgetting resets the estimate only',()=>{
 const f=session();f.fail=true;assert.match(f.private(long),/Could not save/);f.fail=false;
 assert.match(f.private(audit),/unrated/);f.private(long);future(f);f.private(clear);f.reload();
 assert.match(f.private(audit),/7 min recorded • unrated/);assert.match(f.private(review),/Try 12 minutes/);
});
test('questions about ratings or deletion never change private feedback',()=>{
 const f=session();
 for(const q of [long+'?',short+'?',right+'?']){
  const before=f.snapshot();assert.match(f.private(q),/No feedback changed/);
  assert.equal(f.snapshot(),before);
 }
 f.private(right);
 const saved=f.snapshot();
 assert.match(f.private(clear+'?'),/No feedback changed/);
 assert.equal(f.snapshot(),saved);
 assert.match(f.private(audit),/just right/i);
});
