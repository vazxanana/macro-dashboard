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
 f.snapshot=()=>JSON.stringify([...data]);
 f.ask('learn my habits');f.private('enable mistake practice');
 f.log=(day,label)=>{f.at(day);assert.match(f.ask('log mistake '+label),/Logged/)};
 return f;
}
const review='review practice check-ins for response 1',general='review practice check-ins';
const inspect=n=>'explain practice check-in for response 1 on 2026-12-'+String(n).padStart(2,'0');
function plan(custom=''){
 const f=page();f.log(1,'Rush');f.log(2,'Rush');
 f.ask('when I Rush, remind me to Read checklist');f.ask('when I Late, remind me to Read checklist');
 f.at(3);f.private('preview practice for mistake 1'+(custom?' with '+custom:''));
 assert.match(f.private('start practice plan'),/Practice started/);
 f.mark=(day,value)=>{f.at(day);assert.match(f.private('practice check-in '+value),/saved/)};
 return f;
}
function sample(){
 const f=plan();f.mark(3,'helped');f.ask('response 1 did not help');
 f.mark(4,'skipped');f.log(6,'Rush');f.mark(6,'stuck');f.at(7);return f;
}
test('exact selected response, counts and example dates, read only across reload',()=>{
 const f=sample(),before=f.snapshot();f.reload();const s=f.private(review);
 assert.match(s,/Response 1 .*Rush.*Read checklist/);assert.match(s,/2 practice days/);
 assert.match(s,/Helped • 1 • 2026-12-03\sStuck • 1 • 2026-12-06\sSkipped • 1 • 2026-12-04/);
 assert.match(s,/matching journal entry • 1 • 2026-12-06/);
 f.private(inspect(6));assert.equal(f.snapshot(),before);
});
test('past gaps, open today and future dates are separate',()=>{
 const f=sample();assert.match(f.private(review),/Unreported past days • 1 • 2026-12-05\sOpen today • 2026-12-07\sUpcoming days • 2/);
 assert.match(f.private(inspect(5)),/unreported[\s\S]*cannot be backfilled/);
 assert.match(f.private(inspect(7)),/open today[\s\S]*practice check-in helped/);
 assert.match(f.private(inspect(8)),/upcoming/);assert.match(f.private(inspect(10)),/Choose a date/);
});
test('rating and practice answers can disagree without double counting',()=>{
 const f=sample();assert.match(f.private(review),/0 helpful of 1 rated days/);
 assert.match(f.private(inspect(3)),/03 • helped[\s\S]*rating • did not help/);
 f.ask('forget feedback for response 1');assert.match(f.private(review),/No separate response ratings/);
});
test('same wording on a different label and changed wording do not inherit reports',()=>{
 const f=sample();assert.doesNotMatch(f.private('review practice check-ins for response 2'),/Rush|Read checklist/);
 f.ask('when I Rush, remind me to Wait longer');assert.doesNotMatch(f.private(review),/Rush|Wait longer|Read checklist/);
 assert.match(f.private(general),/Saved practice wording only.*Read checklist/);
});
test('custom response has no automatic association to a saved rule',()=>{
 const f=plan('Pause briefly');assert.match(f.private(general),/Pause briefly/);
 assert.doesNotMatch(f.private(review),/Pause briefly|Read checklist/);
});
test('correction and removal update advice and undo remains available after reading',()=>{
 const f=sample();f.private('correct practice 2026-12-03 to stuck');
 const s=f.private(review);assert.match(s,/Both latest attempts felt stuck/);
 assert.match(f.private(inspect(6)),/remove practice check-in 2026-12-06/);
 f.private('remove practice check-in 2026-12-06');assert.match(f.private(review),/Stuck • 1 .*\sSkipped.*\sUnreported past days • 2/);
 f.private('undo practice change');assert.match(f.private(review),/Stuck • 2/);
});
test('closed week with no attempts suggests a preview and never solicits a late check-in',()=>{
 const f=plan();f.at(10);const s=f.private(review);
 assert.match(s,/Unreported past days • 7/);assert.match(s,/Too few attempts.*preview another practice week/);
 assert.doesNotMatch(s,/practice check-in helped|Open today|Upcoming days/);
});
test('target and a completed daily check-in change the next action',()=>{
 const f=plan();f.mark(3,'helped');assert.match(f.private(review),/Revisit the response tomorrow/);
 f.mark(4,'stuck');f.mark(5,'helped');assert.match(f.private(review),/Practice aim reached/);
});
test('privacy controls suppress both counts and detail',()=>{
 for(const q of ['pause response 1','pause learning','disable mistake practice','skip practice today','use planning only recaps','forget practice plan','forget mistakes']){
  const f=sample();f.ask(q);for(const cmd of [review,inspect(3),general])assert.doesNotMatch(f.private(cmd),/Rush|Read checklist|2026-12-03|practice days/,q);
 }
});
test('a replaced week cannot inherit old reports or old ratings',()=>{
 const f=sample();f.private('preview another practice week');f.private('start practice plan');
 const s=f.private(review);assert.match(s,/0 practice days/);assert.match(s,/No separate response ratings/);assert.doesNotMatch(s,/2026-12-03/);
});
test('muted explicitly linked goals withhold the practice evidence',()=>{
 const f=sample();for(const q of ['enable goal coaching','enable mistake goal links','my goal is Review','preview link mistake 1 to goal 1','apply mistake link','pause coaching for goal 1'])f.ask(q);
 assert.doesNotMatch(f.private(review),/Rush|Read checklist/);assert.doesNotMatch(f.private(inspect(6)),/stuck/);
});
test('stuck advice opens a preview without replacing the response or reports',()=>{
 const f=sample();f.private('correct practice 2026-12-03 to stuck');const before=f.snapshot();
 const cmd=f.private(review).match(/“(preview new practice action [^”]+)”/)[1];
 assert.match(f.private(cmd),/start practice plan/);assert.match(f.private(review),/Stuck • 2/);
 assert.equal(f.snapshot(),before);
});
