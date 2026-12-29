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
test('separate consent gates evidence and does not create reminders',()=>{
 const f=ready();assert.match(f.private(enable),/enable mistake practice/);f.private('enable mistake practice');f.private(enable+'?');
 assert.match(f.private(open),/off or quiet/);assert.match(f.private(enable),/No reminders/);
});
test('rank distinct repeated pairs by dates with private numbered sources',()=>{
 const f=setup();f.report(3,'late','Skip');f.report(4,'late','Skip');f.report(5,'late','Skip');f.report(6,'alone');
 const msg=f.index();assert.match(msg,/30 days • 2.*\nMistake #5 • 3 dates.*\nMistake #2 • 2 dates/);assert.doesNotMatch(msg,/Skip|late|tired/);
});
test('exact pair across casing, with dated sources and no risk claim',()=>{
 const f=setup(),before=f.snapshot();assert.match(f.view(),/Repeated on 2.*12-02, 2026-12-01[\s\S]*cannot establish/);
 assert.match(f.private('show trigger evidence'),/12-01 • mistake #1.*\n.*12-02 • mistake #2/);assert.equal(f.snapshot(),before);
});
test('partial matches and missing contexts are not counterexamples',()=>{
 const f=setup();f.report(3,'I am tired today');f.report(4,'');f.view();
 assert.match(f.private('review trigger counterexamples'),/without this mistake • none[\s\S]*Other situations.*12-03.*Missing context.*12-04/);
});
test('sparse pair cannot accept counterexamples',()=>{
 const f=setup();f.report(3,'late');f.at(4);assert.match(f.private('record counterexample for mistake 3'),/Two matching dates/);
});
test('preview, cancellation and questions never record',()=>{
 const f=setup(),before=f.snapshot();f.private(record);f.private('cancel counterexample');f.private(confirm);f.private(record);f.private(confirm+'?');assert.equal(f.snapshot(),before);
});
test('confirmed exception persists, deduplicates across source numbers without adding a mistake',()=>{
 const f=setup(),history=f.ask('mistake history');f.add();f.reload();assert.match(f.view(),/without this mistake • 2026-12-03/);
 assert.match(f.private('record counterexample for mistake 2'),/Already reported/);assert.equal(f.ask('mistake history'),history);
 f.view();assert.match(f.private('show trigger evidence'),/12-03 • counterexample attached to #2/);
});
test('existing report today prevents conflicting entry',()=>{
 const f=setup();f.report(3,'late');assert.match(f.private(record),/Today has a report/);
});
test('later conflicting report is excluded on both sides',()=>{
 const f=setup();f.add();f.report(3);assert.match(f.view(),/Repeated on 2.*\n.*without this mistake • none.*Conflicting dates excluded • 2026-12-03/);
});
test('remove one exact counterexample date without removing another',()=>{
 const f=setup();f.add();f.at(4);f.add();assert.match(f.private('remove counterexample 2026-12-05 for mistake 1'),/exact reported/);
 f.private('remove counterexample 2026-12-03 for mistake 2');assert.match(f.private(confirm),/removed/);assert.match(f.view(),/without this mistake • 2026-12-04\./);
});
test('source correction warns and detaches previous exceptions permanently',()=>{
 const f=setup();f.add();assert.match(f.private('change mistake context 2 to late'),/counterexamples will be erased/);
 f.private('confirm context change');assert.match(f.view(),/Too few matching/);
 f.private('change mistake context 2 to I am tired');f.private('confirm context change');assert.match(f.view(),/without this mistake • none/);
});
test('forget while disabled requires confirmation and preserves journal',()=>{
 const f=setup();f.add();f.private('disable trigger review');assert.doesNotMatch(f.view(),/tired/);
 f.private('forget trigger review');f.private('cancel trigger change');f.private(enable);assert.match(f.view(),/12-03/);
 f.private('disable trigger review');f.private('forget trigger review');f.private('confirm forget trigger review');
 assert.match(f.view(),/off or quiet/);f.private(enable);assert.match(f.view(),/Repeated on 2.*\n.*without this mistake • none/);
});
test('hidden, paused and quiet settings suppress details',()=>{
 for(const q of ['hide practice for mistake 1','skip practice today','hide personal greeting','pause learning','disable mistake practice']){
  const f=setup();f.add();f.private(q);assert.doesNotMatch(f.view(),/tired|12-03/);assert.doesNotMatch(f.index(),/#2/);
 }
});
test('stale previews never write after clock, tab or access changes',()=>{
 for(const mode of ['timeout','day','privacy','edit','reload']){
  const f=setup();f.private(record);const t=f.tab();
  if(mode==='timeout')f.time+=120000;if(mode==='day')f.at(4);if(mode==='reload')f.reload();
  if(mode==='privacy'){t.respond('disable trigger review');t.respond(enable)}
  if(mode==='edit')t.respond('log mistake Another');
  const before=f.snapshot();f.private(confirm);assert.equal(f.snapshot(),before,mode);
 }
});
test('source retention bounds attached evidence',()=>{
 const f=setup();f.add();f.at(31);assert.match(f.view(),/Too few matching.*\n.*12-03/);f.at(32);assert.doesNotMatch(f.view(),/12-03/);
});
test('forget practice revokes consent and removes attached reports',()=>{
 const f=setup();f.add();f.private('forget mistake practice');f.private('enable mistake practice');assert.match(f.view(),/off or quiet/);
 f.private(enable);assert.match(f.view(),/without this mistake • none/);
});
test('device write failure does not count a phantom counterexample',()=>{
 const f=setup();f.private(record);f.fail=true;assert.match(f.private(confirm),/Could not save/);f.fail=false;assert.match(f.view(),/without this mistake • none/);
});
