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
test('open steps remain untimed and learned data requires explicit request',()=>{
 const f=multi(),before=f.snapshot(),msg=f.private(begin);assert.equal(msg.match(/Estimate needed/g).length,3);assert.doesNotMatch(msg,/Helped on/);assert.equal(before,f.snapshot());
});
test('default maximizes distinct goals and shows remaining shortfall',()=>{
 const msg=multi().previewDay();assert.match(msg,/Fits • Goal 2.*12-08.*\nWait • Goal 1.*10 more min.*\nFits • Goal 3.*\n3 min unallocated/);
});
test('user priority can trade breadth for one goal without changing saved order',()=>{
 const f=multi(),before=f.snapshot();f.previewDay();const msg=f.private(first);assert.match(msg,/Fits • Goal 1.*13 min/);assert.equal(msg.match(/Fits •/g).length,1);
 assert.match(f.private('clear checklist priority'),/Wait • Goal 1/);assert.equal(before,f.snapshot());
});
test('opt-in uses reported actual duration to cover all three with dates',()=>{
 const f=multi();f.previewDay();const msg=f.private(learn);assert.equal(msg.match(/Fits •/g).length,3);assert.match(msg,/3 min short attempt instead of 13 min.*12-06, 2026-12-05/);assert.match(msg,/0 min unallocated/);
 assert.doesNotMatch(f.private(full),/short attempt instead/);
});
test('larger budget restores full step automatically',()=>{
 const f=multi();f.previewDay();f.private(learn);assert.match(f.private('change checklist budget to 25 minutes'),/Read notes • 13 min full step/);
});
test('deadline wins a tie when only one fits and unsatisfied priority does not strand time',()=>{
 const f=multi();f.previewDay();f.private('change checklist budget to 7 minutes');assert.match(f.private(first),/Wait • Goal 1.*\nFits • Goal 2/);
});
test('choice of another checklist row invalidates former estimate and learned duration',()=>{
 const f=multi();f.previewDay();f.private(learn);assert.match(f.private('use step 2 for goal 1 today'),/Read summary • Estimate needed/);
});
test('pending work consumes time while completed work is excluded',()=>{
 const f=multi();f.ask('plan today Existing');f.ask('estimate task 1 at 6 minutes');assert.match(f.previewDay(),/6 min pending/);
 f.ask('finish task 1');assert.match(f.previewDay(),/0 min pending/);
});
test('unknown work blocks selection until explicit reserve',()=>{
 const f=multi();f.ask('plan today Other');assert.doesNotMatch(f.previewDay(),/Fits •/);assert.match(f.private('reserve 8 minutes for untimed tasks'),/8 min reserved[\s\S]*Fits • Goal 2/);
});
test('duplicates in daily list and between goals do not create second copies',()=>{
 const f=multi();f.ask('plan today Read notes');f.addStep('Write outline',3);assert.match(f.previewDay(),/Already on today/);
 f.private('use step 2 for goal 3 today');f.private('estimate goal 3 at 5 minutes');assert.match(f.private('reserve 1 minute for untimed tasks'),/Same task already included/);
});
test('confirmed plan adds the preview and leaves attempt pending without progress',()=>{
 const f=multi();f.previewDay();f.private(learn);assert.match(f.private(commit),/Added 3 tasks/);f.reload();
 assert.match(f.ask(total),/^15 estimated/);assert.match(f.reviewF(),/12-07.*planned 3 min • unreported/);assert.match(f.ask('progress for goal 1'),/No days logged/);
});
test('undo removes only this batch and its pending trial',()=>{
 const f=multi();f.ask('plan today Other');f.ask('estimate task 1 at 1 minute');f.previewDay();f.private(learn);f.private(commit);assert.match(f.private(reverse),/Removed only/);
 assert.match(f.ask(total),/^1 estimated/);assert.doesNotMatch(f.reviewF(),/12-07/);
});
test('cancellation, uncertain consent, stale and concurrent approvals cannot write',()=>{
 for(const act of [f=>f.private('cancel checklist day'),f=>f.private(commit+'?'),f=>f.time+=120000,f=>f.tab().respond('plan today Other')]){
 const f=multi();f.previewDay();act(f);const before=f.snapshot();f.private(commit);assert.equal(f.snapshot(),before);}
});
test('privacy controls hide goal names, dates and learned trials',()=>{
 for(const q of ['pause coaching for goal 1','hide personal greeting','pause learning','skip step reminders for goal 1 today']){
 const f=multi();f.private('enable step reminders for goal 1');f.ask(q);f.private(begin);assert.doesNotMatch(f.private(learn),/Review notes|Read notes|12-05/);}
});
test('paused feedback suppresses the short option',()=>{
 const f=multi();f.private('pause'+scope);f.previewDay();assert.doesNotMatch(f.private(learn),/Helped on/);
});
test('one remaining task slot prevents overbooking',()=>{
 const f=multi();for(let n=1;n<=9;n++){f.ask('plan today Item '+n);f.ask('estimate task '+n+' at 1 minute');}
 f.previewDay();const msg=f.private('change checklist budget to 50 minutes');assert.equal(msg.match(/Fits •/g).length,1);assert.match(msg,/No daily task slot/);
});
test('failed storage commits no tasks or feedback',()=>{
 const f=multi();f.previewDay();f.private(learn);const before=f.snapshot();f.fail=true;assert.match(f.private(commit),/Could not save/);assert.equal(f.snapshot(),before);
});
test('counterfactual coverage reports the priority cost and the gain from shortening',()=>{
 const f=multi();f.previewDay();assert.match(f.private(first),/covers 1 of 2 possible goals/);
 assert.match(f.private(learn),/full steps cover 1 goal.*coverage to 3/);
});
