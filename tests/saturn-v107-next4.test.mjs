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
test('comparison offers both choices without committing or claiming success',()=>{
 const f=candidate(),before=f.snapshot();assert.match(f.compare(),/Too few.*\n[\s\S]*practice previous recovery.*practice current recovery/);
 assert.equal(f.snapshot(),before);
});
test('review must be fresh, scoped and unchanged',()=>{
 for(const mode of ['none','expire','other','change']){
  const f=candidate();if(mode!=='none')f.compare();
  if(mode==='expire')f.time+=120000;if(mode==='other')f.review(2);if(mode==='change')f.tab().respond('enable step reminders for goal 1');
  assert.match(f.choose(),/Review the current evidence/);
 }
});
test('preview cancellation and confirmation questions keep storage unchanged',()=>{
 for(const q of ['cancel blocker change','confirm blocker change'+scope+'?']){
  const f=candidate();f.compare();const before=f.snapshot();assert.match(f.choose(),/one minute/);f.private(q);f.approve();assert.equal(f.snapshot(),before);
 }
});
test('today stays with previous method at a rated boundary',()=>{
 const f=candidate();f.compare();assert.match(f.choose('current','today'),/starts 2026-12-03/);
 f.plan('previous','today');assert.match(f.practice(),/previous method “Move upstairs”/);assert.match(f.ratings(),/Close door/);
});
test('future check-ins blocked, due rehearsal gives one concrete move',()=>{
 const f=candidate();f.plan();f.reload();assert.match(f.practice(),/Planned for tomorrow/);
 assert.match(f.report('rehearsed'),/scheduled day/);f.at(3);
 assert.match(f.practice(),/Close door.*Too noisy.*first move aloud once/);
});
test('practice check-in stays independent of ratings, progress and tasks',()=>{
 const f=candidate();f.plan();f.at(3);const ratings=f.ratings(),before=f.snapshot();
 f.report('rehearsed');assert.equal(f.snapshot(),before);f.approve();assert.match(f.practice(),/reported rehearsing/);
 assert.equal(f.ratings(),ratings);assert.doesNotMatch(f.ask('what goals did i work on today'),/Read/);assert.equal(f.ask('show daily plan'),'None yet.');
});
test('skipped check-in can be corrected and undone',()=>{
 const f=candidate();f.plan();f.at(3);f.report('skipped');f.approve();
 assert.match(f.report('skipped'),/already recorded/);assert.match(f.report('rehearsed'),/Correct “skipped”/);f.approve();
 f.private('undo step change for goal 1');assert.match(f.practice(),/reported skipping/);
});
test('elapsed days stay unknown without a check-in',()=>{
 const f=candidate();f.plan();f.at(4);assert.match(f.practice(),/outcome is unknown/);assert.match(f.report('skipped'),/scheduled day/);
});
test('duplicate choices are blocked, change needs approval and supports undo',()=>{
 const f=candidate();f.plan();f.compare();assert.match(f.choose(),/already exists/);
 f.compare();assert.match(f.choose('previous'),/Replace the earlier rehearsal/);f.approve();
 assert.match(f.practice(),/Move upstairs/);f.private('undo step change for goal 1');assert.match(f.practice(),/Close door/);
});
test('one generic reminder replaces competing hints and is not rearmed on reload',()=>{
 const f=candidate();f.enable();f.plan();f.at(3);const before=f.snapshot();assert.match(f.preview(),/review recovery practice/);assert.equal(f.snapshot(),before);
 const msg=f.recap();assert.match(msg,/private rehearsal is due/);assert.doesNotMatch(msg,/noisy|Close door|Move upstairs|private blocker reflection|private goal step/);
 f.reload();assert.doesNotMatch(f.recap(),/review recovery practice/);
});
test('quiet settings and opt-outs suppress invitation',()=>{
 for(const command of ['skip step reminders for goal 1 today','pause learning','pause coaching for goal 1','hide personal greeting','pause step reminders for goal 1']){
  const f=candidate();f.enable();f.plan();f.at(3);f.ask(command);assert.doesNotMatch(f.preview(),/review recovery practice/,command);
 }
});
test('withdrawn reflection consent blocks private detail yet permits permanent clearing',()=>{
 const f=candidate();f.plan();f.change('disable blocker reflections');assert.doesNotMatch(f.practice(),/Close door|noisy/);
 f.change('clear recovery practice');f.private('undo step change for goal 1');f.opt();assert.match(f.practice(),/No recent/);
 assert.match(f.compare(),/Move upstairs/);
});
test('erasing the comparison also removes rehearsal references',()=>{
 const f=candidate();f.plan();f.change('clear recovery comparison');assert.doesNotMatch(f.practice(),/Close door|Move upstairs/);
 assert.match(f.ratings(),/Close door/);
});
test('expired prior evidence cannot anchor a future practice',()=>{
 const f=candidate();f.block(3);f.at(31);f.compare();assert.match(f.choose(),/expires/);
});
test('stale or failed confirmations cannot create a practice',()=>{
 for(const mode of ['fail','privacy','expire']){
  const f=candidate();f.compare();f.choose();const t=f.tab();
  if(mode==='fail')f.fail=true;if(mode==='privacy'){t.respond('pause learning');t.respond('resume learning')}if(mode==='expire')f.time+=120000;
  f.approve();f.fail=false;assert.match(f.practice(),/No recent/);
 }
});
test('a check-in before recap prevents redundant reminders for that step',()=>{
 const f=candidate();f.enable();f.plan();f.at(3);f.report('rehearsed');f.approve();
 assert.doesNotMatch(f.preview(),/review recovery practice|private goal step|private blocker reflection/);
});
