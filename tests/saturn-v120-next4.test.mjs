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
const fit='How can I fit File pages?',more='What if I add 5 minutes?',move='What if I prioritize File pages?',postpone='What if I postpone Write outline?',useAlt='use that alternative',original='back to my preview';
function returning(lock=false){const f=committed(lock);f.private(replan);return f;}
function ambiguous(){
 const f=multi();f.addStep('Read pages',3);f.previewDay();f.private('use step 2 for goal 3 today');f.private('estimate goal 3 at 5 minutes');f.private(learn);f.private(commit);f.reload();f.private(replan);return f;
}
test('exact named interruption and resume use explicit remaining time',()=>{
 const f=returning();assert.match(f.private('I was interrupted during Read notes after 8 minutes'),/Paused task 2.*Time spent/);
 assert.match(f.private('resume Read notes with 2 minutes left'),/Next • task 2.*2 min left/);
});
test('named priority and pause edits target the visible task only',()=>{
 const f=returning(),before=f.snapshot();assert.match(f.private('prioritize file PAGES in this plan'),/Next • task 3.*\nWait • task 1/);
 assert.match(f.private('postpone File pages in this plan'),/Paused • task 3/);assert.equal(f.snapshot(),before);
});
test('ambiguous fragment waits for explicit clarification and carries the operation',()=>{
 const f=ambiguous();assert.match(f.private('pause Read in this plan'),/Which task.*Read notes.*Read pages/);
 assert.match(f.private(apply),/before confirming/);assert.match(f.private('I meant Read pages'),/Paused • task 3/);
});
test('numbered clarification keeps the hypothetical read-only',()=>{
 const f=ambiguous();f.private('what if I prioritize Read?');assert.match(f.private('task 3'),/What if.*\nOrder • #3 Read pages/);
});
test('partial substrings cannot guess a task',()=>{
 const f=returning();assert.match(f.private('what if I postpone out?'),/No visible pending/);assert.match(f.private(apply),/before confirming/);
});
test('recovery names minimum extra time and exact displacement',()=>{
 const f=returning(),before=f.snapshot(),msg=f.private(fit);assert.match(msg,/add 5 min \(15 total\)/);assert.match(msg,/Move it first.*Would wait • #1 Write outline/);
 assert.match(msg,/Postpone #1 Write outline.*Now fits • #3 File pages/);assert.equal(f.snapshot(),before);
});
test('earlier waiting tasks are included when computing minimum addition',()=>{
 const f=committed();f.private('replan today with 3 minutes');assert.match(f.private(fit),/add 12 min \(15 total\)/);
});
test('already fitting, paused and unestimated targets have different guidance',()=>{
 const f=returning();assert.match(f.private('Can I recover Read notes?'),/already fits/);
 f.private('pause File pages in this plan');assert.match(f.private(fit),/paused/);
 f.ask('clear estimate for task 3');f.private(replan);assert.match(f.private(fit),/remaining estimate/);
});
test('hypothetical budget cannot be saved directly and can be discarded',()=>{
 const f=returning(),before=f.snapshot();assert.match(f.private(more),/15 min.*\n.*\nNow fits • #3 File pages/);
 assert.match(f.private(apply),/before confirming/);assert.match(f.private(original),/10 min[\s\S]*Wait • task 3/);assert.equal(f.snapshot(),before);
});
test('adopting hypothetical requires separate confirmation and supports undo',()=>{
 const f=returning(),before=f.snapshot();f.private(more);assert.match(f.private(useAlt),/Remaining preview • 15/);assert.equal(f.snapshot(),before);
 assert.match(f.private(apply),/saved separately/);assert.match(f.private(revertDay),/restored/);assert.match(f.private(again),/No remaining plan/);
});
test('priority alternative shows order and persists only after consent',()=>{
 const f=returning();assert.match(f.private(move),/Order • #3 File pages, #2 Read notes.*\nNow fits.*Would wait • #1/);f.private(useAlt);f.private(apply);f.reload();
 assert.match(f.private(again),/Next • task 3.*\nWait • task 1/);
});
test('postponement retains the underlying task and leaves estimates unchanged',()=>{
 const f=returning();assert.match(f.private(postpone),/postpone #1.*\n.*\nNow fits • #3/);
 assert.match(f.private(useAlt),/Paused • task 1/);f.private(apply);assert.match(f.ask(total),/^15 estimated/);assert.match(f.ask('daily progress'),/0 of 3/);
});
test('locks protect capacity and cannot be hypothetical postponements',()=>{
 const f=returning(true);assert.match(f.private('How can I fit Write outline?'),/Changing order alone is insufficient.*\nNo single unlocked/);
 assert.match(f.private('what if I postpone File pages?'),/locked commitment/);
});
test('unknown outside work blocks unsound comparisons',()=>{
 const f=committed();f.ask('plan today Other');f.private(replan);assert.match(f.private(more),/untimed outside.*\nResolve/);
});
test('hypothetical preserves current draft changes when discarded',()=>{
 const f=returning();f.private(resume);f.private(move);assert.match(f.private(original),/task 2.*2 min left/);
});
test('muted and completed tasks never appear as named options',()=>{
 for(const q of ['pause coaching for goal 1','finish task 2']){
 const f=committed();f.ask(q);f.private(replan);assert.match(f.private('what if I postpone Read notes?'),/No visible pending/);}
});
test('newer work, expiry and tentative adoption block hypothetical approval',()=>{
 for(const fn of [f=>f.tab().respond('finish task 1'),f=>f.time+=120000,f=>f.private(useAlt+'?')]){
 const f=returning();f.private(move);fn(f);const before=f.snapshot();f.ask(useAlt);f.private(apply);assert.equal(f.snapshot(),before);}
});
test('bare exact clarification carries named interruption without assuming elapsed progress',()=>{
 const f=ambiguous();f.private('I was interrupted on Read');assert.match(f.private('Read pages'),/Paused task 3/);
});
test('trial time can resolve a known lock shortage without editing the base budget',()=>{
 const f=committed(true);f.private('replan today with 3 minutes');assert.match(f.private('what if I add 2 minutes?'),/5 min.*\nOrder • #3 File pages/);
 assert.match(f.private(original),/needs 2 extra minutes/);
});
