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
test('a report previews the target and cancellation writes nothing',()=>{
 const f=setup(),before=f.snapshot();assert.match(f.private('log blocker'+scope+' Too noisy'),/Read chapter.*\n.*Too noisy/);
 f.private('cancel blocker change');f.approve();assert.equal(f.snapshot(),before);
});
test('saved reports survive reload without goal progress or task edits',()=>{
 const f=setup();f.block(1);f.reload();assert.match(f.history(),/2026-12-01 • Too noisy/);
 assert.doesNotMatch(f.ask('what goals did i work on today'),/Read/);assert.equal(f.ask('show daily plan'),'None yet.');
});
test('one report per day and explicit correction with undo',()=>{
 const f=setup();f.block(1);assert.match(f.private('log blocker'+scope+' too noisy'),/Already recorded/);
 assert.match(f.private('log blocker'+scope+' Busy'),/correct blocker/);f.change('correct blocker','Busy');
 assert.doesNotMatch(f.history(),/Too noisy/);f.private('undo step change for goal 1');assert.match(f.history(),/Too noisy/);
});
test('recurrence is exact across dated reports ignoring case',()=>{
 const f=setup();f.block(1);f.block(2,'Too noisy outside');f.block(4,'too noisy');
 assert.match(f.history(),/2 of 3 reported days in 30 — 2026-12-01, 2026-12-04.*Unreported days are unknown/);
});
test('same wording across goals or siblings does not create a repeat',()=>{
 const f=setup();f.add('Review');f.add('Read chapter',2);f.block(1);f.at(2);
 for(const s of [' for step 2 of goal 1',' for step 1 of goal 2']){
  f.private('log blocker'+s+' Too noisy');f.private('confirm blocker change'+s);assert.match(f.private('review blockers'+s),/One matching date/);
 }
 assert.match(f.history(),/One matching date/);
});
test('reflection needs independent consent and two eligible dates',()=>{
 const f=setup();f.block(1);assert.match(f.reflect(),/off/);f.opt();assert.match(f.reflect(),/two matching dates/);
 f.block(2);const before=f.snapshot();assert.match(f.reflect(),/does not establish a cause/);assert.equal(f.snapshot(),before);
 f.at(31);assert.match(f.reflect(),/two matching dates/);
});
test('saved recovery is matched to the latest exact blocker',()=>{
 const f=setup();f.opt();f.block(1);f.change('save recovery','Move upstairs');f.block(2,'No book');f.block(3,'No book');
 assert.doesNotMatch(f.reflect(),/Move upstairs/);f.block(4);assert.match(f.reflect(),/Try your saved recovery — Move upstairs/);
});
test('one discreet invitation uses the existing daily slot',()=>{
 const f=setup();f.block(1);f.block(2);f.opt();assert.doesNotMatch(f.preview(),/private blocker/);f.enable();
 const before=f.snapshot();assert.match(f.preview(),/private blocker/);assert.equal(f.snapshot(),before);
 const msg=f.recap();assert.match(msg,/reflect on blockers for step 1 of goal 1/);assert.doesNotMatch(msg,/Too noisy|Read chapter|private goal step/);f.reload();assert.doesNotMatch(f.recap(),/private blocker/);
});
test('quiet days and stale reports suppress invitations',()=>{
 const f=setup();f.enable();f.opt();f.block(1);f.block(2);f.private('skip step reminders for goal 1 today');
 assert.doesNotMatch(f.preview(),/private blocker/);f.at(3);assert.match(f.preview(),/private blocker/);f.at(4);assert.doesNotMatch(f.preview(),/private blocker/);
});
test('turning reflection off retains regular reminders and evidence',()=>{
 const f=setup();f.enable();f.opt();f.block(1);f.block(2);f.change('disable blocker reflections');
 assert.match(f.preview(),/private goal step/);assert.match(f.history(),/Repeated reports/);assert.match(f.reflect(),/off/);
});
test('clear only recovery or erase the step history with no undo resurrection',()=>{
 const f=setup();f.block(1);f.opt();f.change('save recovery','Move upstairs');f.change('clear recovery');
 assert.doesNotMatch(f.history(),/Move upstairs/);assert.match(f.history(),/Too noisy/);f.change('clear blockers');
 f.private('undo step change for goal 1');assert.match(f.history(),/No reported/);assert.match(f.review(),/Read chapter/);
});
test('ordinary, wrong target, expired and stale confirmations fail closed',()=>{
 for(const q of ['confirm step change for goal 1','confirm blocker change for step 2 of goal 1','confirm blocker change'+scope+'?','timeout','stale']){
  const f=setup();f.private('log blocker'+scope+' Too noisy');
  if(q==='timeout')f.time+=120000;else if(q==='stale')f.tab().respond('enable step reminders for goal 1');else f.private(q);
  const before=f.snapshot();f.approve();assert.equal(f.snapshot(),before,q);
 }
});
test('quiet settings and hidden coaching block disclosure',()=>{
 for(const q of ['pause learning','hide personal greeting','pause coaching for goal 1','skip goal coaching today']){
  const f=setup();f.block(1);f.block(2);f.opt();f.enable();f.ask(q);
  assert.doesNotMatch(f.reflect(),/noisy|chapter/);assert.doesNotMatch(f.preview(),/private blocker/);
 }
});
test('sensitive input, missing and completed steps are rejected',()=>{
 const f=setup();assert.match(f.private('log blocker'+scope+' password is abc'),/non-sensitive/);
 assert.match(f.private('log blocker for step 4 of goal 1 Busy'),/saved step/);
 f.edit('finish step 1 for goal 1');assert.match(f.private('log blocker'+scope+' Busy'),/open step/);
});
test('revised step does not inherit blocker history and undo restores it',()=>{
 const f=setup();f.block(1);f.edit('revise step 1 for goal 1 to Read summary');assert.match(f.history(),/No reported/);
 f.private('undo step change for goal 1');assert.match(f.history(),/Too noisy/);
});
test('storage failure preserves the previous report',()=>{
 const f=setup();f.block(1);f.fail=true;assert.match(f.change('correct blocker','Busy'),/Could not save/);
 f.fail=false;assert.match(f.history(),/Too noisy/);
});
test('an expired recovery cannot reappear with a new run of reports',()=>{
 const f=setup();f.opt();f.block(1);f.change('save recovery','Move upstairs');f.block(31);f.block(32);
 assert.doesNotMatch(f.reflect(),/Move upstairs/);
});
