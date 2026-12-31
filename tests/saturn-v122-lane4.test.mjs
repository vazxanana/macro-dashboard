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
const ask='What keeps derailing Review notes?',overlap='Which dates overlap?',action='What can I try?',scope=' for step 1 of goal 1';
function reports(){
 const f=blocked();
 f.private('enable interruption learning'+scope);
 f.delay=(n,m)=>{
   f.at(n);f.private('plan my goals in 15 minutes');f.private('estimate goal 1 at 10 minutes');f.private('confirm checklist day');
   assert.match(f.private('report interruption'+scope+' lasting '+m+' minutes'),/Private preview/);
   assert.match(f.private('confirm interruption change'),/saved/);
 };
 f.delay(5,7);f.ask('worked on goal 1');f.delay(6,3);return f;
}
test('three sources count one shared day only once without saving a summary',()=>{
 const f=reports(),before=f.snapshot(),s=f.private(ask);assert.match(s,/5 distinct/);assert.match(s,/Interruption.*7 min/);assert.match(s,/Mistake.*Rushing.*Repeated/i);assert.match(s,/Blocker.*Too noisy.*Repeated/);assert.equal(before,f.snapshot());
});
test('shared dates separate progress from causes',()=>{
 const f=reports();f.private(ask);assert.match(f.private(overlap),/12-05 • Blocker \+ Interruption.*\nProgress.*12-05.*\n.*causes are unknown/);
});
test('specific date gives source correction options',()=>{
 const f=reports();f.private(ask);assert.match(f.private('What happened on 2026-12-05?'),/review blockers.*\n.*7 min lost.*correct interruption.*2026-12-05/);
});
test('linked journal date identifies exact unlink preview',()=>{
 const f=accepted();f.private(ask);assert.match(f.private('what happened on 2026-12-01'),/preview unlink mistake \d/);
});
test('temporary exclusion removes timing and recurrence, restore returns both',()=>{
 const f=reports();f.private(ask);assert.doesNotMatch(f.private('leave 2026-12-05 out'),/7 min|Blocker.*Repeated/);
 assert.match(f.private(overlap),/No shared/);assert.match(f.private('put 2026-12-05 back'),/7 min/);
});
test('interruption-only day is inspectable and excludable',()=>{
 const f=reports();f.private(ask);assert.match(f.private('what happened on 2026-12-06'),/progress unknown.*\n.*3 min/);
 assert.doesNotMatch(f.private('leave 2026-12-06 out'),/3 min/);
});
test('paused sources drop out separately',()=>{
 const f=reports();f.private('pause interruption learning'+scope);assert.doesNotMatch(f.private(ask),/min lost|7 min/);
 f.modify('disable blocker reflections');assert.doesNotMatch(f.private(ask),/Too noisy/);
});
test('no links or reports means unknown, even with journal history',()=>{
 const f=goals();assert.match(f.private(ask),/0 distinct.*\n.*Blocker, Mistake, Interruption/);assert.doesNotMatch(f.private(action),/Rushing/i);
});
test('review can pivot to a different goal without carrying patterns',()=>{
 const f=reports();f.private(ask);assert.match(f.private(other),/Write ideas.*\n0 distinct/);assert.match(f.private(back),/Too noisy/);
});
test('latest matching blocker can suggest its saved recovery',()=>{
 const f=blocked();f.private(named);f.private('what keeps derailing it?');assert.match(f.private(action),/Go upstairs.*\nOptional only/);
});
test('after three earlier interruption dates use median ignoring excluded dates',()=>{
 const f=reports();f.delay(7,90);f.at(8);f.private(ask);assert.match(f.private(action),/holding 7 min/);
 f.private('leave 2026-12-06 out');assert.match(f.private(action),/Need three earlier/);
});
test('different reasons on same step stay separate',()=>{
 const f=steps();f.modify('enable blocker reflections');f.block(4);f.block(5,'Late');const s=f.private(ask);
 assert.match(s,/Late.*Single/);assert.match(s,/Too noisy.*Single/);assert.doesNotMatch(s,/Blocker.*Repeated/);
});
test('today correction is discoverable and reflected on fresh review',()=>{
 const f=blocked();f.private(ask);assert.match(f.private('what happened on 2026-12-05'),/correct blocker/);
 f.modify('correct blocker','Late');assert.match(f.private(ask),/Late.*Single/);
});
test('pending interruption never enters the date index',()=>{
 const f=reports();assert.match(f.private('correct interruption'+scope+' on 2026-12-06 to 88 minutes'),/Private preview/);assert.doesNotMatch(f.private(ask),/88 min/);
 assert.match(f.private('show setback dates'),/12-06, 2026-12-05, 2026-12-04, 2026-12-02, 2026-12-01/);
});
test('hidden profile suppresses all evidence',()=>{
 const f=reports();f.ask('hide personal greeting');assert.doesNotMatch(f.private(ask),/Review notes|Too noisy|7 min|Rushing/i);
});
test('expired context requires a fresh named request',()=>{
 const f=blocked();f.private(ask);f.time+=120000;assert.match(f.private(action),/fresh review/);
});
test('an active matching prevention plan is available as a voluntary next action',()=>{
 const f=accepted();f.private(ask);assert.match(f.private(action),/Try your plan.*\nOptional only/);
});
test('unreported dates never become missed tasks',()=>{
 const f=blocked();f.private(ask);assert.match(f.private('what happened on 2026-12-03'),/No visible evidence/);
});
