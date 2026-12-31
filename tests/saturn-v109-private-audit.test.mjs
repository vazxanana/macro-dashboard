import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

function weekly(){
  const data=new Map(),store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
  let time=new Date(2026,11,6,23,59,40).getTime();
  const tab=()=>T.brain('member',store,store,()=>time),a=tab();
  const ask=q=>{const r=a.respond(q);assert.equal(r?.private,true,q);return r.text};
  for(const q of ['learn my habits','enable goal coaching','my goal is Read','my goal is Write',
    'add step for goal 1 Read chapter','confirm step change for goal 1','enable step reminders for goal 1',
    'enable due goal reviews','review due goal work','impractical because too big','reconsider tomorrow',
    'confirm due feedback','enable weekly follow-through for goal 1','enable weekly follow-through for goal 2'])a.respond(q);
  const review=(n=1,period='')=>ask('review weekly follow-through for goal '+n+period);
  const dates=()=>ask('show follow-through dates');
  review();assert.match(dates(),/too big/);
  return {a,ask,review,dates,tab,tick:ms=>{time+=ms}};
}

for(const q of ['forget my name','review device zone pronunciations']){
  test('an intervening command closes weekly details even when handled before coaching — '+q,()=>{
    const f=weekly();assert.ok(f.a.respond(q));
    assert.match(f.dates(),/fresh weekly/);
    assert.doesNotMatch(f.ask('show reconsideration outcomes'),/2026-12-06|too big/);
  });
}
test('a weekly privacy pause and resume in another tab requires a new review',()=>{
  const f=weekly(),b=f.tab();
  b.respond('skip this weekly retrospective');
  b.respond('resume this weekly retrospective');
  assert.match(f.dates(),/fresh weekly/);
  f.review();assert.match(f.dates(),/too big/);
});
test('resetting coaching removes only the chosen goal’s weekly consent and keeps source feedback',()=>{
  const f=weekly();f.tab().respond('reset coaching for goal 1');
  assert.doesNotMatch(f.dates(),/too big/);
  assert.match(f.review(),/enable weekly/);
  assert.match(f.review(2),/Goal 2/);
  assert.match(f.ask('review due feedback for step 1 of goal 1'),/too big/);
});
test('a switch to another goal replaces all active weekly evidence',()=>{
  const f=weekly();f.review(2);
  for(const q of ['show follow-through dates','show reconsideration outcomes','inspect follow-through 2026-12-06']){
    assert.doesNotMatch(f.ask(q),/too big|Read chapter|review due feedback for step 1/);
  }
});
test('crossing local Monday retires Sunday details before the two-minute timeout',()=>{
  const f=weekly();f.tick(21000);
  assert.match(f.dates(),/fresh weekly/);
  assert.match(f.review(),/2026-12-07 through 2026-12-07/);
  assert.doesNotMatch(f.dates(),/too big|2026-12-06/);
  f.review(1,' last week');assert.match(f.dates(),/too big/);
});
test('a clock rollback invalidates the view even after an inspection',()=>{
  const f=weekly();f.tick(9000);
  assert.match(f.ask('please inspect follow-through 2026-12-06?'),/too big/);
  f.tick(-10000);assert.match(f.dates(),/fresh weekly/);
});
