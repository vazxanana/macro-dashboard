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
test('this goal follows explicit creation then the goal receiving progress',()=>{
 const f=goals();assert.match(f.private('Help me prevent rushing for this goal'),/Goal 2 • Write ideas/);
 f.ask('worked on goal 1');assert.match(f.private('Help me prevent rushing for this goal'),/Goal 1 • Review notes.*\nProgress.*12-03/);
});
test('request from progress review shows overlap without causation and no writes',()=>{
 const f=goals();f.at(2);f.ask('worked on goal 1');f.at(3);f.ask('progress for goal 1');const before=f.snapshot();
 assert.match(f.private('How do I prevent rushing on this goal?'),/Shared progress dates • 2026-12-02.*cannot establish/);
 assert.match(f.private('Why those dates?'),/#1 on 2026-12-01.*#2 on 2026-12-02/);assert.equal(f.snapshot(),before);
});
test('situation reference limits new links to matching dates',()=>{
 const f=goals();f.report(4,'I am late');f.private(question);const msg=f.private(refer);assert.match(msg,/#1 on.*#2 on/);assert.doesNotMatch(msg,/#3 on/);
 f.private(approveGoal);assert.match(f.private('show goal link for mistake 3'),/unlinked/);
});
test('ambiguous references require clarification',()=>{
 const f=goals();f.report(4,'I am late');f.private(cause);assert.match(f.private(refer),/Discuss one/);
});
test('entries linked elsewhere are never reassigned',()=>{
 const f=goals();f.private('preview link mistake 1 to goal 2');f.private('apply mistake link');assert.match(f.private(request),/Need two/);
 assert.match(f.private('show goal link for mistake 1'),/goal 2/);
});
test('one existing link is distinguished from the new one',()=>{
 const f=goals();f.private('preview link mistake 1 to goal 1');f.private('apply mistake link');
 assert.match(f.private(request),/Already linked • 2026-12-01.*\nNew links proposed • #2/);
});
test('draft revisions and cancellation leave journal and goal untouched',()=>{
 const f=goals(),before=f.snapshot();f.private(request);f.private(adjust);assert.match(f.private('change the first step to Open notes'),/Open notes.*\n.*Read the checklist/);
 f.private('cancel goal prevention plan');f.private(approveGoal);assert.equal(f.snapshot(),before);
});
test('accepted plan and links feed existing goal prevention controls',()=>{
 const f=accepted();f.reload();assert.match(f.private('review prevention for goal 1'),/Pause and read/);
 assert.match(f.private('what keeps coming up for goal 1'),/rushing.*12-02.*12-01/);
});
test('correction is previewed, preserves reported outcome and is retained',()=>{
 const f=accepted();f.private('prevention goal 1 applied');f.private(inspect);const before=f.snapshot();
 assert.match(f.private(adjust),/keep prior outcomes/);assert.equal(before,f.snapshot());f.private(approveGoal);f.reload();
 assert.match(f.private('review prevention for goal 1'),/Read the checklist[\s\S]*applied/);
});
test('existing plan cannot be overwritten by fresh request',()=>{
 const f=accepted();assert.match(f.private(request),/already exists/);assert.doesNotMatch(f.private(approveGoal),/Plan saved/);
});
test('forgetting requires separate approval and preserves links',()=>{
 const f=accepted();f.private(inspect);f.private(remove);f.private(approveGoal);assert.match(f.private(inspect),/Pause and read/);
 f.private(remove);assert.match(f.private(forget),/erased/);assert.match(f.private(inspect),/No visible plan/);assert.match(f.private('show goal link for mistake 1'),/goal 1/);
});
test('quiet and disabled settings protect previews',()=>{
 for(const q of ['pause learning','hide personal greeting','skip practice today','disable mistake goal links','hide practice for mistake 1']){
 const f=goals();f.ask(q);assert.doesNotMatch(f.private(request),/Review notes|12-01|Pause and read/,q);}
});
test('cross-tab progress update invalidates approval',()=>{
 const f=goals();f.private(request);f.tab().respond('worked on goal 1');const before=f.snapshot();f.private(approveGoal);assert.equal(f.snapshot(),before);
});
test('questions, sensitive response edits and timeout cannot commit',()=>{
 for(const fn of [f=>f.private(approveGoal+'?'),f=>f.private('change that goal response to password is abc'),f=>f.time+=120000]){
 const f=goals();f.private(request);const before=f.snapshot();fn(f);f.private(approveGoal);assert.equal(f.snapshot(),before);}
});
test('failed storage cannot split consent between links and plan',()=>{
 const f=goals();f.private(request);const before=f.snapshot();f.fail=true;assert.match(f.private(approveGoal),/Could not save/);f.fail=false;assert.equal(f.snapshot(),before);
});
