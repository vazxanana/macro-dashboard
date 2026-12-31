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
const choose='choose trigger response Read my checklist',approve='confirm trigger rehearsal',attempt='try trigger response',reveal='reveal trigger response',review='review trigger rehearsals';
function practice(){
 const f=setup();
 f.view();assert.match(f.private(choose),/Read my checklist/);assert.match(f.private(approve),/saved/);
 f.try=()=>{f.view();return f.private(attempt)};
 f.reports=()=>{f.view();return f.private(review)};
 f.rate=state=>{f.try();assert.match(f.private('report trigger rehearsal '+state),/Journal evidence stays separate/);assert.match(f.private(approve),/saved/)};
 return f;
}
const on='enable situation check-ins',now='situation now: I am tired',why='why this check-in',show='show my rehearsed response',status='show situation check-ins';
const invited=/Want a private/,silent=/^No incident/,closed=/No current/;
function live(){
 const f=practice();f.rate('hard');assert.match(f.private(on),/check-ins on/);return f;
}
const later='save check-in for later',ok='confirm check-in change',cancel='cancel check-in change',read='review saved check-in',list='list saved check-ins';
const use='report check-in used helped keep',revise='revise check-in response to Pause first';
function saved(){
 const f=live();f.private(now);assert.match(f.private(later),/until 2027-01-01/);assert.match(f.private(ok),/saved for/);return f;
}
function logged(q=use){
 const f=saved();f.at(4);f.private(read);assert.match(f.private(q),/No plan edit/);assert.match(f.private(ok),/Self-report saved/);return f;
}
const compare='compare check-in responses for mistake 1',details='show response evidence 1',alt='preview short alternative 1',go='try short alternative';
function add(f,day,result,s='I am tired'){
 f.at(day);assert.match(f.private('situation now: '+s),invited);f.private(later);assert.match(f.private(ok),/saved for/);
 if(result){f.private(read);f.private('report check-in '+result);assert.match(f.private(ok),/Self-report saved/);}
}
function two(label='Rushing'){
 const f=logged();add(f,4,'used helped keep');
 f.report(5,'I am late',label);f.report(6,'I am late',label);const view='review trigger for mistake 3';
 f.private(view);f.private('choose trigger response Check the time');f.private(approve);f.private(view);f.private(attempt);
 f.private('report trigger rehearsal easy');f.private(approve);
 add(f,7,'used worse change','I am late');add(f,8,'used worse change','I am late');return f;
}
const question="What mistakes do I make when I'm tired?",plan='What was my plan?',help='Did that help?',cause='Why do I keep rushing?';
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
function history(){
 const f=accepted();
 f.private('prevention goal 1 missed');f.private('set setback reason for goal 1 on 2026-12-03 to no time');f.ask('worked on goal 1');
 f.at(4);f.private('prevention goal 1 not needed');
 f.at(5);f.private('prevention goal 1 applied');
 f.ask('log mistake Rushing');f.private('preview link mistake 3 to goal 1');f.private('apply mistake link');
 f.at(7);return f;
}
function reminders(){
 const f=history();f.ask('enable learning reminders');f.private('enable mistake reminders for goal 1');return f;
}
const named='How am I doing with Review notes?',other='What about Write ideas?',back='Go back to the previous goal',whyPlan='Did that help?',hide='Leave 2026-12-03 out',restore='Put 2026-12-03 back';
test('named goal ties dated progress, linked situations and plan reports together without writes',()=>{
 const f=history(),before=f.snapshot(),msg=f.private(named);
 assert.match(msg,/Goal 1 • Review notes.*\nProgress • 2026-12-03/);assert.match(msg,/tired.*12-02, 2026-12-01/i);assert.match(msg,/Pause and read.*\nApplied • 2026-12-05 • missed • 2026-12-03/);assert.equal(f.snapshot(),before);
});
test('goal shift preserves topic, no previous plan leakage',()=>{
 const f=history();f.private(named);f.private('What was my plan?');const msg=f.private(other);
 assert.match(msg,/Goal 2 • Write ideas.*\nNo visible prevention plan/);assert.doesNotMatch(msg,/check|tired|Progress •/i);
 assert.match(f.private(back),/Pause and read/);
});
test('natural correction changes only the referent and regular this-goal follow-up uses it',()=>{
 const f=history();f.private('How am I doing on Write ideas?');const before=f.snapshot();assert.match(f.private('Actually, I meant Review notes'),/Goal 1/);
 assert.match(f.private('What is my prevention plan for this goal?'),/Review notes/);assert.equal(f.snapshot(),before);
});
test('ambiguous word requires a choice and accepts an ordinal',()=>{
 const f=history();f.ask('my goal is Review charts');assert.match(f.private('How am I doing with Review?'),/Which goal.*Review notes.*Review charts/);
 assert.match(f.private('What was my plan?'),/Choose one/);assert.match(f.private('the second one'),/Goal 3 • Review charts/);
});
test('exact name wins over a longer name and an unknown correction cannot reuse old evidence',()=>{
 const f=history();f.ask('my goal is Review notes daily');assert.match(f.private(named),/Goal 1/);
 assert.match(f.private('What about No such goal?'),/No visible match/);assert.doesNotMatch(f.private(whyPlan),/12-03|tired/);assert.match(f.private('I meant Write ideas'),/Write ideas/);
});
test('recurrence requires two dates linked to the same goal',()=>{
 const f=history();f.report(8,'I am late');f.report(9,'I am late');
 const msg=f.private('What situations recur for Review notes?');assert.match(msg,/tired/i);assert.doesNotMatch(msg,/late|Pause and read/);
});
test('causal question cites counterevidence and limits inference',()=>{
 const f=history();f.private(named);const msg=f.private(whyPlan);
 assert.match(msg,/alongside the linked mistake • 2026-12-05.*without a visible use report • 2026-12-03/);assert.match(msg,/cannot establish cause/);
});
test('drilldown distinguishes missed use with progress and unknown dates',()=>{
 const f=history();f.private(named);assert.match(f.private('What happened on 2026-12-03?'),/progress logged.*prevention • missed/);
 assert.match(f.private('What happened on 2026-12-06?'),/No visible evidence/);
});
test('temporary exclusion redacts progress, outcome and drilldown without persistence',()=>{
 const f=history(),before=f.snapshot();f.private(named);assert.doesNotMatch(f.private(hide),/12-03/);assert.doesNotMatch(f.private(whyPlan),/12-03/);assert.match(f.private('What happened on 2026-12-03?'),/No visible/);
 assert.match(f.private(restore),/12-03/);assert.equal(f.snapshot(),before);
});
test('omitting a source removes a repeat and closing resets temporary exclusions',()=>{
 const f=history();f.private(named);assert.doesNotMatch(f.private('Leave 2026-12-01 out'),/tired/i);f.private('close goal review');assert.match(f.private(named),/tired/i);
});
test('same date remains visible for a different goal and stays excluded on return',()=>{
 const f=goals();f.ask('worked on goal 1');f.ask('worked on goal 2');f.private(named);f.private(hide);assert.match(f.private(other),/12-03/);assert.doesNotMatch(f.private(back),/12-03/);
});
test('persistent coaching exclusions cannot be overridden in discussion',()=>{
 const f=history();assert.match(f.ask('exclude 2026-12-03 from coaching for goal 1'),/excluded/);
 assert.doesNotMatch(f.private(named),/12-03/);assert.match(f.private(restore),/Choose a visible/);assert.doesNotMatch(f.private(whyPlan),/12-03/);
});
test('review permissions separate progress from private situation and practice',()=>{
 const f=history();f.private('disable trigger review');assert.doesNotMatch(f.private(named),/tired/i);
 f.private('skip practice today');const msg=f.private(named);assert.match(msg,/Progress • 2026-12-03/);assert.doesNotMatch(msg,/tired|Pause and read|12-05/i);
});
test('muted goals do not appear even in disambiguation',()=>{
 const f=history();f.ask('my goal is Review charts');f.ask('pause coaching for goal 1');const msg=f.private('How am I doing with Review?');assert.match(msg,/Review charts/);assert.doesNotMatch(msg,/Review notes|tired/i);
});
test('privacy gates protect named reviews',()=>{
 for(const q of ['pause learning','disable goal coaching','hide personal greeting']){const f=history();f.ask(q);assert.doesNotMatch(f.private(named),/Review notes|tired|12-03/i);}
});
test('time and cross-tab changes invalidate references',()=>{
 for(const fn of [f=>f.time+=120000,f=>f.tab().respond('worked on goal 2'),f=>f.at(8)]){
 const f=history();f.private(named);fn(f);assert.match(f.private(whyPlan),/fresh review/);}
});
test('relative pronouns stay on the selected goal and honor private omissions',()=>{
 const f=history();f.private(named);f.private(hide);assert.doesNotMatch(f.private('What is my prevention plan for this goal?'),/12-03/);
 assert.match(f.private('How am I doing with it?'),/Review notes.*\nProgress • none visible/);
});
