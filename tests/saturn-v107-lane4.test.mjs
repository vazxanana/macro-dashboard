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
test('ineffective recovery offers a separate retention choice and read-only preview',()=>{
 const f=pair(),before=f.snapshot();assert.match(f.reflect(),/replace recovery for step 1/);
 assert.match(f.replace(),/Move upstairs.*Close door.*Keep 2 dated ratings.*2026-12-02.*2026-12-03/);
 f.private('cancel blocker change');assert.equal(f.snapshot(),before);
});
test('ordinary save retains no previous method',()=>{
 const f=pair();f.change('save recovery','Close door');assert.match(f.compare(),/No retained/);
});
test('replacement requires repeated matching reports and clear evidence',()=>{
 const f=rated();assert.match(f.private('replace recovery'+scope+' with Stop'),/repeated matching/);
 f.vote('unsure');f.block(2);assert.match(f.private('replace recovery'+scope+' with Stop'),/clear rating/);
 f.block(3,'Different');assert.match(f.private('replace recovery'+scope+' with Stop'),/repeated matching/);
});
test('unchanged and sensitive replacements leave no draft',()=>{
 const f=pair(),before=f.snapshot();assert.match(f.replace('MOVE UPSTAIRS'),/different recovery/);
 assert.match(f.replace('password is example'),/non-sensitive/);f.approve();assert.equal(f.snapshot(),before);
});
test('rated switch date belongs only to prior method across reloads',()=>{
 const f=pair();f.swap();f.reload();assert.match(f.private('rate recovery'+scope+' helped'),/previous recovery/);
 const msg=f.compare();assert.match(msg,/2026-12-02 — did not help/);assert.match(msg,/New|new feedback window/);
 assert.doesNotMatch(f.ratings(),/2026-12-02 —/);
});
test('unrated switch date can be assigned to new method immediately',()=>{
 const f=pair();f.block(3);f.swap();f.vote('helped');
 assert.match(f.compare(),/Previous .*through 2026-12-02[\s\S]*Current .*from 2026-12-03.*1\/1/);
});
test('missing, unsure and untried dates cannot support a comparison',()=>{
 const f=pair();f.swap();f.block(3);f.vote('unsure');f.block(4);f.vote('not tried');f.block(5);
 assert.match(f.compare(),/1 not tried • 1 unsure • 1 unrated[\s\S]*Too few clear/);
});
test('unequal samples compare helpful shares with dates and limits',()=>{
 const f=pair();f.swap();for(let i=3;i<=5;i++){f.block(i);f.vote(i===5?'did not help':'helped')}
 const before=f.snapshot();assert.match(f.compare(),/0\/2[\s\S]*2\/3[\s\S]*higher[\s\S]*Sample sizes differ[\s\S]*prevent a causal/);
 assert.equal(f.snapshot(),before);
});
test('correction revises prior evidence without changing current feedback',()=>{
 const f=pair();f.swap();f.block(3);f.vote('helped');f.block(4);f.vote('did not help');
 f.change('correct previous recovery feedback','2026-12-01 helped');assert.match(f.compare(),/Equal reported helpful shares/);
 assert.match(f.ratings(),/2026-12-03 • helped/);
 assert.match(f.private('correct previous recovery feedback'+scope+' 2026-12-03 unsure'),/retained previous/);
});
test('undo restores the old action and its original ratings',()=>{
 const f=pair();f.swap();f.private('undo step change for goal 1');
 assert.match(f.ratings(),/Move upstairs[\s\S]*2 did not help/);assert.match(f.compare(),/No retained/);
});
test('only one prior method survives a second switch',()=>{
 const f=pair();f.swap();f.block(3);f.vote('did not help');assert.match(f.replace('Find library'),/older comparison/);f.approve();
 assert.doesNotMatch(f.compare(),/Move upstairs/);assert.match(f.compare(),/Close door[\s\S]*Find library/);
});
test('erase just the comparison while preserving current feedback and no undo',()=>{
 const f=pair();f.swap();f.block(3);f.vote('helped');f.change('clear recovery comparison');f.private('undo step change for goal 1');
 assert.match(f.compare(),/No retained/);assert.match(f.ratings(),/Close door[\s\S]*1 helped/);
});
test('broader erasures also retire the previous method',()=>{
 for(const op of ['clear recovery feedback','clear recovery','clear blockers']){
  const f=pair();f.swap();f.change(op);assert.doesNotMatch(f.compare(),/Move upstairs/);
 }
});
test('reflection opt-out blocks access but permits selective erasure',()=>{
 const f=pair();f.swap();f.change('disable blocker reflections');assert.doesNotMatch(f.compare(),/Move upstairs|Close door/);
 f.change('clear recovery comparison');f.opt();assert.match(f.compare(),/No retained/);
});
test('expired and cross-tab approvals cannot switch strategies',()=>{
 for(const mode of ['expire','edit','privacy']){
  const f=pair();f.replace();const t=f.tab();
  if(mode==='expire')f.time+=120000;
  if(mode==='privacy'){t.respond('pause learning');t.respond('resume learning')}
  if(mode==='edit'){t.respond('correct recovery feedback'+scope+' 2026-12-01 helped');t.respond('confirm blocker change'+scope)}
  const before=f.snapshot();f.approve();assert.equal(f.snapshot(),before);
 }
});
test('rolling evidence expires without changing the new strategy',()=>{
 const f=pair();f.swap();f.block(3);f.vote('helped');f.at(31);assert.match(f.compare(),/0\/1/);
 f.at(32);assert.match(f.compare(),/No retained/);assert.match(f.ratings(),/1 helped/);
});
test('correcting switch-day blocker evicts detached prior feedback permanently',()=>{
 const f=pair();f.swap();f.change('correct blocker','Busy');f.change('correct blocker','Too noisy');
 assert.doesNotMatch(f.compare(),/2026-12-02 — did not help/);assert.match(f.compare(),/0\/1/);
});
