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
const choose='choose trigger response Read my checklist',approve='confirm trigger rehearsal',attempt='try trigger response',reveal='reveal trigger response',review='review trigger rehearsals';
function practice(){
 const f=setup();
 f.view();assert.match(f.private(choose),/Read my checklist/);assert.match(f.private(approve),/saved/);
 f.try=()=>{f.view();return f.private(attempt)};
 f.reports=()=>{f.view();return f.private(review)};
 f.rate=state=>{f.try();assert.match(f.private('report trigger rehearsal '+state),/Journal evidence stays separate/);assert.match(f.private(approve),/saved/)};
 return f;
}
test('fresh review and two matching dates are required',()=>{
 const f=setup();assert.match(f.private(choose),/fresh trigger/);f.report(3,'late');f.private('review trigger for mistake 3');
 assert.match(f.private(choose),/two matching dates/);
});
test('chosen action stays private and provisional until confirmation',()=>{
 const f=setup(),before=f.snapshot();f.view();assert.match(f.private(choose),/Linked to mistake #2/);f.private('cancel trigger rehearsal');f.private(approve);assert.equal(f.snapshot(),before);
});
test('unsafe, compound and questioned choices cannot become responses',()=>{
 for(const value of ['password is example','Wait then confirm trigger rehearsal','Read?','a'.repeat(161)]){
  const f=setup(),before=f.snapshot();f.view();f.private('choose trigger response '+value);f.private(approve);assert.equal(f.snapshot(),before);
 }
});
test('recall hides the response until requested and never logs an attempt',()=>{
 const f=practice(),before=f.snapshot();assert.doesNotMatch(f.try(),/Read my checklist/);assert.match(f.private(reveal),/Read my checklist/);
 assert.equal(f.snapshot(),before);
});
test('response persists across reloads for matching sources only',()=>{
 const f=practice();f.reload();f.private('review trigger for mistake 2');f.private(attempt);assert.match(f.private(reveal),/Read my checklist/);
 f.report(3,'late');f.report(4,'late');f.private('review trigger for mistake 3');assert.doesNotMatch(f.private(review),/Read my checklist/);
});
test('report requires a rehearsal and a separate approval',()=>{
 const f=practice(),before=f.snapshot();f.view();assert.match(f.private('report trigger rehearsal easy'),/Try the response first/);
 f.try();f.private('report trigger rehearsal easy');f.private(approve+'?');assert.equal(f.snapshot(),before);
});
test('easy, hard and skipped reports retain dates and leave real evidence untouched',()=>{
 const f=practice();f.add();const index=f.index(),history=f.ask('mistake history'),summary=f.view();
 f.rate('easy');f.at(4);f.rate('hard');f.at(5);f.rate('skipped');
 assert.match(f.reports(),/1 easy • 1 hard • 1 skipped.*\n2026-12-05 • skipped.*\n2026-12-04 • hard.*\n2026-12-03 • easy/);
 assert.equal(f.index(),index);assert.equal(f.ask('mistake history'),history);assert.equal(f.view(),summary);
});
test('one report per day, exact corrections and no fabricated backdating',()=>{
 const f=practice();f.rate('easy');f.try();assert.match(f.private('report trigger rehearsal hard'),/Already reported/);
 f.at(4);f.view();assert.match(f.private('correct trigger rehearsal 2026-12-04 to hard'),/No backdating/);
 f.view();assert.match(f.private('correct trigger rehearsal 2026-12-03 to hard'),/Replace “easy”/);f.private(approve);assert.match(f.reports(),/0 easy • 1 hard/);
});
test('new wording replaces response only after approval and resets old ratings',()=>{
 const f=practice();f.rate('hard');f.view();const before=f.snapshot();
 assert.match(f.private('change trigger response to Count to five'),/erases earlier/);assert.equal(f.snapshot(),before);
 f.private(approve);assert.match(f.reports(),/Count to five.*\n0 easy • 0 hard/);
});
test('clear reports alone keeps response',()=>{
 const f=practice();f.rate('easy');f.view();f.private('clear trigger rehearsal reports');f.private(approve);
 assert.match(f.reports(),/Read my checklist.*\n0 easy/);
});
test('forget response keeps journal and reported counterexample',()=>{
 const f=practice();f.add();f.rate('easy');f.view();f.private('forget trigger response');f.private(approve);
 assert.doesNotMatch(f.reports(),/Read my checklist/);assert.match(f.view(),/Repeated on 2.*\n.*12-03/);
});
test('context correction warns and cannot transfer the old response',()=>{
 const f=practice();assert.match(f.private('change mistake context 2 to late'),/rehearsal data will be erased/);f.private('confirm context change');
 f.private('change mistake context 2 to I am tired');f.private('confirm context change');assert.doesNotMatch(f.reports(),/Read my checklist/);
});
test('practice cannot leak into proactive prompts or saved reminder rules',()=>{
 const f=setup(),before=f.preview();f.view();f.private(choose);f.private(approve);assert.equal(f.preview(),before);
 assert.doesNotMatch(f.ask('show responses'),/Read my checklist/);assert.doesNotMatch(f.ask('log mistake Rushing'),/Read my checklist/);
});
test('quiet modes and hidden labels block rehearsal disclosure',()=>{
 for(const q of ['skip practice today','hide practice for mistake 1','disable trigger review','pause learning','hide personal greeting']){
  const f=practice();f.try();f.tab().respond(q);assert.doesNotMatch(f.private(reveal),/Read my checklist|tired/);
 }
});
test('stale, reloaded or edited evidence blocks saved choices',()=>{
 for(const mode of ['expire','edit','reload','privacy']){
  const f=setup();f.view();f.private(choose);const t=f.tab();
  if(mode==='expire')f.time+=120000;if(mode==='reload')f.reload();if(mode==='edit')t.respond('log mistake Late');
  if(mode==='privacy'){t.respond('disable trigger review');t.respond(enable)}
  const before=f.snapshot();f.private(approve);assert.equal(f.snapshot(),before);
 }
});
test('forget trigger review removes rehearsal data without erasing journal',()=>{
 const f=practice();f.rate('easy');f.private('forget trigger review');f.private('confirm forget trigger review');f.private(enable);
 assert.doesNotMatch(f.reports(),/Read my checklist/);assert.match(f.view(),/Repeated on 2/);
});
test('failed replacement writes preserve the old response',()=>{
 const f=practice();f.view();f.private('change trigger response to Pause');f.fail=true;assert.match(f.private(approve),/Could not save/);
 f.fail=false;assert.match(f.reports(),/Read my checklist/);
});
test('two hard attempts invite simplification only on review, ignoring skipped dates',()=>{
 const f=practice();f.rate('hard');f.at(4);f.rate('skipped');assert.doesNotMatch(f.reports(),/shorter first action/);
 f.at(5);f.rate('hard');assert.match(f.reports(),/shorter first action/);
 f.at(6);f.rate('easy');assert.doesNotMatch(f.reports(),/shorter first action/);
});
