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
const preview='preview recovery step',save='confirm recovery step',undo='undo recovery step';
const opt='enable recovery trials'+scope,view='review recovery trials'+scope,pause='pause recovery trials'+scope,erase='forget recovery trials'+scope;
const yes='confirm recovery feedback',no='cancel recovery feedback',report='report recovery trial ',edit='correct recovery trial on 2026-12-05 ';
function readyTrials(){
 const f=blocked();assert.match(f.private(opt),/Tracking future/);
 f.open=n=>{f.at(n);f.private(ask);return f.private(preview)};
 f.try=(n,result)=>{
   assert.match(f.open(n),/unrated recovery trial/);assert.match(f.private(save),/Added one task/);
   if(result){assert.match(f.private(report+result),/Preview/);assert.match(f.private(yes),/updated/)}
 };
 return f;
}
test('consent never backfills earlier plans',()=>{
 const f=blocked();f.private(ask);assert.match(f.private(preview),/enable recovery trials/);f.private(save);f.private(opt);
 assert.doesNotMatch(f.private(view),/planned/);
});
test('confirmed plan is unrated after reload and has dated blocker',()=>{
 const f=readyTrials();f.try(6);f.reload();assert.match(f.private(view),/12-06 • planned 5 min • blocker on 2026-12-05 • unreported.*\nReported use on 0/);
});
test('immediate report is cancellable without an outcome',()=>{
 const f=readyTrials();f.try(5);const before=f.snapshot();assert.match(f.private(report+'helped'),/unreported → helped/);f.private(no);assert.equal(before,f.snapshot());
});
test('late report attaches only to a real tracked trial',()=>{
 const f=readyTrials();f.try(5);f.at(7);f.private(view);assert.match(f.private(report+'on 2026-12-05 helped'),/Preview/);f.private(yes);
 f.private(view);assert.match(f.private(report+'on 2026-12-06 helped'),/No tracked/);
});
test('one result per date requires explicit correction',()=>{
 const f=readyTrials();f.try(5,'helped');f.private(view);assert.match(f.private(report+'unsure'),/Already rated/);
 f.private(view);assert.match(f.private(edit+'unsure'),/helped → unsure/);f.private(yes);assert.match(f.private(view),/12-05 • unsure/);
});
test('not tried and unsure remain separate from missing and clear outcomes',()=>{
 const f=readyTrials();f.try(5,'not tried');f.try(6,'unsure');f.try(7);const s=f.private(view);
 assert.match(s,/unreported.*\n.*unsure.*\n.*not tried.*\nReported use on 1.*\nNeed two/);
});
test('two prior helpful uses support reuse, not a duration claim',()=>{
 const f=readyTrials();f.try(5,'helped');f.try(6,'helped');assert.match(f.private(view),/Need two/);
 const before=f.snapshot();assert.match(f.open(7),/12-06 helped, 2026-12-05 helped.*reusing.*ideal duration/);assert.equal(f.snapshot(),before);
});
test('two negative dates invite replacing the method',()=>{
 const f=readyTrials();f.try(5,'did not help');f.try(6,'did not help');assert.match(f.open(7),/Consider replacing/);
});
test('correcting a result recalculates mixed evidence',()=>{
 const f=readyTrials();f.try(5,'helped');f.try(6,'helped');f.private(view);f.private(edit+'did not help');f.private(yes);
 assert.match(f.open(7),/Mixed reports/);
});
test('remove only one report without deleting trial',()=>{
 const f=readyTrials();f.try(5,'helped');f.try(6,'helped');f.private(view);f.private(edit+'remove');f.private(yes);f.at(7);
 assert.match(f.private(view),/12-06 .*helped.*\n.*12-05 .*unreported.*\nReported use on 1.*\nNeed two/);
});
test('pause stops learning and collection, resuming retains earlier dates',()=>{
 const f=readyTrials();f.try(5,'helped');f.private(pause);assert.doesNotMatch(f.open(6),/unrated recovery|enable recovery trials/);f.private(save);
 f.private(opt);const s=f.private(view);assert.match(s,/12-05 .*helped/);assert.doesNotMatch(s,/12-06/);
});
test('erasure requires fresh consent and keeps task and saved recovery',()=>{
 const f=readyTrials();f.try(5,'helped');f.private(erase);f.private(no);assert.match(f.private(view),/12-05 .*helped/);
 f.private(erase);assert.match(f.private(yes),/erased/);assert.match(f.private(view),/off/);assert.match(f.open(5),/Already on/);assert.match(f.open(6),/Go upstairs/);
});
test('undo removes unrated tracking',()=>{
 const f=readyTrials();f.try(5);assert.match(f.private(undo),/undone/);assert.doesNotMatch(f.private(view),/planned/);
});
test('switching saved response drops old ratings and consent',()=>{
 const f=readyTrials();f.try(5,'helped');f.modify('save recovery','Wear headphones');assert.match(f.private(view),/off/);f.private(opt);assert.doesNotMatch(f.private(view),/12-05/);
});
test('changed settings in another tab invalidate pending report',()=>{
 const f=readyTrials();f.try(5);f.private(report+'helped');f.tab().respond(pause);assert.match(f.private(yes),/Review recovery trials/);
});
test('question cannot commit feedback and hidden profile cannot expose it',()=>{
 const f=readyTrials();f.try(5);f.private(report+'helped');assert.match(f.private(yes+'?'),/Nothing saved/);f.ask('hide personal greeting');assert.doesNotMatch(f.private(view),/Go upstairs|Read notes/);
});
test('general coaching uses earlier trial evidence and accepts a trial-only date exclusion',()=>{
 const f=readyTrials();f.try(6,'did not help');f.try(7,'did not help');f.at(8);f.private(ask);
 assert.match(f.private(action),/Consider replacing/);f.private('leave 2026-12-06 out');
 assert.match(f.private(action),/Need two earlier/);assert.doesNotMatch(f.private(preview),/Consider replacing/);
});
test('correcting the source blocker removes dependent reports',()=>{
 const f=readyTrials();f.try(5,'helped');f.modify('correct blocker','Late');assert.doesNotMatch(f.private(view),/planned 5 min/);
});
test('expired source prevents reuse even when trial was more recent',()=>{
 const f=readyTrials();f.try(8,'helped');f.at(35);assert.doesNotMatch(f.private(view),/planned 5 min/);
});
test('confirmed feedback changes neither progress nor task duration',()=>{
 const f=readyTrials();f.try(5,'helped');assert.doesNotMatch(f.private(named),/Progress • 2026/);assert.match(f.snapshot(),/Read notes.{0,60}minutes.{0,6}5/);
});
