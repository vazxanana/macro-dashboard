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
test('requires coaching consent and an explicit existing goal',()=>{
 const f=page();f.ask('my goal is Read');assert.match(f.private('add step for goal 1 Begin'),/enable goal coaching/);
 f.ask('enable goal coaching');assert.match(f.private('add step for goal 2 Begin'),/active saved goal/);
});
test('preview and cancel leave storage untouched',()=>{
 const f=ready(),before=f.snapshot();f.private('add step for goal 1 Begin');f.private('cancel step change');f.confirm();assert.equal(f.snapshot(),before);
});
test('copy saved next step without creating daily work',()=>{
 const f=ready();f.ask('next step for goal 1 Read chapter');f.edit('use next step for goal 1');f.reload();
 assert.match(f.review(),/Read chapter • open/);assert.equal(f.private('show daily plan'),'None yet.');
});
test('same wording on two goals stays independently editable',()=>{
 const f=ready();f.add('Begin');f.add('Begin',2);f.edit('revise step 1 for goal 2 to Draft',2);
 assert.match(f.review(),/Begin/);assert.match(f.review(2),/Draft/);
});
test('duplicate and sensitive input rejected, list bounded',()=>{
 const f=ready();f.add('Begin');assert.match(f.private('add step for goal 1 begin'),/already exists/);
 assert.match(f.private('add step for goal 1 password is danger'),/non-sensitive/);
 for(let i=2;i<=5;i++)f.add('Part '+i);assert.match(f.private('add step for goal 1 extra'),/Five/);
});
test('completion advances the next open step and leaves goal open',()=>{
 const f=ready();f.add();f.add('Reflect');f.edit('mark step 1 for goal 1 done');
 assert.match(f.review(),/1\/2 done.*\n.*done 2026-12-01[\s\S]+Next open step — Reflect/);
 assert.match(f.private('finish step 1 for goal 1'),/Already done/);
 assert.match(f.private('finish step 2 for goal 1'),/already counts/);f.confirm();assert.match(f.review(),/Goal remains open/);
});
test('undo completion retracts new progress but keeps earlier activity',()=>{
 for(const prior of [true,false]){
  const f=ready();f.add();if(prior)f.ask('worked on goal 1');f.edit('finish step 1 for goal 1');
  assert.match(f.ask('what goals did i work on today'),/Read/);
  assert.match(f.private('undo step change for goal 1'),/undone/);
  assert.equal(f.ask('what goals did i work on today').includes('Read'),prior);assert.match(f.review(),/0\/1/);
 }
});
test('reopen preserves active day and allows revision',()=>{
 const f=ready();f.add();f.edit('finish step 1 for goal 1');assert.match(f.private('revise step 1 for goal 1 to Draft'),/Reopen/);
 f.edit('reopen step 1 for goal 1');f.edit('revise step 1 for goal 1 to Draft');
 assert.match(f.ask('what goals did i work on today'),/Read/);
});
test('remove then undo restores step order',()=>{
 const f=ready();f.add('One');f.add('Two');f.edit('remove step 1 for goal 1');assert.match(f.review(),/1. Two/);
 f.private('undo step change for goal 1');assert.match(f.review(),/1. One.*\n2. Two/);
});
test('stale, wrong goal and questioned confirmations cannot apply',()=>{
 for(const mode of ['expire','reload','wrong','question','changed','pause']){
  const f=ready();f.private('add step for goal 1 Draft');
  if(mode==='expire')f.time+=120000;if(mode==='reload')f.reload();
  if(mode==='changed')f.tab().respond('worked on goal 1');
  if(mode==='pause'){const t=f.tab();t.respond('pause learning');t.respond('resume learning')}
  const before=f.snapshot();if(mode==='question')f.private('confirm step change for goal 1?');else f.confirm(mode==='wrong'?2:1);
  assert.equal(f.snapshot(),before,mode);
 }
});
test('preview does not consume private daily recap reminder',()=>{
 const f=ready();f.add('Secret chapter');assert.doesNotMatch(f.recap(),/private goal step/);f.enable();
 const before=f.snapshot();assert.match(f.preview(),/private goal step/);assert.equal(f.snapshot(),before);
 const msg=f.recap();assert.match(msg,/review steps for goal 1/);assert.doesNotMatch(msg,/Secret chapter/);
 f.reload();assert.doesNotMatch(f.recap(),/private goal step/);
});
test('skip lasts today, pause survives tomorrow and resume restores invitation',()=>{
 const f=ready();f.add();f.enable();f.private('skip step reminders for goal 1 today');assert.doesNotMatch(f.preview(),/private goal step/);
 f.at(2);assert.match(f.preview(),/private goal step/);f.private('pause step reminders for goal 1');f.at(3);
 assert.doesNotMatch(f.preview(),/private goal step/);f.private('resume step reminders for goal 1');assert.match(f.preview(),/private goal step/);
});
test('progress, completion and quiet settings suppress invitations',()=>{
 for(const q of ['worked on goal 1','hide personal greeting','pause coaching for goal 1','skip goal coaching today','pause learning','finish']){
  const f=ready();f.add();f.enable();if(q==='finish'){f.edit('finish step 1 for goal 1');f.at(2)}else f.ask(q);
  assert.doesNotMatch(f.preview(),/private goal step/,q);
 }
});
test('clear is scoped and cannot resurrect through undo',()=>{
 const f=ready();f.add();f.add('Another',2);f.enable();f.edit('clear steps for goal 1');
 f.private('undo step change for goal 1');assert.match(f.review(),/0\/0.*\n.*\nStep reminders off/);assert.match(f.review(2),/Another/);
});
test('failed device writes keep previously saved steps',()=>{
 const f=ready();f.add();f.private('remove step 1 for goal 1');f.fail=true;assert.match(f.confirm(),/Could not save/);
 f.fail=false;assert.match(f.review(),/Read one page/);
});
