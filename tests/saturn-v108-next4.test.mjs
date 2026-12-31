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
 const f=page();f.ask('enable goal coaching');f.ask('my goal is Read');f.ask('my goal is Write');
 f.review=(i=1)=>f.private('review steps for goal '+i);
 f.confirm=(i=1)=>f.private('confirm step change for goal '+i);
 f.edit=(q,i=1)=>{assert.match(f.private(q),/confirm step change/);assert.match(f.confirm(i),/saved/)};
 f.add=(name='Read one page',i=1)=>f.edit('add step for goal '+i+' '+name,i);
 f.enable=()=>f.private('enable step reminders for goal 1');
 return f;
}
const scope=' for step 1 of goal 1';
function setup(){
 const f=ready();f.add('Read chapter');
 f.approve=()=>f.private('confirm blocker change'+scope);
 f.change=(op,value='')=>{assert.match(f.private(op+scope+(value?' '+value:'')),/confirm blocker change/);return f.approve()};
 f.block=(n,value='Too noisy')=>{f.at(n);assert.match(f.change('log blocker',value),/saved/)};
 f.history=()=>f.private('review blockers'+scope);
 f.reflect=()=>f.private('reflect on blockers'+scope);
 f.opt=()=>f.change('enable blocker reflections');
 return f;
}
function rated(){
 const f=setup();f.opt();f.block(1);f.change('save recovery','Move upstairs');
 f.vote=s=>f.change('rate recovery',s);
 f.ratings=()=>f.private('review recovery feedback'+scope);
 f.fix=(day,value)=>f.change('correct recovery feedback','2026-12-0'+day+' '+value);
 return f;
}
function pair(){
 const f=rated();f.vote('did not help');f.block(2);f.vote('did not help');
 f.replace=(name='Close door')=>f.private('replace recovery'+scope+' with '+name);
 f.compare=()=>f.private('compare recoveries'+scope);
 f.swap=(name)=>{assert.match(f.replace(name),/confirm blocker change/);assert.match(f.approve(),/saved/)};
 return f;
}
function candidate(){
 const f=pair();f.swap();
 f.choose=(method='current',when='tomorrow')=>f.private('practice '+method+' recovery'+scope+' '+when);
 f.plan=(method,when)=>{f.compare();assert.match(f.choose(method,when),/confirm blocker change/);assert.match(f.approve(),/saved/)};
 f.practice=()=>f.private('review recovery practice'+scope);
 f.report=s=>f.private('report recovery practice'+scope+' '+s);
 return f;
}
function due(f=setup()){
 f.enable();f.private('enable due goal reviews');
 f.next=()=>f.private('review due goal work');
 f.why=()=>f.private('why this due step');
 f.second=()=>{f.add('Draft outline',2);f.private('enable step reminders for goal 2')};
 return f;
}
function feedback(){
 const f=due();f.add('Review summary');f.second();
 f.draft=(reason='too big',when='tomorrow')=>{f.next();f.private('impractical because '+reason);return f.private('reconsider '+when)};
 f.apply=()=>f.private('confirm due feedback');
 f.saved=()=>f.private('review due feedback for step 1 of goal 1');
 return f;
}
test('silence and dismissal leave a suggestion unchanged',()=>{
 const f=feedback(),before=f.snapshot();f.next();f.time+=120000;assert.match(f.next(),/Read chapter/);f.private('dismiss due review');assert.equal(f.snapshot(),before);
});
test('reason picker rejects free text without storing or echoing sensitive details',()=>{
 const f=feedback();f.next();const before=f.snapshot();
 const msg=f.private('this step is impractical because password is secret');assert.match(msg,/Choose one reason/);assert.doesNotMatch(msg,/secret/);f.apply();assert.equal(f.snapshot(),before);
});
test('feedback preview covers reason, date and explicit preference without writing',()=>{
 const f=feedback(),before=f.snapshot();assert.match(f.draft(),/too big.*2026-12-02.*usual order/);
 assert.match(f.private('prefer another goal'),/too big.*another goal/);assert.equal(f.snapshot(),before);
});
test('reject dates in past, today, impossible or beyond two weeks',()=>{
 for(const day of ['2026-11-30','2026-12-01','2026-12-32','2026-12-16']){
  const f=feedback(),before=f.snapshot();assert.match(f.draft('low energy',day),/14 days/);f.apply();assert.equal(f.snapshot(),before);
 }
});
test('cancel, question and timeout cannot apply preferences',()=>{
 for(const q of ['cancel','cancel due feedback','confirm due feedback?','expire']){
  const f=feedback(),before=f.snapshot();f.draft();if(q==='expire')f.time+=120000;else f.private(q);f.apply();assert.equal(f.snapshot(),before);
 }
});
test('another goal preference overrides ordinary checklist order and explains why',()=>{
 const f=feedback();f.draft();f.private('prefer another goal');assert.match(f.apply(),/Next — Goal 2/);
 f.reload();assert.match(f.next(),/Draft outline[\s\S]*another goal/);assert.match(f.why(),/explicit preferences/);
});
test('same goal preference can keep focus on a sibling step',()=>{
 const f=feedback();f.draft();f.private('prefer same goal');f.apply();assert.match(f.next(),/Review summary[\s\S]*same goal/);
});
test('unavailable preference falls back without reactivating paused reminders',()=>{
 const f=feedback();f.draft();f.private('prefer another goal');f.apply();f.private('pause step reminders for goal 2');
 assert.match(f.next(),/Review summary[\s\S]*No eligible match/);
});
test('on reconsideration date use the stated reason once, then retire it',()=>{
 const f=feedback();f.draft('too big','2026-12-03');f.apply();f.at(2);assert.doesNotMatch(f.next(),/Read chapter/);
 f.at(3);assert.match(f.next(),/split step 1 for goal 1.*\n.*too big/);f.at(4);assert.doesNotMatch(f.next(),/too big|split step/);
});
test('missing tools and waiting prompt checks rather than assuming resolution',()=>{
 for(const [reason,match] of [['missing tools',/whether the missing tools/],['waiting on someone',/whether the reply/]]){
  const f=feedback();f.draft(reason);f.apply();f.at(2);assert.match(f.next(),match);
 }
});
test('undo immediately restores eligibility without manufacturing progress',()=>{
 const f=feedback();f.draft();f.apply();assert.match(f.private('undo due feedback'),/undone/);assert.match(f.next(),/Read chapter/);
 assert.doesNotMatch(f.ask('what goals did i work on today'),/Read/);
});
test('stored reason review and scoped erasure prevent undo resurrection',()=>{
 const f=feedback();f.draft();f.apply();f.reload();assert.match(f.saved(),/too big.*2026-12-02/);
 f.private('forget due feedback for step 1 of goal 1');f.private('undo due feedback');assert.match(f.saved(),/No saved/);assert.match(f.next(),/Read chapter/);
});
test('other-tab changes and interrupted consent invalidate approval',()=>{
 for(const mode of ['change','privacy']){
  const f=feedback();f.draft();const t=f.tab();if(mode==='change')t.respond('worked on goal 2');else{t.respond('pause learning');t.respond('resume learning')}
  const before=f.snapshot();f.apply();assert.equal(f.snapshot(),before);
 }
});
test('quiet mode withholds feedback, recap never contains the private reason',()=>{
 const f=feedback();f.draft('low energy');f.apply();assert.doesNotMatch(f.preview(),/low energy/);
 f.ask('hide personal greeting');assert.doesNotMatch(f.saved(),/low energy/);
});
test('write failures cannot suppress a suggestion',()=>{
 const f=feedback();f.draft();f.fail=true;assert.match(f.apply(),/Could not save/);f.fail=false;assert.match(f.next(),/Read chapter/);
});
test('scheduled practice outranks an active preference',()=>{
 const f=due(candidate());f.second();f.add('Check outline',2);f.ask('set deadline for goal 2 2026-12-01');f.plan();assert.match(f.next(),/Goal 2/);f.private('impractical because low energy');f.private('reconsider 2026-12-04');f.private('prefer same goal');
 f.private('confirm due feedback');f.at(3);assert.match(f.next(),/rehearsal/);
});
test('explicit deferral on a scheduled step keeps that step out until requested',()=>{
 const f=due(candidate());f.second();f.plan();assert.match(f.next(),/Goal 1/);f.private('impractical because low energy');f.private('reconsider 2026-12-04');
 f.private('confirm due feedback');f.at(3);assert.match(f.next(),/Goal 2/);
});
