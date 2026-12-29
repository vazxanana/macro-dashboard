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
 const f=page();
 f.report=(day,s='I am tired',label='Rushing')=>{
  f.at(day);f.private('I keep '+label+(s?' when '+s:''));
  return f.private('confirm mistake');
 };
 f.review=(n=1)=>f.private('show mistake context '+n);
 return f;
}
const enable='enable trigger review',open='review trigger for mistake 1',record='record counterexample for mistake 1',confirm='confirm counterexample';
function setup(){
 const f=ready();f.private('enable mistake practice');assert.match(f.private(enable),/review on/);
 f.report(1);f.report(2,'i AM tired','rushing');f.at(3);
 f.add=()=>{assert.match(f.private(record),/without this mistake/);assert.match(f.private(confirm),/saved/)};
 f.view=()=>f.private(open);f.index=()=>f.private('review repeated triggers');
 return f;
}
const request='How can I prevent rushing for goal 1?',refer='Can we prevent that for goal 1?',approveGoal='confirm goal prevention plan',inspect='What is my prevention plan for goal 1?',remove='forget that goal prevention plan',forget='confirm forgetting goal prevention plan',adjust='change that goal response to Read the checklist';
function goals(f=setup()){
 for(const q of ['enable goal coaching','enable mistake goal links','my goal is Review notes','my goal is Write ideas'])f.ask(q);
 return f;
}
function accepted(){
 const f=goals();assert.match(f.private(request),/New links proposed/);assert.match(f.private(approveGoal),/Plan saved/);return f;
}
const feedback='How did my prevention plan go for goal 1?',suggest='What should I change?',step='Try one short pause instead',aim='Aim for 2 days instead',save='confirm feedback adjustment';
const invite='follow up on that plan',consent='confirm plan follow-through';
const named='How am I doing with Review notes?',other='What about Write ideas?',back='Go back to the previous goal',whyPlan='Did that help?',hide='Leave 2026-12-03 out',restore='Put 2026-12-03 back';
const nextStep='What should I do next?',pick='preview step 1',block='What could get in the way?',add='confirm checklist addition',stop='cancel checklist addition';
function steps(){
 const f=accepted();
 f.edit=(q,i=1)=>{assert.match(f.private(q),/confirm step change/);f.private('confirm step change for goal '+i)};
 f.addStep=(s,i=1)=>f.edit('add step for goal '+i+' '+s,i);
 f.addStep('Read notes');f.addStep('Read summary');
 const scope=' for step 1 of goal 1';
 f.modify=(op,value='')=>{assert.match(f.private(op+scope+(value?' '+value:'')),/confirm blocker change/);f.private('confirm blocker change'+scope)};
 f.block=(n,reason='Too noisy')=>{f.at(n);f.modify('log blocker',reason)};
 f.start=()=>{f.private(named);return f.private(nextStep)};
 return f;
}
function blocked(){
 const f=steps();f.modify('enable blocker reflections');f.block(4);f.modify('save recovery','Go upstairs');f.block(5);return f;
}
const short='Make that step smaller',approve='confirm short attempt',undo='undo short attempt',total='how much work is left';
function trial(n){
 const f=blocked();
 if(n!==undefined){f.ask('plan today Read notes');if(n)f.ask('estimate task 1 at '+n+' minutes');}
 f.start();f.private(pick);return f;
}
const scope=' short feedback for step 1 of goal 1',enableF='enable'+scope,historyF='review'+scope,confirmF='confirm short feedback',natural='I tried 3 minutes and it helped';
function enabled(){
 const f=blocked();assert.match(f.private(enableF),/enabled/);
 f.plan=n=>{f.at(n);f.start();f.private(pick);return f.private(short)};
 f.try=(n,r=natural)=>{f.plan(n);assert.match(f.private(approve),/Added/);if(r){assert.match(f.private(r),/Preview/);assert.match(f.private(confirmF),/saved/);}};
 f.reviewF=()=>f.private(historyF);return f;
}
function learned(){const f=enabled();f.try(5);f.try(6);return f;}
const begin='plan my goals in 15 minutes',learn='use learned short attempts',full='use full steps only',commit='confirm checklist day',reverse='undo checklist day',first='put goal 1 first in this plan';
function multi(){
 const f=learned();f.at(7);f.addStep('Write outline',2);f.ask('my goal is Organize');f.addStep('File pages',3);
 f.ask('set deadline for goal 2 2026-12-08');
 f.previewDay=()=>{f.private(begin);for(const [i,n] of [[1,13],[2,7],[3,5]])f.private('estimate goal '+i+' at '+n+' minutes');return f.private('show checklist day')};
 return f;
}
const replan='replan today with 10 minutes',again='review remaining plan',apply='confirm remaining plan',revertDay='undo remaining plan',interrupted='I was interrupted on task 2 after 6 minutes',resume='resume task 2 with 2 minutes left';
function committed(lock=false){
 const f=multi();f.previewDay();f.private(learn);if(lock)f.private('lock goal 3');assert.match(f.private(commit),/Added 3/);f.reload();return f;
}
test('return after reload reserves locked task ahead of saved order',()=>{
 const f=committed(true),before=f.snapshot();assert.match(f.private("I'm back with 10 minutes left"),/Next • task 3.*locked.*5 min.*\nWait • task 1.*7 min.*\nNext • task 2.*3 min/);assert.equal(f.snapshot(),before);
});
test('finished task stays excluded and a pending step is not completed by separate progress',()=>{
 const f=committed();f.ask('finish task 1');f.ask('worked on goal 1');const msg=f.private(replan);
 assert.match(msg,/Done • task 1/);assert.match(msg,/Next • task 2.*separate goal progress logged/);assert.match(msg,/2 min unallocated/);
});
test('checklist completion does not close an independently open daily task',()=>{
 const f=committed();f.edit('mark step 1 for goal 1 done');assert.match(f.private(replan),/task 2.*checklist step marked done, daily task still open/);
});
test('new external tasks are reserved without moving or renaming them',()=>{
 const f=committed();f.ask('plan today Call');f.ask('estimate task 4 at 4 minutes');const msg=f.private(replan);
 assert.match(msg,/4 min reserved/);assert.doesNotMatch(msg,/Call/);assert.match(msg,/Wait • task 1/);
});
test('unknown external time blocks approval until estimated',()=>{
 const f=committed();f.ask('plan today Other');const before=f.snapshot();assert.match(f.private(replan),/untimed outside/);assert.match(f.private(apply),/Cannot confirm/);assert.equal(f.snapshot(),before);
});
test('edited task title breaks the association and preserves unrelated work',()=>{
 const f=committed();f.ask('edit task 1 Other');const msg=f.private(replan);assert.match(msg,/7 min reserved/);assert.doesNotMatch(msg,/Write outline|Other/);
});
test('interruption pauses and asks for remaining time even if spent exceeds estimate',()=>{
 const f=committed();f.private(replan);const before=f.snapshot(),msg=f.private(interrupted);
 assert.match(msg,/Time spent does not tell me time left/);assert.match(msg,/Paused • task 2/);
 assert.match(f.private(resume),/Next • task 2.*2 min left/);f.private('cancel remaining plan');assert.equal(f.snapshot(),before);
});
test('saved remaining minutes survive reload separately from estimate and progress',()=>{
 const f=committed();f.private(replan);f.private(resume);assert.match(f.private(apply),/saved separately/);f.reload();
 assert.match(f.private(again),/task 2.*2 min left/);assert.match(f.ask(total),/^15 estimated/);assert.match(f.ask('daily progress'),/0 of 3/);assert.match(f.reviewF(),/12-07.*unreported/);
});
test('changed daily estimate supersedes stale remaining minutes',()=>{
 const f=committed();f.private(replan);f.private(resume);f.private(apply);f.ask('estimate task 2 at 8 minutes');assert.match(f.private(again),/task 2.*8 min left.*estimate changed/);
});
test('interrupted lock requires explicit unlock or resume',()=>{
 const f=committed(true);f.private(replan);f.private('pause task 3 in this plan');assert.match(f.private(apply),/Locked task 3 needs/);
 assert.doesNotMatch(f.private('unlock task 3 in this plan'),/Cannot confirm/);f.private(apply);f.reload();assert.match(f.private(again),/Paused • task 3/);
});
test('protected time shortage is exact and smaller budget is reversible',()=>{
 const f=committed(true);assert.match(f.private('replan today with 3 minutes'),/needs 2 extra minutes/);assert.match(f.private('I now have 6 minutes'),/1 min unallocated/);
});
test('priority moves a pending step in the proposed order only',()=>{
 const f=committed();f.private(replan);const before=f.snapshot();assert.match(f.private('prioritize task 3 in this plan'),/Next • task 3.*\nWait • task 1/);assert.equal(f.snapshot(),before);
});
test('undo restores earlier confirmed remaining estimates',()=>{
 const f=committed();f.private(replan);f.private(resume);f.private(apply);f.private(again);f.private('task 2 needs 4 minutes');f.private(apply);
 assert.match(f.private(revertDay),/restored/);assert.match(f.private(again),/task 2.*2 min left/);
});
test('removed task is never reconstructed',()=>{
 const f=committed();f.ask('remove task 2');assert.doesNotMatch(f.private(replan),/Read notes/);f.private(apply);assert.match(f.ask('daily progress'),/0 of 2/);
});
test('quiet settings and muted goals suppress details',()=>{
 for(const q of ['pause coaching for goal 1','hide personal greeting','pause learning']){const f=committed();f.ask(q);assert.doesNotMatch(f.private(replan),/Read notes/);}
});
test('midnight, timeout and concurrent work invalidate consent',()=>{
 for(const fn of [f=>f.at(8),f=>f.time+=120000,f=>f.tab().respond('finish task 1'),f=>f.private(apply+'?')]){
 const f=committed();f.private(replan);fn(f);const before=f.snapshot();f.private(apply);assert.equal(f.snapshot(),before);}
});
test('storage failure preserves prior work',()=>{
 const f=committed();f.private(replan);const before=f.snapshot();f.fail=true;assert.match(f.private(apply),/Could not save/);assert.equal(f.snapshot(),before);
});
test('later shorter review preserves completed task record and uses newest remaining budget',()=>{
 const f=committed();f.private(replan);f.private(apply);f.ask('finish task 1');f.time+=5000;
 const original=f.snapshot();const row=s=>JSON.parse(JSON.parse(s).find(([k])=>k.includes('learning'))[1]).personal.plan.find(t=>t.text==='Write outline');
 f.private('replan today with 6 minutes');f.private(apply);assert.deepEqual(row(f.snapshot()),row(original));assert.match(f.private(again),/6 min/);
});
