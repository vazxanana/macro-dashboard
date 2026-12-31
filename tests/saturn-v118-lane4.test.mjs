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
test('opted-in repeat offers one private shortening hint with dates and recovery',()=>{
 const f=blocked();f.start();assert.match(f.private(pick),/12-04, 2026-12-05[\s\S]*Go upstairs[\s\S]*make that step smaller/);
 assert.doesNotMatch(f.private(block),/make that step smaller/);
});
test('one matching date after omission cannot drive a repeat suggestion',()=>{
 const f=blocked();f.start();f.private('leave 2026-12-04 out');assert.doesNotMatch(f.private(pick),/make that step smaller/);assert.match(f.private(short),/two visible dates/);
});
test('reflection opt-out and skipped days protect reasons and prevent trial',()=>{
 for(const quiet of [false,true]){const f=steps();f.block(4);f.block(5);
 if(quiet){f.modify('enable blocker reflections');f.private('enable step reminders for goal 1');f.private('skip step reminders for goal 1 today');}
 f.start();f.private(pick);assert.doesNotMatch(f.private(short),/noisy|12-04|confirm short/);}
});
test('new timebox is a preview, with no writes on cancellation',()=>{
 const f=trial(),before=f.snapshot();assert.match(f.private(short),/add one task.*no estimate → 5 min/);f.private('cancel short attempt');f.private(approve);assert.equal(f.snapshot(),before);
});
test('existing odd estimate is halved with explanation',()=>{
 const f=trial(9);assert.match(f.private(short),/9 min → 4 min • 5 min less/);assert.match(f.private('Why that length?'),/half the estimate rounded down/);
});
test('long estimate is capped at five minutes and can be revised',()=>{
 const f=trial(40);assert.match(f.private(short),/40 min → 5 min/);assert.match(f.private('I only have 2 minutes'),/40 min → 2 min.*\n.*\nUsing your requested/);
 assert.match(f.private(approve),/Updated one existing/);assert.match(f.ask(total),/^2 estimated/);assert.match(f.ask('daily progress'),/0 of 1/);
});
test('invalid budgets cannot increase estimates or reuse old approval',()=>{
 for(const n of [0,8,9,31]){const f=trial(8),before=f.snapshot();f.private(short);assert.match(f.private('make it '+n+' minutes'),/Choose a preview/);f.private(approve);assert.equal(f.snapshot(),before);}
});
test('one-minute task cannot be shortened',()=>{
 const f=trial(1);assert.match(f.private(short),/one-minute minimum/);
});
test('adding a timebox never claims progress, completion or prevention use',()=>{
 const f=trial();f.private(short);assert.match(f.private(approve),/Added one task/);f.reload();assert.match(f.ask(total),/^5 estimated/);
 assert.match(f.ask('progress for goal 1'),/No days logged/);assert.match(f.private(feedback),/0 of 0/);assert.match(f.start(),/Step 1 • Read notes • already/);
});
test('undo removes only newly added attempt',()=>{
 const f=trial();f.private(short);f.private(approve);assert.match(f.private(undo),/restored/);assert.match(f.ask('daily progress'),/0 of 0/);
});
test('undo restores prior estimate including unestimated state',()=>{
 for(const n of [0,13]){const f=trial(n);f.private(short);f.private(approve);assert.match(f.private(undo),/restored/);assert.match(f.ask(total),n?/^13 estimated/:/without estimates — 1/);}
});
test('completed match is never recreated',()=>{
 const f=blocked();f.ask('plan today Read notes');f.ask('finish task 1');f.start();f.private(pick);assert.match(f.private(short),/already complete/);assert.match(f.ask('daily progress'),/1 of 1/);
});
test('proposed total distinguishes pending estimates and missing estimates',()=>{
 const f=blocked();f.ask('plan today Other');f.ask('estimate task 1 at 7 minutes');f.ask('plan today Unestimated');f.start();f.private(pick);assert.match(f.private(short),/12 min after this change • 1 other/);
});
test('full day allows shrinking an existing task but refuses new tasks',()=>{
 for(const old of [true,false]){const f=blocked();for(let i=0;i<10;i++)f.ask('plan today '+(!i&&old?'Read notes':'Other '+i));f.start();f.private(pick);assert.match(f.private(short),old?/update today/:/list is full/);}
});
test('ambiguous step or changed goal requires fresh selection',()=>{
 const f=blocked();f.start();f.private('preview step read');assert.match(f.private(short),/Select a step/);
 f.private(pick);f.private(short);f.private(other);assert.doesNotMatch(f.private(approve),/Added one task/);
});
test('normal checklist consent never authorizes a shortened attempt',()=>{
 const f=trial(),before=f.snapshot();f.private(short);f.private(add);assert.equal(f.snapshot(),before);
});
test('stale, tentative and concurrent approvals cannot write',()=>{
 for(const fn of [f=>f.time+=120000,f=>f.tab().respond('plan today Another task'),f=>f.private(approve+'?')]){
 const f=trial();f.private(short);fn(f);const before=f.snapshot();f.private(approve);assert.equal(f.snapshot(),before);}
});
test('storage rejection does not report success or leave a pending approval',()=>{
 const f=trial();f.private(short);f.fail=true;assert.match(f.private(approve),/Could not save/);f.fail=false;f.private(approve);assert.match(f.ask('daily progress'),/0 of 0/);
});
test('undo after a concurrent estimate edit cannot replace newer work',()=>{
 const f=trial(15);f.private(short);f.private(approve);f.tab().respond('estimate task 1 at 11 minutes');
 assert.match(f.private(undo),/fresh review/);assert.match(f.ask(total),/^11 estimated/);
});
