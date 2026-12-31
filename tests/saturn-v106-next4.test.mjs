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
test('ratings require reflection consent and a saved recovery',()=>{
 const f=setup();f.block(1);assert.match(f.private('rate recovery'+scope+' helped'),/Enable blocker reflections/);
 f.opt();assert.match(f.private('rate recovery'+scope+' helped'),/No current saved/);
});
test('review never infers results from completion, missing dates or recurring blockers',()=>{
 const f=rated();f.block(3);f.edit('finish step 1 for goal 1');const before=f.snapshot();
 assert.match(f.ratings(),/0 helped • 0 did not help.*2 matching dates without feedback/);assert.equal(f.snapshot(),before);
});
test('a private preview needs exact confirmation, cancellation never writes',()=>{
 const f=rated(),before=f.snapshot();
 assert.match(f.private('rate recovery'+scope+' helped'),/2026-12-01.*Move upstairs.*Too noisy.*helped/);
 f.private('cancel blocker change');f.approve();assert.equal(f.snapshot(),before);
 f.vote('helped');f.reload();assert.match(f.ratings(),/2026-12-01 • helped/);
 assert.doesNotMatch(f.ask('what goals did i work on today'),/Read/);
});
test('only today’s exact matching blocker permits a new rating',()=>{
 const f=rated();f.at(2);assert.match(f.private('rate recovery'+scope+' helped'),/matching blocker reported today/);
 f.block(2,'Busy');assert.match(f.private('rate recovery'+scope+' helped'),/matching blocker reported today/);
 assert.match(f.ratings(),/1 matching date without feedback/);
});
test('repeat ratings require an explicit correction',()=>{
 const f=rated();f.vote('helped');const before=f.snapshot();
 assert.match(f.private('rate recovery'+scope+' helped'),/already recorded/);assert.match(f.private('rate recovery'+scope+' unsure'),/Already rated/);
 assert.equal(f.snapshot(),before);
});
test('uncertain and untried days are independent of clear ratings',()=>{
 const f=rated();f.vote('not tried');f.block(2);f.vote('unsure');f.block(3);f.vote('did not help');
 assert.match(f.ratings(),/0 helped • 1 did not help • 1 unsure • 1 not tried.*\n[\s\S]*Too few/);
 assert.doesNotMatch(f.reflect(),/latest clear ratings/);
});
test('two negative days replace the suggestion with dated reconsideration',()=>{
 const f=rated();f.vote('did not help');f.block(2);f.vote('unsure');f.block(3);f.vote('did not help');
 const before=f.snapshot(),msg=f.reflect();assert.match(msg,/latest clear ratings.*2026-12-03, 2026-12-01.*preview a replacement/);
 assert.doesNotMatch(msg,/Try your saved recovery/);assert.equal(f.snapshot(),before);
});
test('new clear feedback changes the advice without claiming causation',()=>{
 const f=rated();f.vote('did not help');f.block(2);f.vote('did not help');f.block(3);f.vote('helped');
 assert.match(f.reflect(),/Try your saved recovery/);assert.match(f.ratings(),/cannot establish/);
});
test('correct a past rating and undo without fabricating missing evidence',()=>{
 const f=rated();f.vote('did not help');f.block(2);f.block(3);f.vote('did not help');
 assert.match(f.private('correct recovery feedback'+scope+' 2026-12-02 helped'),/existing dated/);
 f.fix(1,'helped');assert.match(f.ratings(),/2026-12-01 • helped/);f.private('undo step change for goal 1');
 assert.match(f.reflect(),/latest clear ratings/);
});
test('correcting the source blocker invalidates the old rating even after restoring its text',()=>{
 const f=rated();f.block(2);f.vote('helped');f.change('correct blocker','Busy');f.change('correct blocker','Too noisy');
 assert.match(f.ratings(),/0 helped.*2 matching dates without feedback/);
});
test('replacement warns about ratings and starts a fresh evidence window',()=>{
 const f=rated();f.vote('did not help');f.block(2);
 assert.match(f.private('save recovery'+scope+' Close door'),/without previous ratings/);f.approve();
 assert.match(f.ratings(),/Close door.*\n0 helped • 0 did not help.*1 matching date/);
 f.private('undo step change for goal 1');assert.match(f.ratings(),/Move upstairs.*\n0 helped • 1 did not help/);
});
test('feedback-only erasure keeps the action and reports and resists undo',()=>{
 const f=rated();f.vote('helped');f.change('clear recovery feedback');f.private('undo step change for goal 1');
 assert.match(f.ratings(),/0 helped/);assert.match(f.history(),/Too noisy.*\n[\s\S]*Move upstairs/);
});
test('recent window retires old ratings and reconsideration',()=>{
 const f=rated();f.vote('did not help');f.block(2);f.vote('did not help');f.at(31);
 assert.match(f.ratings(),/1 did not help/);assert.doesNotMatch(f.ratings(),/2026-12-01|latest clear ratings/);
});
test('opt out prevents review while still allowing erasure',()=>{
 const f=rated();f.vote('helped');f.change('disable blocker reflections');assert.doesNotMatch(f.ratings(),/Move upstairs|Too noisy/);
 f.change('clear recovery feedback');f.opt();assert.match(f.ratings(),/0 helped/);
});
test('expired drafts, privacy interruptions and cross-tab replacements invalidate confirmation',()=>{
 for(const mode of ['expire','privacy','replace']){
  const f=rated();f.private('rate recovery'+scope+' helped');const t=f.tab();
  if(mode==='expire')f.time+=120000;
  if(mode==='privacy'){t.respond('pause learning');assert.doesNotMatch(f.ratings(),/Move upstairs/);t.respond('resume learning')}
  if(mode==='replace'){t.respond('save recovery'+scope+' Close door');t.respond('confirm blocker change'+scope)}
  const before=f.snapshot();f.approve();assert.equal(f.snapshot(),before);assert.match(f.ratings(),/0 helped/);
 }
});
test('failed save leaves the previous rating intact',()=>{
 const f=rated();f.vote('helped');f.fail=true;assert.match(f.fix(1,'unsure'),/Could not save/);f.fail=false;
 assert.match(f.ratings(),/2026-12-01 • helped/);
});
test('invalid outcomes close any pending rating without saving',()=>{
 const f=rated(),before=f.snapshot();f.private('rate recovery'+scope+' helped');
 assert.match(f.private('rate recovery'+scope+' probably'),/Nothing changed/);f.approve();
 assert.equal(f.snapshot(),before);assert.match(f.ratings(),/Unrated — 2026-12-01/);
});
