import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

const enable='enable mistake trends',disable='disable mistake trends',review='review mistake trends across goals',better='which mistakes are improving across goals?',repeat='show persistent mistakes',detail='explain mistake trend 1',omit='preview trend without mistake 1';
function setup(opt=true){
 const data=new Map(),f={time:new Date(2026,11,1,12).getTime()};
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 f.tab=()=>T.brain('member',store,store,()=>f.time);
 const b=f.tab();
 f.at=n=>{f.time=new Date(2026,11,n,12).getTime()};
 f.ask=q=>b.respond(q)?.text;
 f.private=q=>{const r=b.respond(q);assert.equal(r?.private,true,q);return r.text};
 f.snapshot=()=>JSON.stringify([...data]);
 for(const q of ['learn my habits','enable goal coaching','enable mistake practice','enable mistake goal links','my goal is Review notes','my goal is Write ideas'])f.ask(q);
 if(opt)assert.match(f.private(enable),/enabled on request/);
 let id=0;
 f.log=(n,g,label='Rush')=>{
  f.at(n);f.ask('log mistake '+label);id++;
  if(g){f.private('preview link mistake '+id+' to goal '+g);assert.match(f.private('apply mistake link'),/Saved/)}
 };
 return f;
}
function sample(a='RRRX',b='RXXX',c='RRXX',e='RRXX',extra){
 const f=setup();
 for(const [start,g,s] of [[1,1,a],[6,2,c],[15,1,b],[20,2,e]]){
  [...s].forEach((ch,j)=>{f.log(start+j,g,ch==='R'?j%2?'rush':'Rush':'Other '+(start+j));if(start+j===2&&extra)f.log(2,extra==='linked'?1:0,'Second report')});
 }
 f.at(29);return f;
}
const preview='preview trend prevention for mistake 1',accept='confirm trend prevention',cancel='cancel trend prevention';
const show='review trend prevention for goal 2',erase='forget trend prevention for goal 2',edit='use trend response Read the checklist twice';
const report='report trend feedback for goal 2 ',fix='correct trend feedback for goal 2 on 2026-12-29 ';
function trial(){
 const f=sample();assert.match(f.private(preview),/Private preview/);assert.match(f.private(edit),/Read the checklist twice/);assert.match(f.private(accept),/Saved/);
 f.rate=(day,result)=>{f.at(day);assert.match(f.private(report+result),/Private preview/);assert.match(f.private(accept),/Saved/)};
 return f;
}
test('mixed evidence proposes a trial only for the persistent goal',()=>{
 const f=sample(),before=f.snapshot();assert.match(f.private(detail),/preview trend prevention for mistake 1 and goal 2/);
 assert.match(f.private(preview),/Goal 2 • Write ideas.*\n.*12-06.*12-07.*12-20.*12-21/);
 assert.equal(before,f.snapshot());assert.match(f.private(preview+' and goal 1'),/possible decline/);
});
test('recent repeats alone cannot qualify',()=>{
 const f=sample('RR','','RR','');assert.match(f.private(preview),/two dates in each period/);
});
test('multiple persistent goals require selection',()=>{
 const f=sample('RR','RR','RR','RR');assert.match(f.private(preview),/Which persistent goal/);assert.match(f.private(preview+' and goal 1'),/Private preview.*Review notes/);
});
test('explicit custom trial persists privately over seven days',()=>{
 const f=trial();assert.match(f.tab().respond(show).text,/Read the checklist twice.*\n2026-12-29 through 2027-01-04/);
 assert.match(f.private(preview),/Nothing replaced/);
});
test('cancel and question-form approvals cannot write',()=>{
 const f=sample(),before=f.snapshot();f.private(preview);f.private(cancel);f.private(accept);f.private(preview);f.private(accept+'?');assert.equal(before,f.snapshot());
});
test('cross-tab source correction invalidates approval',()=>{
 const f=sample();f.private(preview);const tab=f.tab();tab.respond('preview unlink mistake 5');tab.respond('apply mistake link');assert.match(f.private(accept),/fresh/);
});
test('rating is optional and its preview reversible',()=>{
 const f=trial(),before=f.snapshot();assert.match(f.private(report+'helped'),/No incident/);f.private(cancel);assert.equal(before,f.snapshot());
 assert.match(f.private(show),/Reported use • 0 dates.*Unreported • 2026-12-29/);
});
test('uncertain, skipped, unnecessary and missing days stay separate',()=>{
 const f=trial();f.rate(29,'unsure');f.rate(30,'not tried');f.rate(31,'not needed');f.at(32);
 assert.match(f.private(show),/unsure.*\n.*not tried.*\n.*not needed.*\nReported use • 1 dates.*Unreported • 2027-01-01.*\nNeed two/);
});
test('no repeat advice until two clear reports',()=>{
 const f=trial();f.rate(29,'helped');assert.match(f.private(show),/Need two/);f.rate(30,'helped');assert.match(f.private(show),/Consider repeating.*cannot establish/);
});
test('negative and conflicting reports adapt review without editing the response',()=>{
 const f=trial();f.rate(29,'did not help');f.rate(30,'did not help');assert.match(f.private(show),/different response/);
 f.rate(31,'helped');assert.match(f.private(show),/Read the checklist twice[\s\S]*Mixed ratings/);
});
test('one rating per day, corrections require original date and confirmation',()=>{
 const f=trial();f.rate(29,'helped');assert.match(f.private(report+'unsure'),/once/);
 assert.match(f.private(fix+'unsure'),/helped → unsure/);f.private(accept);assert.match(f.private(show),/12-29 • unsure/);
});
test('single report removal returns date to unknown while preserving later reports',()=>{
 const f=trial();f.rate(29,'helped');f.rate(30,'helped');f.private(fix+'remove');f.private(accept);
 assert.match(f.private(show),/12-30 • helped.*\n.*Unreported • 2026-12-29.*\nNeed two/);
});
test('closed trial rejects new feedback but allows correction during retention',()=>{
 const f=trial();f.rate(29,'helped');f.at(36);assert.match(f.private(show),/Trial closed/);assert.match(f.private(report+'helped'),/once/);
 assert.match(f.private(fix+'remove'),/Private preview/);f.at(43);assert.match(f.private(show),/No retained/);
});
test('forgetting trial requires approval and preserves trend evidence',()=>{
 const f=trial();f.rate(29,'helped');f.private(erase);f.private(cancel);assert.match(f.private(show),/helped/);
 f.private(erase);assert.match(f.private(accept),/erased/);assert.doesNotMatch(f.snapshot(),/Read the checklist twice/);assert.match(f.private(review),/Mixed across goals/);
});
test('opt out removes trial and ratings while preserving the original links',()=>{
 const f=trial();f.rate(29,'helped');f.private(disable);assert.doesNotMatch(f.snapshot(),/trendTrial|Read the checklist twice/);f.private(enable);assert.match(f.private(review),/Mixed/);
});
test('private mode hides review and rejects a staged rating',()=>{
 const f=trial();f.private(report+'helped');f.tab().respond('hide personal greeting');assert.doesNotMatch(f.private(show),/Read the checklist|Write ideas/);assert.doesNotMatch(f.private(accept),/Saved/);
});
test('active matching response seeds the trial, an edited trial leaves the plan intact',()=>{
 const f=sample();f.private('preview prevention for mistake 5 and goal 2');f.private('set prevention response to Check one fact');
 assert.match(f.private('accept prevention plan'),/Plan accepted/);assert.match(f.private(preview),/From your active prevention plan.*Check one fact/);
 f.private(edit);f.private(accept);assert.match(f.private(show),/Read the checklist twice/);assert.match(f.private('review prevention for goal 2'),/Check one fact/);
});
test('editing a trial cannot extend its two-minute approval',()=>{
 const f=sample();f.private(preview);f.time+=110000;f.private(edit);f.time+=10000;assert.match(f.private(accept),/fresh/);
 assert.doesNotMatch(f.snapshot(),/trendTrial/);
});
test('feedback neither logs a new mistake nor marks the goal worked',()=>{
 const f=trial(),journal=f.ask('mistake history'),progress=f.ask('progress for goal 2');f.rate(29,'helped');
 assert.equal(f.ask('mistake history'),journal);assert.equal(f.ask('progress for goal 2'),progress);
});
test('erasing all goal links removes their dependent trial',()=>{
 const f=trial();f.private('forget linked mistakes for goal 2');assert.doesNotMatch(f.snapshot(),/trendTrial|Read the checklist twice/);
});
test('removing a trial leaves an independently accepted trial on another goal',()=>{
 const f=sample('RR','RR','RR','RR');for(const i of [1,2]){f.private(preview+' and goal '+i);f.private(accept)}
 f.private(erase);f.private(accept);assert.match(f.private('review trend prevention for goal 1'),/Goal 1 • Review notes/);assert.match(f.private(show),/No retained/);
});
