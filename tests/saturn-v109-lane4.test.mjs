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
const on='enable weekly follow-through for goal 1',open='review weekly follow-through for goal 1';
function weekly(){
 const f=feedback();assert.match(f.private(on),/on for goal 1/);
 f.week=(prior=false)=>f.private(open+(prior?' last week':''));
 f.dates=()=>f.private('show follow-through dates');
 f.returns=()=>f.private('show reconsideration outcomes');
 f.save=(when='tomorrow')=>{f.draft('too big',when);assert.match(f.apply(),/Saved/)};
 f.link=(day,n,label='Rush',goal=1)=>{
  f.at(day);f.private('log mistake '+label);f.private('preview link mistake '+n+' to goal '+goal);
  assert.match(f.private('apply mistake link'),/Saved/);
 };
 f.links=()=>{f.private('enable mistake practice');f.private('enable mistake goal links')};
 return f;
}
test('separate opt-in per goal, questions never grant consent',()=>{
 const f=feedback();f.private(on+'?');assert.match(f.private(open),/enable weekly/);
 f.private(on);assert.match(f.private('review weekly follow-through for goal 2'),/enable weekly/);
 f.private('disable weekly follow-through for goal 1');assert.match(f.private(open),/enable weekly/);
});
test('current local week includes only elapsed dates and keeps unknowns separate',()=>{
 const f=weekly();f.at(2);const before=f.snapshot();
 assert.match(f.week(),/2026-11-30 through 2026-12-02[\s\S]*Unknown dates • 2026-11-30, 2026-12-01, 2026-12-02/);
 assert.doesNotMatch(f.dates(),/12-03/);assert.equal(f.snapshot(),before);
});
test('shown suggestions and cancelled drafts never count as feedback',()=>{
 const f=weekly();f.next();f.draft();f.private('cancel due feedback');assert.match(f.week(),/Retained due feedback • 0/);
 assert.match(f.returns(),/unknown/);
});
test('two completed steps count as one distinct progress day',()=>{
 const f=weekly();f.edit('finish step 1 for goal 1');f.edit('finish step 2 for goal 1');
 assert.match(f.week(),/1 distinct day[\s\S]*steps • 2/);assert.match(f.dates(),/completed steps 1, 2/);
});
test('return date ahead vs missing completion vs unrelated activity',()=>{
 const f=weekly();f.save('2026-12-03');f.week();assert.match(f.returns(),/return date ahead/);
 f.at(3);f.edit('finish step 2 for goal 1');f.week();assert.match(f.returns(),/no completion recorded, outcome unknown/);
});
test('prior week feedback follows the same step into a new week',()=>{
 const f=weekly();f.at(6);f.save();f.at(7);f.edit('finish step 1 for goal 1');
 assert.match(f.week(true),/2026-11-30 through 2026-12-06[\s\S]*steps • 0/);
 assert.match(f.returns(),/completed on or after reconsideration 2026-12-07/);
 assert.match(f.week(),/steps • 1[\s\S]*Retained due feedback • 0/);
});
test('early completion is distinguished from completion on return',()=>{
 const f=weekly();f.save('2026-12-04');f.at(2);f.edit('finish step 1 for goal 1');f.week();
 assert.match(f.returns(),/completed before reconsideration 2026-12-02/);
});
test('repeated labels require distinct dates and explicit links to this goal',()=>{
 const f=weekly();f.links();f.link(1,1);f.link(2,2,'rush',2);assert.match(f.week(),/Repeated linked labels • 0/);
 f.link(3,3,'RUSH');f.private('worked on goal 1');assert.match(f.week(),/Repeated linked labels • 1.*2026-12-03.*cannot establish/);
 assert.doesNotMatch(f.dates(),/Rush|Read chapter|mistake #2/i);
});
test('linked details hidden after practice opt-out or label hiding',()=>{
 const f=weekly();f.links();f.link(1,1);f.link(2,2);f.private('hide practice for mistake 1');
 f.week();assert.doesNotMatch(f.dates(),/mistake #/);f.private('disable mistake practice');assert.match(f.week(),/Linked mistakes hidden/);
});
test('source controls reference exact entry, step and goal without disclosing wording',()=>{
 const f=weekly();f.save();f.links();f.link(1,1,'Private phrase');f.private('worked on goal 1');f.week();
 const msg=f.private('inspect follow-through 2026-12-01');
 assert.match(msg,/review due feedback for step 1 of goal 1[\s\S]*preview unlink mistake 1[\s\S]*source options for goal 1/);
 assert.doesNotMatch(msg,/Private phrase|Read chapter/);
});
test('correction invalidates the old view and recalculates unknown dates',()=>{
 const f=weekly();f.save();f.week();f.tab().respond('forget due feedback for step 1 of goal 1');
 assert.match(f.dates(),/fresh weekly/);assert.match(f.week(),/Retained due feedback • 0/);
});
test('due feedback remains private when due reviews are disabled',()=>{
 const f=weekly();f.save();f.private('disable due goal reviews');assert.match(f.week(),/Due feedback hidden/);
 assert.doesNotMatch(f.dates(),/too big/);
});
test('follow-up dates validated, no reads outside the selected week',()=>{
 const f=weekly();f.week();for(const date of ['2026-11-31','2026-12-02','2026-11-29'])assert.match(f.private('inspect follow-through '+date),/valid date/);
});
test('closure, reload, timeout and quiet settings retire evidence follow-ups',()=>{
 for(const mode of ['close','expire','reload','privacy']){
  const f=weekly();f.save();f.week();
  if(mode==='close')f.private('close follow-through');if(mode==='expire')f.time+=120000;if(mode==='reload')f.reload();if(mode==='privacy')f.tab().respond('pause learning');
  assert.doesNotMatch(f.dates(),/too big|2026-12-01/);
 }
});
test('forgetting coaching revokes follow-through without deleting progress',()=>{
 const f=weekly();f.private('worked on goal 1');f.private('forget goal coaching');f.private('enable goal coaching');
 assert.match(f.week(),/enable weekly/);assert.match(f.ask('what goals did i work on today'),/Read/);
});
test('three-way overlap uses the feedback date and distinct repeat evidence only',()=>{
 const f=weekly();f.save();f.links();f.link(1,1);f.private('worked on goal 1');f.link(2,2);
 assert.match(f.week(),/Feedback, repeated linked mistake and progress together • 2026-12-01/);
 f.private('preview unlink mistake 2');f.private('apply mistake link');
 assert.match(f.week(),/Feedback, repeated linked mistake and progress together • none/);
});
