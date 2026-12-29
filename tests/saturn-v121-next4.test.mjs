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
const target=' for step 1 of goal 2',enableI='enable interruption learning'+target,reviewI='review interruptions'+target,forgetI='forget interruptions'+target,okI='confirm interruption change',reportI='report interruption'+target,buffer='what if I allow interruption time for task 1?',openDay='replan today with 15 minutes';
function tracking(){
 const f=committed();assert.match(f.private(enableI),/Enabled/);
 f.newDay=n=>{f.at(n);f.previewDay();f.private(learn);assert.match(f.private(commit),/Added 3/);};
 f.delay=n=>{assert.match(f.private(reportI+' lasting '+n+' minutes'),/Private preview/);assert.match(f.private(okI),/saved/);};
 return f;
}
function trained(){const f=tracking();f.delay(2);f.newDay(8);f.delay(4);f.newDay(9);f.delay(90);f.newDay(10);return f;}
const compare='compare blocks for task 1',before3=compare+' with 3 minutes before the break',inspectBlock='inspect block evidence',split='choose split plan',protect='choose protected block',reject='reject block change';
function preview(){const f=trained();f.private(openDay);return f;}
test('requires opt-in and enough earlier reports before suggesting a layout',()=>{
 for(const f of [committed(),tracking()]){f.private(openDay);assert.doesNotMatch(f.private(before3),/Uninterrupted windows/);}
});
test('asks for a user-provided break position without inferring it',()=>{
 const f=preview();assert.match(f.private(compare),/11 min available.*\nGive the available time/);assert.match(f.private('try 3 minutes before the break'),/3 min before and 8 min after/);
});
test('both options retain all seven minutes and show the surplus and cost',()=>{
 const f=preview(),snapshot=f.snapshot(),msg=f.private(before3);
 assert.match(msg,/Protected • 7 min after.*3 min held.*8 min work budget.*Read notes/);assert.match(msg,/Split • 3 min before \+ 4 min after.*11 min work budget.*File pages/);assert.equal(f.snapshot(),snapshot);
});
test('protecting before the break can avoid losing a spare fragment',()=>{
 const f=preview();assert.match(f.private(compare+' with 9 minutes before break'),/Protected • 7 min before.*0 min held.*\nSplit • 6 min before \+ 1 min after.*3 min held/);
});
test('source review preserves comparison and excludes assumptions',()=>{
 const f=preview();f.private(before3);assert.match(f.private(inspectBlock),/Median delay • 4 min[\s\S]*12-09 • 90 min[\s\S]*12-07 • 2 min.*\n.*No reason/);assert.match(f.private(split),/Selected for task 1/);
});
test('insufficient contiguous time blocks protected option while allowing split',()=>{
 const f=preview();assert.match(f.private(compare+' with 5 minutes before break'),/needs 1 more contiguous/);assert.match(f.private(protect),/feasible/);assert.match(f.private(split),/5 min before \+ 2 min after/);
});
test('revising break timing replaces earlier choices',()=>{
 const f=preview();f.private(before3);f.private('try 5 minutes before the break');assert.match(f.private(protect),/feasible/);
 f.private('try 2 minutes before break');assert.match(f.private(protect),/9 min work budget/);
});
test('invalid edge windows and tentative choices cannot commit',()=>{
 const f=preview(),snapshot=f.snapshot();f.private(before3);assert.match(f.private('try 11 minutes before break'),/Leave at least/);
 f.private(split);f.private(apply);assert.equal(f.snapshot(),snapshot);
});
test('locked targets require a single block',()=>{
 const f=preview();f.private('lock task 1 in this plan');assert.match(f.private(before3),/locked full step/);
 assert.match(f.private(split),/feasible/);assert.match(f.private(protect),/Selected/);
});
test('outside time and other locks reduce the same shared window',()=>{
 const f=trained();f.ask('plan today Meeting');f.ask('estimate task 4 at 2 minutes');f.private(openDay);f.private('lock task 2 in this plan');
 assert.match(f.private(before3),/2 outside.*3 other locked.*6 min available.*\nBoth options need 1 more/);
});
test('a one-minute task cannot be divided',()=>{
 const f=preview();f.private('task 1 needs 1 minute');assert.match(f.private(before3),/cannot be divided/);
});
test('comparison alone cannot authorize a change and rejection restores draft',()=>{
 const f=preview();f.private(resume);const snapshot=f.snapshot();f.private(before3);assert.match(f.private(apply),/before confirming/);
 assert.match(f.private(reject),/15 min[\s\S]*task 2.*2 min left/);assert.equal(f.snapshot(),snapshot);
});
test('selection is a preview and can be rejected before approval',()=>{
 const f=preview(),snapshot=f.snapshot();f.private(before3);assert.match(f.private(protect),/Remaining preview • 8 min/);
 assert.match(f.private(reject),/Remaining preview • 15 min/);assert.equal(f.snapshot(),snapshot);
});
test('confirmed split survives reload without creating a task or logging an outcome',()=>{
 const f=preview();f.private(before3);f.private(split);f.private(apply);f.reload();
 assert.match(f.private(again),/Saved layout.*Split • 3 min before \+ 4 min after/);assert.match(f.ask(total),/^15 estimated/);assert.match(f.ask('daily progress'),/0 of 3/);assert.match(f.private(reviewI),/12-09 • 90 min/);
});
test('immediate undo removes the accepted layout',()=>{
 const f=preview();f.private(before3);f.private(protect);f.private(apply);assert.match(f.private(revertDay),/restored/);assert.match(f.private(again),/No remaining/);
});
test('changed or paused evidence retires saved layout',()=>{
 const f=preview();f.private(before3);f.private(protect);f.private(apply);f.private('pause interruption learning'+target);assert.doesNotMatch(f.private(again),/Saved layout|Median/);
});
test('stale cross-tab privacy, time reversal and timeout cannot approve',()=>{
 for(const change of [f=>f.tab().respond('pause coaching for goal 2'),f=>f.time-=1,f=>f.time+=120000]){
 const f=preview();f.private(before3);change(f);const snapshot=f.snapshot();f.private(split);f.private(apply);assert.equal(f.snapshot(),snapshot);}
});
test('an already buffered draft cannot be charged twice',()=>{
 const f=preview();f.private(buffer);f.private('use that alternative');assert.match(f.private(before3),/already includes/);
});
test('reconfirming the saved preview keeps the approved layout and avoids another buffer',()=>{
 const f=preview();f.private(before3);f.private(split);f.private(apply);f.private(again);f.private(apply);assert.match(f.private(again),/Saved layout.*Split/);assert.match(f.private(buffer),/already included/);
});
