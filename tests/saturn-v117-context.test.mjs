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

const planQuestion='What is my prevention plan for this goal?';
test('switching back to a named plan allows a new deletion preview, never immediate deletion',()=>{
 const f=history();f.private(named);f.private(other);f.private(back);f.private(planQuestion);
 const before=f.snapshot();assert.match(f.private('forget that goal prevention plan'),/Review notes.*confirm forgetting/s);
 assert.equal(f.snapshot(),before);assert.match(f.private('confirm forgetting goal prevention plan'),/erased/);
});
test('an ambiguous or omitted goal cannot supply the plan for a change',()=>{
 for(const q of ['What about Write ideas?',hide,'Actually I meant a missing goal']){
  const f=history();f.private(named);f.private(planQuestion);f.private(q);
  const before=f.snapshot();f.private('forget that goal prevention plan');f.private('confirm forgetting goal prevention plan');
  assert.equal(f.snapshot(),before);
 }
});
