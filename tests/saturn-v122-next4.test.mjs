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
const compare='compare blockers with interruptions',omit='leave 2026-12-05 and 2026-12-06 out',reset='restore setback dates';
const preview='preview recovery step',save='confirm recovery step',undo='undo recovery step',cancel='cancel recovery step';
function review(f=reports()){f.private(ask);return f;}
function draft(){const f=review(blocked());assert.match(f.private(preview),/Recovery trial/);return f;}
test('chosen pair distinguishes dates unique to either side and shared dates',()=>{
 const f=review(),before=f.snapshot(),s=f.private(compare);
 assert.match(s,/Blocker.*12-04\nInterruption.*12-06\nBoth reported • 2026-12-05/);assert.equal(before,f.snapshot());
});
test('switch explanations without linking new evidence',()=>{
 const f=review();f.private(compare);const s=f.private('compare mistakes vs interruptions');
 assert.match(s,/Mistake.*12-02, 2026-12-01/);assert.match(s,/Both reported • none visible/);assert.doesNotMatch(s,/Too noisy/);
});
test('progress is distinguished on and outside selected reports',()=>{
 const f=reports();f.at(7);f.ask('worked on goal 1');const s=review(f).private(compare);
 assert.match(s,/Progress with either report • 2026-12-05\nProgress without either report • 2026-12-07/);
});
test('two exclusions update active comparison and can be restored together',()=>{
 const f=review();f.private(compare);const s=f.private(omit);
 assert.match(s,/Blocker • 1 reported date.*single date.*\nInterruption • 0 reported dates • unknown/);
 assert.doesNotMatch(s,/12-05|12-06/);assert.match(f.private(reset),/Both reported • 2026-12-05/);
});
test('invalid pair of dates never partly excludes an event',()=>{
 const f=review();assert.match(f.private('leave 2026-12-05 and 2026-02-31 out'),/No exclusions changed/);assert.match(f.private(compare),/12-05/);
});
test('same source requests clarification',()=>assert.match(review().private('compare mistakes and mistakes'),/different sources/));
test('single exclusion preserves selected pair and blocks recovery',()=>{
 const f=review(blocked());f.private('compare mistakes and blockers');assert.match(f.private('leave 2026-12-04 out'),/Mistake.*\nBlocker.*single/);
 assert.match(f.private(preview),/Need two/);
});
test('recovery preview shows evidence, private response and estimate without writing',()=>{
 const f=review(blocked()),before=f.snapshot(),s=f.private(preview);
 assert.match(s,/12-04.*12-05/);assert.match(s,/Go upstairs/);assert.match(s,/5 min/);assert.match(s,/confirm recovery step/);assert.equal(before,f.snapshot());
});
test('revised trial confirmation writes only open task and time, no new progress',()=>{
 const f=draft();assert.match(f.private('set recovery to 2 minutes'),/→ 2 min/);
 assert.match(f.private(save),/Read notes • 2 min.*No completion.*undo recovery step/);
 assert.match(f.snapshot(),/Read notes.{0,60}minutes.{0,6}2/);assert.doesNotMatch(f.private(named),/Progress • 2026/);
});
test('undo restores the earlier plan and permits a fresh preview',()=>{
 const f=draft();f.private(save);assert.match(f.private(undo),/undone/);assert.match(review(f).private(preview),/Recovery trial/);
});
test('cancellation invalidates approval',()=>{
 const f=draft(),before=f.snapshot();assert.match(f.private(cancel),/discarded/);assert.match(f.private(save),/No matching/);assert.equal(f.snapshot(),before);
});
test('existing plan is never silently shortened',()=>{
 const f=blocked();f.ask('plan today Read notes');f.ask('estimate task 1 at 20 minutes');review(f);const before=f.snapshot();
 assert.match(f.private(preview),/Already on/);assert.equal(f.snapshot(),before);
});
test('evidence review after preview invalidates old confirmation',()=>{
 const f=draft();f.private(compare);assert.match(f.private(save),/No matching/);
});
test('ambiguous and unsupported step selection does not default to another step',()=>{
 const f=review(blocked());assert.match(f.private(preview+' 2'),/Choose a supported step • 1 Read notes/);assert.match(f.private(preview+' 1'),/Recovery trial/);
});
test('repeated negative feedback prevents a recovery proposal',()=>{
 const f=steps();f.modify('enable blocker reflections');f.block(4);f.modify('save recovery','Go upstairs');f.modify('rate recovery','did not help');f.block(5);f.modify('rate recovery','did not help');
 assert.match(review(f).private(preview),/negative ratings/);
});
test('fresh confirmation required after timeout or hidden profile',()=>{
 const f=draft();f.time+=120000;assert.match(f.private(save),/fresh/);
 const g=draft();g.tab().respond('hide personal greeting');assert.doesNotMatch(g.private(save),/Read notes|Go upstairs|Added/);
});
test('question cannot confirm and approval cannot replay',()=>{
 const f=draft();assert.match(f.private(save+'?'),/clear statement/);assert.match(f.private(save),/No matching/);
});
test('a pair excluding blockers cannot silently plan from blockers',()=>{
 const f=review(blocked());f.private('compare mistakes with interruptions');
 assert.match(f.private(preview),/include blockers first/);f.private('show setbacks');assert.match(f.private(preview),/Recovery trial/);
});
test('two eligible steps require the original checklist number',()=>{
 const f=blocked(),target=' for step 2 of goal 1';
 const change=(op,s='')=>{assert.match(f.private(op+target+s),/confirm blocker change/);f.private('confirm blocker change'+target)};
 change('enable blocker reflections');change('log blocker',' Late');change('save recovery',' Check clock');f.at(6);change('log blocker',' Late');
 assert.match(review(f).private(preview),/1 Read notes.*2 Read summary/);
 const s=f.private(preview+' 2');assert.match(s,/Check clock/);assert.doesNotMatch(s,/Go upstairs/);
});
