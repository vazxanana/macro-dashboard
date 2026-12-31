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
const next='review next focus trial for goal 1',retry='retry focus trial tomorrow',short='shorten focus trial to 4 minutes tomorrow',swap='switch focus trial to 12:00 tomorrow',saveNext='confirm focus follow-up for goal 1';
function follow(state='tried focused'){
 const f=planned();f.private(consent);f.report(state);
 f.choose=(q=retry)=>{f.private(next);return f.private(q)};
 f.accept=()=>f.private(saveNext);
 return f;
}
test('missing self-report never triggers advice from timed evidence alone',()=>{
 const f=planned();f.private(consent);f.record(4,9);assert.match(f.private(next),/explicit self-report/);
});
test('each explicit result has distinct cautious guidance without writes',()=>{
 for(const [state,msg] of [['skipped',/skip gives no focus evidence/],['tried distracted',/shorter session/],['tried unsure',/changing two things/],['tried focused',/experience repeats/]]){
  const f=follow(state),before=f.snapshot();assert.match(f.private(next),msg);assert.equal(f.snapshot(),before);
 }
});
test('retry shows both dates, same duration and block, warns of report removal',()=>{
 const f=follow(),before=f.snapshot();
 assert.match(f.choose(),/Previous • 2026-12-04 • 08:00–12:00 local • 10 min.*\nProposed • 2026-12-05 • 08:00–12:00 local • 10 min.*\n.*erases its feedback/);
 assert.equal(f.snapshot(),before);
});
test('shorten changes duration only and resets feedback consent',()=>{
 const f=follow('tried distracted');f.choose(short);assert.match(f.accept(),/Feedback is off/);f.reload();
 assert.match(f.private(trial),/2026-12-05 • 08:00–12:00 local • 4 min/);assert.match(f.check(),/Feedback off/);
});
test('zero, unchanged and longer durations cannot be called shorter',()=>{
 for(const n of [0,10,15]){
  const f=follow(),before=f.snapshot();assert.match(f.choose(short.replace('4',n)),/less than/);f.accept();assert.equal(f.snapshot(),before);
 }
});
test('switch shows paired evidence even if user chooses a lower share',()=>{
 const f=follow();assert.match(f.choose(swap),/12:00–16:00 local • 10 min[\s\S]*2\/3 on shared dates[\s\S]*1\/3 on shared dates/);
 f.accept();assert.match(f.private(trial),/12:00–16:00/);
});
test('same, unobserved and invalid block starts rejected',()=>{
 for(const h of ['08:00','16:00','13:00'])assert.match(follow().choose(swap.replace('12:00',h)),/different observed/);
});
test('same-day duplicate blocked while a later observed block remains available',()=>{
 const f=follow();assert.match(f.choose('retry focus trial today'),/already occupies/);
 assert.match(f.choose(swap.replace('tomorrow','today')),/Proposed • 2026-12-04 • 12:00/);
});
test('revising the preview starts from original plan and cancellation retains history',()=>{
 const f=follow(),before=f.snapshot();f.choose(short);assert.match(f.private(swap),/Proposed .*10 min/);
 f.private('cancel focus follow-up');f.accept();assert.equal(f.snapshot(),before);
});
test('a preview cannot outlive the original review or its local day',()=>{
 for(const mode of ['expire','date','reload']){
  const f=follow();f.private(next);f.time+=90000;f.private(short);
  if(mode==='expire')f.time+=30000;if(mode==='date')f.at(5);if(mode==='reload')f.reload();
  const before=f.snapshot();f.accept();assert.equal(f.snapshot(),before);
 }
});
test('approval needs correct goal, command and statement',()=>{
 for(const q of [apply,saveNext+'?',saveNext.replace('1','2')]){
  const f=follow(),before=f.snapshot();f.choose();f.private(q);f.accept();assert.equal(f.snapshot(),before);
 }
});
test('feedback correction elsewhere invalidates the preview and updates guidance',()=>{
 const f=follow();f.choose();const t=f.tab();t.respond('correct focus trial for goal 1 skipped');t.respond(approve);
 const before=f.snapshot();f.accept();assert.equal(f.snapshot(),before);assert.match(f.private(next),/skip gives no/);
});
test('completed or replaced source work cannot be retried',()=>{
 for(const q of ['finish step 1 for goal 1','revise step 1 for goal 1 to Another chapter']){
  const f=follow();f.edit(q);assert.match(f.private(next),/original step is completed, unavailable/);
 }
});
test('quiet and revoked settings hide previous feedback and suggestions',()=>{
 for(const q of ['hide personal greeting','pause learning','disable trial feedback for goal 1','skip focus window for goal 1 today','pause coaching for goal 1']){
  const f=follow();f.private(q);assert.doesNotMatch(f.private(next),/tried focused|chapter|08:00|10 min/);
 }
});
test('follow-up leaves tasks, checklist and focus samples untouched',()=>{
 const f=follow(),observations=f.private(show),steps=f.review(),tasks=f.private('show daily plan');
 f.choose();f.accept();assert.equal(f.private(show),observations);assert.equal(f.review(),steps);assert.equal(f.private('show daily plan'),tasks);
});
test('failed replacement preserves the original trial and report',()=>{
 const f=follow();f.choose();f.fail=true;assert.match(f.accept(),/Could not save/);f.fail=false;assert.match(f.check(),/tried focused/);
});
test('one-minute trial omits shortening and lists actual observed alternatives',()=>{
 const f=observed();f.pick(plan.replace('10 minutes','1 minute'));f.private(apply);f.at(4);f.private(consent);
 f.private('report focus trial for goal 1 tried distracted');f.private(approve);
 const msg=f.private(next);assert.doesNotMatch(msg,/shorten|shorter/);assert.match(msg,/switch focus trial to 12:00/);
});
test('remaining time is rechecked before same-day acceptance',()=>{
 const f=follow();f.at(4,15);f.time+=50*60000;assert.match(f.choose(swap.replace('tomorrow','today')),/Proposed/);
 f.time+=60000;const before=f.snapshot();f.accept();assert.equal(f.snapshot(),before);
});
