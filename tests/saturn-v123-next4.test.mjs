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
const pair='compare recovery trials on 2026-12-05 and 2026-12-06',direct=pair+' for Review notes',first='try the first trial again',second='try the second trial again',list='show recovery trial dates';
function both(left='helped',right='did not help'){
 const f=readyTrials();f.try(5,left);f.open(6);assert.match(f.private('set recovery to 2 minutes'),/→ 2 min/);f.private(save);
 if(right){f.private(report+right);f.private(yes)}
 f.at(7);return f;
}
function shared(){
 const f=readyTrials(),target=' for step 2 of goal 1';
 const change=(op,s='')=>{assert.match(f.private(op+target+s),/confirm blocker change/);f.private('confirm blocker change'+target)};
 change('enable blocker reflections');change('log blocker',' Late');change('save recovery',' Check clock');f.at(6);change('log blocker',' Late');
 f.private('enable recovery trials'+target);
 for(const i of [1,2]){f.private(ask);f.private(preview+' '+i);assert.match(f.private(save),/Added one task/)}
 f.at(7);f.private(ask);return f;
}
const same='compare recovery trials on 2026-12-06 step 2 and 2026-12-06 step 1';
test('direct named comparison is read only with two explicit records',()=>{
 const f=both(),before=f.snapshot(),s=f.private(direct);assert.match(s,/First • 2026-12-05 step 1.*5 min.*helped/);
 assert.match(s,/Second • 2026-12-06 step 1.*2 min.*did not help/);assert.equal(before,f.snapshot());
});
test('date index lists only opted-in trial dates newest first',()=>{
 const f=both();assert.match(f.private(ask),/show recovery trial dates/);assert.match(f.private(list),/12-06 step 1 • 2026-12-05 step 1/);
});
test('plan difference is directional and independent of outcome',()=>{
 const f=both();assert.match(f.private(direct),/3 min less.*\n.*\nReports differ.*\n.*cannot establish cause/);
 assert.match(f.private('compare recovery trials 2026-12-06 vs 2026-12-05'),/3 min more/);
});
test('same source is not two blocker incidents',()=>{
 const f=both('helped','helped');assert.match(f.private(direct),/Too noisy on 2026-12-05.*Go upstairs[\s\S]*Same blocker report.*\nBoth reports agree/);
});
test('unreported is unknown use, not tried is unknown effect',()=>{
 const f=both('not tried',null);assert.match(f.private(direct),/not tried, effect unknown[\s\S]*unreported, use unknown[\s\S]*0 of 2 clear/);
});
test('uncertainty distinguishes reported use from a clear rating',()=>{
 const f=both('unsure');assert.match(f.private(direct),/tried, effect uncertain[\s\S]*1 of 2 clear/);
});
test('same trial cannot be compared to itself',()=>{
 const f=both();f.private(ask);assert.match(f.private(pair.replace('12-06','12-05')),/distinct trials/);
});
test('missing trial never discloses the other half',()=>{
 const f=both();assert.doesNotMatch(f.private(direct.replace('12-06','02-31')),/Go upstairs|Read notes|helped/);
});
test('omitting a source removes dependent trials from the index',()=>{
 const f=both();f.private(ask);f.private('leave 2026-12-05 out');assert.match(f.private(list),/none/);assert.doesNotMatch(f.private(pair),/Go upstairs/);
});
test('ambiguous day asks for exact step before showing private reactions',()=>{
 const f=shared(),s=f.private(pair.replace('12-05','12-06'));assert.match(s,/Which trial.*step 1.*step 2/);assert.doesNotMatch(s,/Check clock|Go upstairs/);
});
test('distinct steps on a shared day require ordinal choice',()=>{
 const f=shared();assert.match(f.private(same),/Check clock[\s\S]*Go upstairs[\s\S]*Different checklist steps/);
 assert.match(f.private('try the earlier trial again'),/Same date/);assert.match(f.private(first),/Read summary/);
});
test('explicit choice previews without writing and can switch sides',()=>{
 const f=both();f.private(direct);const before=f.snapshot();assert.match(f.private(first),/→ 5 min/);assert.match(f.private(second),/→ 2 min/);assert.equal(f.snapshot(),before);
});
test('choose by chronology even in reversed comparison',()=>{
 const f=both();f.private(ask);f.private('compare recovery trials 2026-12-06 with 2026-12-05');assert.match(f.private('preview earlier trial'),/12-05 step 1.*\n[\s\S]*→ 5 min/);
});
test('revised preview commits new unrated plan only',()=>{
 const f=both();f.private(direct);f.private(second);f.private('set recovery to 4 minutes');assert.match(f.private(save),/4 min.*No completion/);
 assert.match(f.private(view),/12-07 • planned 4 min.*unreported/);
});
test('closing a comparison invalidates its choice and draft',()=>{
 const f=both();f.private(direct);f.private(first);f.private('close trial comparison');assert.match(f.private(save),/No matching/);assert.match(f.private(second),/Compare two/);
});
test('same day retry cannot duplicate a tracked trial',()=>{
 const f=both();f.at(6);f.private(direct);assert.match(f.private(second),/already tracked today/);
});
test('another tab pausing tracking invalidates selection',()=>{
 const f=both();f.private(direct);f.tab().respond(pause);assert.match(f.private(second),/fresh/);assert.doesNotMatch(f.private(direct),/Go upstairs/);
});
test('changing goal clears trial references',()=>{
 const f=both();f.private(direct);f.private(other);assert.match(f.private(first),/Compare two/);
});
test('confirmation of chosen trial supports immediate undo',()=>{
 const f=both();f.private(direct);f.private(second);f.private(save);assert.match(f.private(undo),/undone/);assert.doesNotMatch(f.private(view),/12-07 • planned/);
});
test('clarification keeps explicit dates but never assumes a goal',()=>{
 const f=both();f.ask('my goal is Review agenda');assert.match(f.private(pair+' for Review'),/Which goal/);
 assert.match(f.private('I meant Review notes'),/Trial comparison.*Review notes/);
});
test('selecting earlier trial cannot bypass same-step daily limit',()=>{
 const f=both();f.at(6);f.private(direct);assert.match(f.private(first),/already tracked today/);
});
test('a later corrected result replaces the comparison, never creates a third trial',()=>{
 const f=both();f.private(view);f.private(edit+'not tried');f.private(yes);
 assert.match(f.private(direct),/not tried, effect unknown/);assert.equal((f.private(list).match(/2026-12-05/g)||[]).length,1);
});
