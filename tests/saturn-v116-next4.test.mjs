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
test('review shows dated separate sources and counts only real opportunities',()=>{
 const f=history(),before=f.snapshot(),msg=f.private(feedback);
 assert.match(msg,/12-03 • missed \(no time\) • progress logged/);assert.match(msg,/12-05 • applied • no visible progress log • linked mistake/);
 assert.match(msg,/1 of 2 reported opportunities/);assert.equal(f.snapshot(),before);
});
test('exceptions expose contrary evidence and explicitly unnecessary days',()=>{
 const f=history();f.private(feedback);assert.match(f.private('Were there exceptions?'),/linked mistake • 2026-12-05.*miss • 2026-12-03.*not needed • 2026-12-04.*cannot establish/);
});
test('missing dates exclude future dates and not-needed days',()=>{
 const f=history();f.private(feedback);assert.match(f.private('show my missing dates'),/through 2026-12-07 • 2026-12-06, 2026-12-07\./);
});
test('dated drilldown gives correction path and reflects corrected evidence',()=>{
 const f=history();f.private(feedback);assert.match(f.private('What happened on 2026-12-03?'),/correct prevention goal 1 on 2026-12-03/);
 f.private('correct prevention goal 1 on 2026-12-03 to not needed');f.private(feedback);assert.match(f.private(suggest),/No reported miss/);
});
test('unknown and outside dates are distinct',()=>{
 const f=history();f.private(feedback);assert.match(f.private('what happened on 2026-12-06'),/No outcome assumed/);assert.match(f.private('what happened on 2026-12-09'),/elapsed/);
});
test('suggestion cites dated setback reason and counterexample',()=>{
 const f=history();f.private(feedback);assert.match(f.private(suggest),/12-03 \(no time\).*12-05.*ten-second pause.*4 total/);
});
test('unreported days alone produce no recommended change',()=>{
 const f=accepted();f.at(6);f.private(feedback);assert.match(f.private(suggest),/No change suggested from silence/);
});
test('combined adjustment preview is reversible and preserves all outcomes on acceptance',()=>{
 const f=history();f.private(feedback);const before=f.snapshot();f.private(step);assert.match(f.private(aim),/one short pause.*3 → 2/);assert.equal(f.snapshot(),before);
 f.private('cancel feedback adjustment');f.private(save);assert.equal(f.snapshot(),before);
 f.private(feedback);f.private(aim);f.private(step);assert.match(f.private(save),/Updated from 2026-12-07/);f.reload();
 assert.match(f.private('review prevention for goal 1'),/one short pause[\s\S]*aim for 2[\s\S]*Applied 1 • missed 1 • not needed 1/);
});
test('target cap excludes elapsed unknown days without making them misses',()=>{
 const f=history();f.private(feedback);assert.match(f.private('aim for 5 days instead'),/1 to 4 days/);
});
test('reported today shifts adjustment to tomorrow and comparison uses new boundary',()=>{
 const f=history();f.private('prevention goal 1 missed');f.private(feedback);assert.match(f.private(step),/from 2026-12-08/);f.private(save);
 f.at(8);f.private('prevention goal 1 applied');f.private(feedback);assert.match(f.private('compare before and after'),/Before 2026-12-08.*12-07 missed\nFrom 2026-12-08 • 2026-12-08 applied.*\n.*cannot prove/);
 assert.match(f.private(suggest),/No reported miss in this version/);
});
test('closed cycle remains reviewable without adjustment',()=>{
 const f=history();f.at(10);f.private(feedback);assert.match(f.private(step),/No open dates/);
});
test('follow-up preview does not grant missing reminder permissions',()=>{
 const f=history();f.private(feedback);const before=f.snapshot();assert.match(f.private(invite),/Shared reminder timing/);assert.equal(f.snapshot(),before);assert.match(f.private(consent),/Enable shared learning/);
});
test('follow-through requires specific approval and supports pausing',()=>{
 const f=reminders();f.private(feedback);assert.match(f.private(consent),/preview first/);
 f.private(feedback);f.private(invite);assert.match(f.private(consent),/Follow-ups enabled/);
 f.private(feedback);assert.match(f.private('pause that plan follow-up'),/paused/);
});
test('private review cannot bypass quiet settings',()=>{
 for(const q of ['pause learning','skip practice today','hide practice for mistake 1','hide personal greeting']){
 const f=history();f.ask(q);assert.doesNotMatch(f.private(feedback),/Review notes|no time|12-03/);}
});
test('concurrent outcomes and expired approvals prevent stale adjustment',()=>{
 for(const fn of [f=>f.tab().respond('prevention goal 1 applied'),f=>f.time+=120000]){
 const f=history();f.private(feedback);f.private(step);fn(f);const before=f.snapshot();f.private(save);assert.equal(f.snapshot(),before);}
});
test('failed adjustment write retains previous plan and progress',()=>{
 const f=history();f.private(feedback);f.private(step);const before=f.snapshot();f.fail=true;assert.match(f.private(save),/Could not save/);assert.equal(f.snapshot(),before);
});
test('draft rationale explains capacity and preserves the pending decision',()=>{
 const f=history();f.private('How is my prevention plan going for goal 1?');f.private(aim);assert.match(f.private('why that adjustment?'),/Days used • 1. Open dates • 3.*only if confirmed/);assert.match(f.private(save),/Updated/);
});
