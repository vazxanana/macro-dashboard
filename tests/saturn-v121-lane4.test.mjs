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
const begin='plan my goals in 15 minutes',learn='use learned short attempts',full='use full steps only',commit='confirm checklist day',reverse='undo checklist day',first='put goal 1 first in this plan';
function multi(){
 const f=learned();f.at(7);f.addStep('Write outline',2);f.ask('my goal is Organize');f.addStep('File pages',3);
 f.ask('set deadline for goal 2 2026-12-08');
 f.previewDay=()=>{f.private(begin);for(const [i,n] of [[1,13],[2,7],[3,5]])f.private('estimate goal '+i+' at '+n+' minutes');return f.private('show checklist day')};
 return f;
}
const replan='replan today with 10 minutes',again='review remaining plan',apply='confirm remaining plan',revertDay='undo remaining plan',interrupted='I was interrupted on task 2 after 6 minutes',resume='resume task 2 with 2 minutes left';
function committed(lock=false){
 const f=multi();f.previewDay();f.private(learn);if(lock)f.private('lock goal 3');assert.match(f.private(commit),/Added 3/);f.reload();return f;
}
const target=' for step 1 of goal 2',enableI='enable interruption learning'+target,reviewI='review interruptions'+target,forgetI='forget interruptions'+target,okI='confirm interruption change',reportI='report interruption'+target,buffer='what if I allow interruption time for task 1?',openDay='replan today with 15 minutes';
function tracking(){
 const f=committed();assert.match(f.private(enableI),/Enabled/);
 f.newDay=n=>{f.at(n);f.previewDay();f.private(learn);assert.match(f.private(commit),/Added 3/);};
 f.delay=n=>{assert.match(f.private(reportI+' lasting '+n+' minutes'),/Private preview/);assert.match(f.private(okI),/saved/);};
 return f;
}
function trained(){const f=tracking();f.delay(2);f.newDay(8);f.delay(4);f.newDay(9);f.delay(90);f.newDay(10);return f;}
test('ordinary pause and elapsed time never become feedback implicitly',()=>{
 const f=committed();f.private(replan);f.private('I was interrupted on task 1 after 20 minutes');f.private(apply);
 assert.doesNotMatch(f.snapshot(),/breakHistory/);assert.match(f.private(reportI+' lasting 2 minutes'),/enable interruption/);
});
test('consent is specific to one step and requires an actual linked task',()=>{
 const f=tracking();assert.match(f.private('review interruptions for step 1 of goal 1'),/enable interruption/);
 f.at(8);assert.match(f.private(reportI+' lasting 3 minutes'),/linked checklist/);
});
test('private report preview can be cancelled without a write',()=>{
 const f=tracking(),before=f.snapshot();assert.match(f.private(reportI+' lasting 9 minutes'),/12-07.*9 min lost/);f.private('cancel interruption change');f.private(okI);assert.equal(f.snapshot(),before);
});
test('sensitive reasons and invalid durations are rejected without storage or echo',()=>{
 const f=tracking(),before=f.snapshot();for(const suffix of [' lasting 3 minutes because of a private call',' lasting 0 minutes',' lasting 1441 minutes',' lasting 4 minutes?']){
 const msg=f.private(reportI+suffix);assert.doesNotMatch(msg,/private call|Private preview/);f.private(okI);}
 assert.equal(f.snapshot(),before);
});
test('one total per date, no completion, progress or estimate side effects',()=>{
 const f=tracking();f.delay(6);assert.match(f.private(reportI+' 2 minutes'),/Already reported/);
 f.reload();assert.match(f.private(reviewI),/12-07 • 6 min/);assert.match(f.ask(total),/^15 estimated/);assert.match(f.ask('daily progress'),/0 of 3/);assert.match(f.ask('progress for goal 2'),/No days/);
});
test('same day excluded from learning and no guesses on sparse dates',()=>{
 const f=tracking();f.delay(2);f.newDay(8);f.delay(4);f.newDay(9);f.delay(6);
 assert.match(f.private(reviewI),/Need three earlier/);assert.doesNotMatch(f.private(openDay),/Median delay/);
});
test('earlier daily totals give outlier-resistant suggestion with source dates',()=>{
 const f=trained(),before=f.snapshot();assert.match(f.private(openDay),/Median delay • 4 min.*3 earlier.*2–90/);
 assert.match(f.private(buffer),/12-09 • 90 min.*12-08 • 4 min.*12-07 • 2 min/);assert.equal(f.snapshot(),before);
});
test('buffer exposes tradeoff, does not bypass adoption and confirmation',()=>{
 const f=trained();f.private(openDay);assert.match(f.private(buffer),/15 → 11 min.*\n.*Would wait • File pages/);
 assert.match(f.private(apply),/before confirming/);assert.match(f.private('use that alternative'),/11 min/);
 f.private(apply);f.reload();assert.match(f.private(again),/11 min/);assert.match(f.ask(total),/^15 estimated/);
});
test('buffer cannot displace targeted work or locked commitments',()=>{
 const f=trained();f.private(replan);assert.match(f.private(buffer),/would not fit/);
 f.private(openDay);f.private('lock task 1 in this plan');f.private('lock task 3 in this plan');assert.match(f.private(buffer),/protected work/);
});
test('correction replaces the selected date and recomputes the median',()=>{
 const f=trained();assert.match(f.private('correct interruption'+target+' on 2026-12-08 to 8 minutes'),/4 min → 8 min/);
 f.private(okI);assert.match(f.private(reviewI),/Median delay • 8 min/);
});
test('individual removal suppresses insufficient history',()=>{
 const f=trained();f.private('remove interruption'+target+' on 2026-12-08');f.private(okI);const msg=f.private(reviewI);assert.doesNotMatch(msg,/12-08/);assert.match(msg,/Need three/);
});
test('excluded coaching dates are not exposed or used',()=>{
 const f=tracking();f.ask('worked on goal 2');f.delay(7);f.ask('exclude 2026-12-07 from coaching for goal 2');assert.doesNotMatch(f.private(reviewI),/12-07/);
});
test('pause suppresses collection and recommendations, re-enabling retains history',()=>{
 const f=trained();f.private('pause interruption learning'+target);assert.doesNotMatch(f.private(openDay),/Median/);assert.match(f.private(reportI+' 3 minutes'),/enable interruption/);
 f.private(enableI);assert.match(f.private(reviewI),/Median delay/);
});
test('confirmed erasure removes consent and reports without deleting daily plan',()=>{
 const f=trained();f.private(forgetI);f.private('cancel interruption change');assert.match(f.private(reviewI),/Median/);f.private(forgetI);f.private(okI);
 assert.doesNotMatch(f.snapshot(),/breakHistory/);assert.match(f.ask(total),/^15 estimated/);
});
test('reports expire after thirty calendar dates',()=>{
 const f=trained();f.at(37);const msg=f.private(reviewI);assert.doesNotMatch(msg,/12-07/);assert.match(msg,/Need three/);
});
test('revoked privacy, timeout or new day retires approval',()=>{
 for(const fn of [f=>f.tab().respond('pause coaching for goal 2'),f=>f.time+=120000,f=>f.at(8)]){
 const f=tracking();f.private(reportI+' 4 minutes');fn(f);const before=f.snapshot();f.private(okI);assert.equal(f.snapshot(),before);}
});
test('storage errors retain original evidence',()=>{
 const f=tracking();f.private(reportI+' 4 minutes');const before=f.snapshot();f.fail=true;assert.match(f.private(okI),/Could not save/);assert.equal(f.snapshot(),before);
});
test('one adopted delay buffer cannot be subtracted twice in a preview',()=>{
 const f=trained();f.private(openDay);f.private(buffer);assert.doesNotMatch(f.private('use that alternative'),/Optional •/);assert.match(f.private(buffer),/already included/);
});
test('even sample rounds median up to a whole minute',()=>{
 const f=trained();f.delay(5);f.newDay(11);assert.match(f.private(reviewI),/Median delay • 5 min rounded up from 4/);
});
