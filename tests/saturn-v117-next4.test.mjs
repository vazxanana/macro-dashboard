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
test('open checklist preserves source numbers and excludes completed rows',()=>{
 const f=steps();f.edit('mark step 1 for goal 1 done');const msg=f.start();assert.doesNotMatch(msg,/Step 1 •/);assert.match(msg,/Step 2 • Read summary.*\nFirst open.*2 in/);
});
test('already planned step is flagged and skipped as default',()=>{
 const f=steps();f.ask('plan today Read notes');assert.match(f.start(),/Read notes • already.*\n.*\nFirst open.*2 in/);assert.match(f.private(block),/step 2/);
});
test('ambiguous word requests clarification without authorizing an addition',()=>{
 const f=steps();f.start();assert.match(f.private('preview step read'),/Which open step/);assert.match(f.private(add),/Preview one/);
 assert.match(f.private('preview step read notes'),/Preview • add only “Read notes”/);
});
test('identifies repeated dated blockers and matching saved recovery in the plan context',()=>{
 const f=blocked();f.start();const before=f.snapshot(),msg=f.private(block);assert.match(msg,/Too noisy.*12-04, 2026-12-05.*Repeated/);
 assert.match(msg,/Go upstairs.*\nOptional goal precaution.*Pause and read.*No link/);assert.equal(f.snapshot(),before);
});
test('latest changed obstacle never borrows the old recovery',()=>{
 const f=blocked();f.block(6,'Missing book');f.start();const msg=f.private(pick);assert.match(msg,/Missing book.*One report/);assert.doesNotMatch(msg,/Go upstairs/);
});
test('unsuccessful recovery is flagged instead of proposed again',()=>{
 const f=steps();f.modify('enable blocker reflections');f.block(4);f.modify('save recovery','Go upstairs');f.modify('rate recovery','did not help');f.block(5);f.modify('rate recovery','did not help');
 f.start();const msg=f.private(block);assert.match(msg,/two rated attempts did not help/);assert.doesNotMatch(msg,/Go upstairs/);
});
test('private omissions also filter dates supported only by blockers',()=>{
 const f=blocked();f.start();f.private('leave 2026-12-05 out');const msg=f.private(block);assert.match(msg,/12-04.*One report/);assert.doesNotMatch(msg,/12-05/);
});
test('reflection consent and quiet days protect blocker details',()=>{
 const f=steps();f.block(4);f.start();assert.doesNotMatch(f.private(block),/Too noisy/);
 const g=blocked();g.private('enable step reminders for goal 1');g.private('skip step reminders for goal 1 today');g.start();assert.doesNotMatch(g.private(block),/Too noisy|Go upstairs/);
});
test('expired plan is not suggested',()=>{
 const f=blocked();f.at(10);f.start();assert.doesNotMatch(f.private(block),/Pause and read/);
});
test('asking to add creates a cancellable preview only',()=>{
 const f=blocked();f.start();const before=f.snapshot();assert.match(f.private('add that step to my plan'),/Preview • add only/);f.private(stop);f.private(add);assert.equal(f.snapshot(),before);
});
test('approval adds only one task, preserving progress and checklist state',()=>{
 const f=steps();f.start();f.private(pick);assert.match(f.private(add),/Added “Read notes”/);f.reload();
 assert.match(f.start(),/Step 1 • Read notes • already/);assert.match(f.private(pick),/Already on/);assert.match(f.private(add),/Preview one/);
 assert.match(f.ask('progress for goal 1'),/No days logged/);assert.match(f.private(feedback),/0 of 0/);
});
test('selecting a different step replaces the draft',()=>{
 const f=steps();f.start();f.private(pick);f.private('preview step 2');assert.match(f.private(add),/Added “Read summary”/);
});
test('switching named goals keeps the checklist topic but cannot transfer approval',()=>{
 const f=steps();f.addStep('Write paragraph',2);f.start();f.private(pick);const msg=f.private(other);assert.match(msg,/Write paragraph/);assert.doesNotMatch(msg,/Read summary/);assert.match(f.private(add),/Preview one/);
});
test('an empty checklist cannot invent a task',()=>{
 const f=steps();f.start();assert.match(f.private(other),/No visible open/);
});
test('after another tab, timeout or tentative confirmation no stale approval works',()=>{
 for(const fn of [f=>f.time+=120000,f=>f.tab().respond('plan today Fresh task'),f=>f.tab().respond('pause coaching for goal 1'),f=>f.private(add+'?')]){
 const f=steps();f.start();f.private(pick);fn(f);const before=f.snapshot();f.private(add);assert.equal(f.snapshot(),before);}
});
test('list capacity prevents overbooking',()=>{
 const f=steps();for(let i=0;i<10;i++)f.ask('plan today Task '+i);f.start();assert.match(f.private(pick),/list is full/);assert.match(f.private(add),/Preview one/);
});
test('failed writes preserve evidence and consume approval',()=>{
 const f=steps();f.start();f.private(pick);const before=f.snapshot();f.fail=true;assert.match(f.private(add),/Could not save/);f.fail=false;f.private(add);assert.equal(f.snapshot(),before);
});
