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
const scope=' short feedback for step 1 of goal 1',enableF='enable'+scope,historyF='review'+scope,confirmF='confirm short feedback',natural='I tried 3 minutes and it helped';
function enabled(){
 const f=blocked();assert.match(f.private(enableF),/enabled/);
 f.plan=n=>{f.at(n);f.start();f.private(pick);return f.private(short)};
 f.try=(n,r=natural)=>{f.plan(n);assert.match(f.private(approve),/Added/);if(r){assert.match(f.private(r),/Preview/);assert.match(f.private(confirmF),/saved/);}};
 f.reviewF=()=>f.private(historyF);return f;
}
function learned(){const f=enabled();f.try(5);f.try(6);return f;}
test('short plans alone do not enroll the user',()=>{
 const f=trial();f.private(short);f.private(approve);assert.doesNotMatch(f.snapshot(),/shortFeedback/);assert.match(f.private(historyF),/off/);
});
test('consent requires blocker reflection for that specific step',()=>{
 const f=steps();assert.match(f.private(enableF),/Enable blocker/);
 const g=enabled();assert.doesNotMatch(g.private('review short feedback for step 2 of goal 1'),/Read notes/);
});
test('unreported plan remains unknown and separate from actual use',()=>{
 const f=enabled();f.try(5,null);f.reload();assert.match(f.reviewF(),/planned 5 min • unreported/);assert.match(f.plan(6),/Default trial/);
});
test('natural feedback is a preview, cancellation leaves storage unchanged',()=>{
 const f=enabled();f.try(5,null);const before=f.snapshot();assert.match(f.private(natural),/planned 5 min • 3 min helped/);f.private('cancel short feedback');f.private(confirmF);assert.equal(f.snapshot(),before);
});
test('actual duration survives reload without progress or completion',()=>{
 const f=enabled();f.try(5);f.reload();assert.match(f.reviewF(),/planned 5 min • tried 3 min • helped/);assert.match(f.ask(total),/^5 estimated/);assert.match(f.ask('daily progress'),/0 of 1/);assert.match(f.ask('progress for goal 1'),/No days logged/);
});
test('one date cannot teach a duration or accept duplicate feedback',()=>{
 const f=enabled();f.try(5);f.reviewF();assert.match(f.private(natural),/Already rated/);assert.match(f.plan(6),/Default trial/);
});
test('two separate helpful dates suggest actual duration and cite both sources',()=>{
 const f=learned();f.reload();assert.match(f.plan(7),/→ 3 min[\s\S]*3 min helped on 2026-12-06, 2026-12-05/);
 assert.match(f.private('make it 2 minutes'),/→ 2 min/);
});
test('missed attempts and uncertainty never count as helpful',()=>{
 const f=enabled();f.try(5);f.try(6,'report short attempt not tried');f.try(7,'report short attempt 3 minutes unsure');assert.match(f.plan(8),/Default trial/);
});
test('a later negative rating suspends the suggestion until evidence recovers',()=>{
 const f=learned();f.try(7,'report short attempt 3 minutes did not help');assert.match(f.plan(8),/Default trial/);f.try(8);assert.match(f.plan(9),/Did not help on 2026-12-07/);
});
test('correction replaces one dated duration and recomputes recommendation',()=>{
 const f=learned();f.reviewF();assert.match(f.private('correct short attempt on 2026-12-05 4 minutes helped'),/replace 3 min helped with 4 min helped/);f.private(confirmF);assert.match(f.plan(7),/Default trial/);
});
test('remove a rating without deleting its plan',()=>{
 const f=learned();f.reviewF();f.private('correct short attempt on 2026-12-05 remove');f.private(confirmF);assert.match(f.reviewF(),/12-05.*unreported/);
});
test('a changed blocker cannot borrow earlier feedback',()=>{
 const f=learned();f.block(7,'Late');f.block(8,'Late');assert.match(f.plan(9),/Default trial/);
});
test('manual omissions filter recommendation evidence',()=>{
 const f=learned();f.at(7);f.start();f.private('leave 2026-12-05 out');f.private(pick);assert.doesNotMatch(f.private(short),/3 min helped/);
});
test('paused feedback suppresses use and collection until resumed',()=>{
 const f=learned();f.private('pause'+scope);assert.match(f.plan(7),/Default trial/);f.private(approve);f.private(enableF);assert.doesNotMatch(f.reviewF(),/12-07/);
});
test('forget requires approval and preserves task and blocker history',()=>{
 const f=learned();f.private('forget'+scope);f.private('cancel short feedback');assert.match(f.reviewF(),/3 min/);f.private('forget'+scope);f.private(confirmF);assert.doesNotMatch(f.snapshot(),/shortFeedback/);assert.match(f.ask(total),/^5 estimated/);assert.match(f.plan(7),/Too noisy/);
});
test('undo removes pending evidence and prevents retroactive invention',()=>{
 const f=enabled();f.try(5,null);f.private(undo);assert.doesNotMatch(f.reviewF(),/12-05/);assert.match(f.private(natural),/No confirmed/);
});
test('cross-tab privacy change, timeout and questions invalidate pending ratings',()=>{
 for(const fn of [f=>f.tab().respond('pause coaching for goal 1'),f=>f.time+=120000,f=>f.private(confirmF+'?')]){
 const f=enabled();f.try(5,null);f.private(natural);fn(f);const before=f.snapshot();f.private(confirmF);assert.equal(f.snapshot(),before);}
});
test('failed saves never claim feedback',()=>{
 const f=enabled();f.try(5,null);f.private(natural);f.fail=true;assert.match(f.private(confirmF),/Could not save/);f.fail=false;assert.match(f.reviewF(),/unreported/);
});
test('feedback disappears when its source date leaves the rolling journal',()=>{
 const f=learned();f.at(35);assert.doesNotMatch(f.reviewF(),/12-05|12-06|Too noisy/);
});
test('a learned duration never lengthens the task',()=>{
 const f=learned();f.at(7);f.ask('plan today Read notes');f.ask('estimate task 1 at 2 minutes');assert.match(f.plan(7),/2 min → 1 min/);
});
test('a corrected blocker clears the ratings anchored to it',()=>{
 const f=enabled();f.try(5);f.modify('correct blocker','Late');assert.doesNotMatch(f.reviewF(),/3 min helped|12-05/);
});
