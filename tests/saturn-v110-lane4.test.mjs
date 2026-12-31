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
const enable='enable focus window for goal 1',confirm='confirm focus observation for goal 1',review='review focus window for goal 1',show='show focus observations for goal 1';
function setup(){
 const f=ready();assert.match(f.private(enable),/enabled/);
 f.record=(d,h,state='focused',goal=1)=>{
  f.at(d,h);assert.match(f.private(state+' now for goal '+goal),/confirm focus observation/);
  assert.match(f.private('confirm focus observation for goal '+goal),/saved/);
 };
 f.compare=(a,b)=>{for(let i=0;i<a.length;i++){
  f.record(i+1,9,a[i]?'focused':'distracted');f.record(i+1,14,b[i]?'focused':'distracted');
 }};
 return f;
}
test('per-goal consent rejects questions and untimed progress',()=>{
 const f=ready();f.private(enable+'?');assert.match(f.private('focused now for goal 1'),/enable focus/);
 f.private(enable);f.private('worked on goal 1');assert.match(f.private(review),/0 distinct dates/);
 assert.match(f.private('focused now for goal 2'),/enable focus/);
});
test('observation is a private, cancellable preview with no goal progress',()=>{
 const f=setup(),before=f.snapshot();assert.match(f.private('I am focused now on goal 1'),/2026-12-01 12:00/);
 f.private('cancel focus observation');f.private(confirm);assert.equal(f.snapshot(),before);
 f.record(1,12);assert.doesNotMatch(f.ask('what goals did i work on today'),/Read/);
});
test('captures report time even when approval crosses a block boundary',()=>{
 const f=setup();f.at(1,11);f.time+=59*60000;f.private('focused now for goal 1');f.time+=60000;f.private(confirm);f.reload();
 assert.match(f.private(show),/11:59 • focused/);assert.match(f.private(review),/08:00–12:00/);
});
test('duplicate block votes cannot inflate the evidence',()=>{
 const f=setup();f.record(1,8);f.at(1,11);assert.match(f.private('distracted now for goal 1'),/Already observed/);
 f.record(1,12);assert.match(f.private(review),/1 distinct date[\s\S]*08:00–12:00.*1\/1[\s\S]*12:00–16:00.*1\/1/);
});
test('single or sparse comparison blocks do not generate a suggestion',()=>{
 const f=setup();for(let n=1;n<=3;n++)f.record(n,9);f.record(3,13,'distracted');
 assert.match(f.private(review),/sparse[\s\S]*Need at least three/);
});
test('compares observed shares with dated evidence and limitations',()=>{
 const f=setup();f.compare([1,1,0],[0,1,0]);const before=f.snapshot();
 assert.match(f.private(review),/08:00–12:00.*2\/3.*2026-12-03[\s\S]*12:00–16:00.*1\/3[\s\S]*Try one short session in 08:00–12:00.*Nothing scheduled[\s\S]*cannot establish/);
 assert.equal(f.snapshot(),before);
});
test('no recommendation on a tie or without a majority',()=>{
 const a=setup();a.compare([1,1,0],[0,1,1]);assert.match(a.private(review),/tied/);
 const b=setup();b.compare([1,0,0],[0,0,0]);assert.match(b.private(review),/No eligible block/);
});
test('a perfect sparse block cannot win over adequate samples',()=>{
 const f=setup();f.compare([1,1,0],[0,1,0]);f.record(3,23);assert.match(f.private(review),/20:00–24:00.*sparse[\s\S]*Try one short session in 08/);
});
test('correction uses only exact existing times and recomputes the suggestion',()=>{
 const f=setup();f.compare([1,1,0],[0,1,0]);
 assert.match(f.private('correct focus observation 2026-12-01 09:01 for goal 1 to distracted'),/No backdating/);
 assert.match(f.private('correct focus observation 2026-12-01 09:00 for goal 1 to distracted'),/Change focused/);
 f.private(confirm);assert.match(f.private(review),/tied/);
});
test('selective removal preserves other blocks',()=>{
 const f=setup();f.compare([1,1,0],[0,1,0]);f.private('remove focus observation 2026-12-02 09:00 for goal 1');f.private(confirm);
 const msg=f.private(show);assert.doesNotMatch(msg,/12-02 09:00/);assert.match(msg,/12-02 14:00/);assert.match(f.private(review),/Need at least/);
});
test('disable hides observations while re-enabling restores retained evidence',()=>{
 const f=setup();f.record(1,9);f.private('disable focus window for goal 1');assert.doesNotMatch(f.private(show),/09:00/);
 f.private(enable);assert.match(f.private(show),/09:00/);
});
test('skip blocks today only and can be explicitly resumed',()=>{
 const f=setup();f.private('skip focus window for goal 1 today');assert.match(f.private('focused now for goal 1'),/Skipped/);
 f.private('resume focus window for goal 1 today');f.record(1,13);f.private('skip focus window for goal 1 today');f.at(2);assert.match(f.private(show),/13:00/);
});
test('clear requires separate confirmation and erases only chosen goal',()=>{
 const f=setup();f.private('enable focus window for goal 2');f.record(1,9);f.record(1,10,'focused',2);
 f.private('clear focus window for goal 1');f.private(confirm);assert.match(f.private(show),/09:00/);
 f.private('disable focus window for goal 1');f.private('clear focus window for goal 1');f.private('confirm focus clear for goal 1');f.private(enable);
 assert.doesNotMatch(f.private(show),/09:00/);assert.match(f.private('show focus observations for goal 2'),/10:00/);
});
test('expired, wrong target and interrupted approvals leave no sample',()=>{
 for(const mode of ['time','midnight','wrong','quiet','change','reload','question']){
  const f=setup();f.private('focused now for goal 1');const t=f.tab();
  if(mode==='time')f.time+=120000;if(mode==='midnight')f.at(2);if(mode==='reload')f.reload();
  if(mode==='quiet'){t.respond('pause learning');t.respond('resume learning')}
  if(mode==='change')t.respond('focused now for goal 1'),t.respond(confirm);
  const before=f.snapshot();f.private(mode==='wrong'?'confirm focus observation for goal 2':mode==='question'?confirm+'?':confirm);
  assert.equal(f.snapshot(),before,mode);
 }
});
test('privacy and goal quiet controls hide all timed data',()=>{
 for(const q of ['pause coaching for goal 1','hide personal greeting','skip goal coaching today','pause learning']){
  const f=setup();f.record(1,9);f.private(q);assert.doesNotMatch(f.private(show),/09:00/);assert.match(f.private(review),/quiet/);
 }
});
test('rolling 30 days exclude expired evidence, future timestamps ignored',()=>{
 const f=setup();f.record(1,9);f.record(2,12);f.at(2,11);assert.doesNotMatch(f.private(show),/12:00/);
 f.at(31);assert.doesNotMatch(f.private(show),/12-01/);assert.match(f.private(show),/12-02/);
});
test('failed saves do not invent evidence',()=>{
 const f=setup();f.private('focused now for goal 1');f.fail=true;assert.match(f.private(confirm),/Could not save/);
 f.fail=false;assert.match(f.private(review),/0 distinct dates/);
});
test('forgetting habits or goal coaching removes samples and consent',()=>{
 for(const q of ['forget habits','forget goal coaching']){
  const f=setup();f.record(1,9);f.private(q);f.private('enable goal coaching');
  assert.match(f.private(review),/enable focus window/);f.private(enable);assert.doesNotMatch(f.private(show),/09:00/);
 }
});
test('unequal sample counts use shares and show the actual denominators',()=>{
 const f=setup();f.compare([1,1,0],[0,1,1]);f.record(4,14,'distracted');f.record(5,14,'focused');
 assert.match(f.private(review),/2\/3[\s\S]*3\/5[\s\S]*Try one short session in 08/);
});
