import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

function page(){
 const data=new Map(),f={time:new Date(2026,11,1,12).getTime()};
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>{if(f.fail)throw Error('full');data.set(k,v)},removeItem:k=>data.delete(k)});
 let brain;
 f.tab=()=>T.brain('member',store,store,()=>f.time);
 f.reload=()=>{brain=T.brain('member',store,store,()=>f.time)};f.reload();
 f.at=(day,hour=12)=>{f.time=new Date(2026,11,day,hour).getTime()};
 f.ask=q=>brain.respond(q)?.text;
 f.private=q=>{const r=brain.respond(q);assert.equal(r?.private,true,q);return r.text};
 f.snapshot=()=>JSON.stringify([...data]);f.preview=()=>brain.recap(true,true);
 f.recap=()=>brain.recap(true);
 f.ask('learn my habits');return f;
}
function ready(){
 const f=page();f.ask('enable goal coaching');f.ask('my goal is Read');f.ask('my goal is Write');
 f.review=(i=1)=>f.private('review steps for goal '+i);
 f.confirm=(i=1)=>f.private('confirm step change for goal '+i);
 f.edit=(q,i=1)=>{assert.match(f.private(q),/confirm step change/);assert.match(f.confirm(i),/saved/)};
 f.add=(name='Read one page',i=1)=>f.edit('add step for goal '+i+' '+name,i);
 f.enable=()=>f.private('enable step reminders for goal 1');
 return f;
}
const scope=' for step 1 of goal 1';
const enable='enable focus window for goal 1',confirm='confirm focus observation for goal 1',review='review focus window for goal 1',show='show focus observations for goal 1';
function setup(){
 const f=ready();assert.match(f.private(enable),/enabled/);
 f.record=(d,h,state='focused',goal=1)=>{
  f.at(d,h);assert.match(f.private(state+' now for goal '+goal),/confirm focus observation/);
  assert.match(f.private('confirm focus observation for goal '+goal),/saved/);
 };
 f.compare=(a,b)=>{for(let i=0;i<a.length;i++){
  f.record(i+1,9,a[i]?'focused':'distracted');f.record(i+1,14,b[i]?'focused':'distracted');
 }};
 return f;
}
const pair='compare focus blocks 08:00 and 12:00 for goal 1',plan='try step 1 for 10 minutes in the first block tomorrow',apply='confirm focus trial for goal 1',trial='review focus trial for goal 1';
function observed(){
 const f=setup();f.add('Read one page');f.compare([1,1,0],[0,1,0]);
 f.pick=(s=plan)=>{f.private(pair);return f.private(s)};
 f.save=()=>{assert.match(f.pick(),/Preview/);assert.match(f.private(apply),/saved/)};
 return f;
}
const consent='enable trial feedback for goal 1',reviewTrial='review trial feedback for goal 1',approve='confirm trial feedback for goal 1';
function planned(){
 const f=observed();f.save();f.at(4,9);
 f.check=()=>f.private(reviewTrial);
 f.previewReport=(state='tried focused')=>f.private('report focus trial for goal 1 '+state);
 f.confirmReport=()=>f.private(approve);
 f.report=(state)=>{assert.match(f.previewReport(state),/Self-report only/);assert.match(f.confirmReport(),/saved/)};
 return f;
}
test('feedback requires trial-specific consent, questions cannot enable it',()=>{
 const f=planned();f.private(consent+'?');assert.match(f.previewReport(),/Enable trial feedback/);
 assert.match(f.check(),/Feedback off/);
});
test('future block rejects premature reporting even on planned date',()=>{
 const f=planned();f.at(4,7);f.private(consent);assert.match(f.previewReport(),/from the start/);
 assert.match(f.check(),/has not started/);
});
test('preview and cancellation do not write any result',()=>{
 const f=planned();f.private(consent);const before=f.snapshot();f.previewReport();f.private('cancel trial feedback');f.confirmReport();assert.equal(f.snapshot(),before);
});
test('confirmed skipped report survives reload without recording a distraction or task progress',()=>{
 const f=planned();f.private(consent);const samples=f.private(show),shares=f.private(review);f.report('skipped');f.reload();
 assert.match(f.private(trial),/Self-report • skipped/);assert.equal(f.private(show),samples);assert.equal(f.private(review),shares);assert.match(f.review(),/0\/1/);
});
test('same-block observation can conflict with report without overriding either',()=>{
 const f=planned();f.private(consent);f.record(4,9,'distracted');f.report();
 const before=f.snapshot();assert.match(f.check(),/tried focused[\s\S]*09:00 • distracted.*No task attribution[\s\S]*No completion/);assert.equal(f.snapshot(),before);
});
test('earlier observation flagged when trial was planned later in the block',()=>{
 const f=observed();f.at(3,15);f.pick('try step 1 for 5 minutes in the second block today');f.private(apply);
 assert.match(f.private(reviewTrial),/14:00.*before planning/);
});
test('outside-block observations are not used as trial evidence',()=>{
 const f=planned();f.record(4,13);assert.match(f.check(),/No visible timed observation/);
});
test('same-day checklist completion cannot establish exact timing or trial participation',()=>{
 const f=planned();f.private(consent);f.edit('finish step 1 for goal 1');
 assert.match(f.check(),/Outcome unknown[\s\S]*marked done 2026-12-04 on the planned date.*Time of completion unknown/);
});
test('step identity survives renumbering and distinguishes later completion',()=>{
 const f=observed();f.add('Second');f.pick('try step 2 for 5 minutes in the first block tomorrow');f.private(apply);
 f.edit('remove step 1 for goal 1');f.at(5);f.edit('finish step 1 for goal 1');
 assert.match(f.private(reviewTrial),/2026-12-05 after the planned date/);
});
test('replacement at the same index cannot inherit trial completion',()=>{
 const f=planned();f.private(consent);f.edit('revise step 1 for goal 1 to Another task');f.edit('finish step 1 for goal 1');
 assert.match(f.check(),/link unavailable/);assert.match(f.previewReport(),/unavailable/);
});
test('explicit corrections preview original value, rejecting silent overwrite',()=>{
 const f=planned();f.private(consent);f.report('tried unsure');assert.match(f.previewReport('skipped'),/Already reported/);
 const before=f.snapshot();assert.match(f.private('correct focus trial for goal 1 tried distracted'),/replace “tried unsure”/);assert.equal(f.snapshot(),before);
 f.confirmReport();assert.match(f.check(),/Self-report • tried distracted/);
});
test('late check-ins show actual reporting day, beyond seven dates blocked',()=>{
 const f=planned();f.private(consent);f.at(10);f.report();assert.match(f.check(),/reported 2026-12-10/);
 f.at(11);assert.match(f.private('correct focus trial for goal 1 skipped'),/next six local dates/);
});
test('disable hides self-report, clear requires confirmation and preserves plan and observation',()=>{
 const f=planned();f.private(consent);f.record(4,9);f.report('skipped');f.private('disable trial feedback for goal 1');
 assert.doesNotMatch(f.check(),/Self-report • skipped/);const before=f.snapshot();f.private('clear trial feedback for goal 1');assert.equal(f.snapshot(),before);
 f.private('confirm clear trial feedback for goal 1');f.private(consent);assert.match(f.check(),/planned 2026-12-04[\s\S]*Outcome unknown[\s\S]*09:00/);
});
test('quiet settings prevent feedback disclosure',()=>{
 for(const q of ['pause learning','hide personal greeting','skip focus window for goal 1 today','pause coaching for goal 1']){
  const f=planned();f.private(consent);f.report();f.private(q);assert.doesNotMatch(f.check(),/tried focused|2026-12-04/);
 }
});
test('expired, invalid, stale and wrong-goal approvals cannot save',()=>{
 for(const mode of ['expire','invalid','changed','wrong','question']){
  const f=planned();f.private(consent);f.previewReport();
  if(mode==='expire')f.time+=120000;if(mode==='invalid')f.previewReport('maybe');
  if(mode==='changed')f.tab().respond('worked on goal 1');
  const before=f.snapshot();f.private(mode==='wrong'?approve.replace('1','2'):mode==='question'?approve+'?':approve);assert.equal(f.snapshot(),before,mode);
 }
});
test('replacement warns about feedback loss and requires fresh consent',()=>{
 const f=planned();f.private(consent);f.report();assert.match(f.pick(),/erase its feedback/);f.private(apply);assert.match(f.check(),/Feedback off/);
});
test('failed correction retains prior feedback',()=>{
 const f=planned();f.private(consent);f.report();f.private('correct focus trial for goal 1 skipped');f.fail=true;assert.match(f.confirmReport(),/Could not save/);
 f.fail=false;assert.match(f.check(),/Self-report • tried focused/);
});
