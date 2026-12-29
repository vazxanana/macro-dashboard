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
const on='enable situation check-ins',now='situation now: I am tired',why='why this check-in',show='show my rehearsed response',status='show situation check-ins';
const invited=/Want a private/,silent=/^No incident/,closed=/No current/;
function live(){
 const f=practice();f.rate('hard');assert.match(f.private(on),/check-ins on/);return f;
}
const later='save check-in for later',ok='confirm check-in change',cancel='cancel check-in change',read='review saved check-in',list='list saved check-ins';
const use='report check-in used helped keep',revise='revise check-in response to Pause first';
function saved(){
 const f=live();f.private(now);assert.match(f.private(later),/until 2027-01-01/);assert.match(f.private(ok),/saved for/);return f;
}
function logged(q=use){
 const f=saved();f.at(4);f.private(read);assert.match(f.private(q),/No plan edit/);assert.match(f.private(ok),/Self-report saved/);return f;
}
const enablePending='enable pending check-ins',off='disable pending check-ins',queue='review pending check-ins',manage='manage pending check-ins';
const pick='choose pending check-in 1',sleep='snooze pending check-in 1 for 2 days',dismiss='dismiss pending check-in 1',restore='restore pending check-in 1';
const hint=/private check-in is awaiting/;
function pending(two=false){
 const f=saved();assert.match(f.private(enablePending),/check-ins on/);f.at(4);
 if(two){f.private(now);f.private(later);assert.match(f.private(ok),/saved for/);f.at(5);}
 return f;
}
test('pending recap needs independent consent and waits past the check-in date',()=>{
 const f=saved();f.at(4);assert.doesNotMatch(f.recap(),hint);assert.match(f.private(queue),/enable pending/);
 const g=saved();g.private(enablePending);assert.doesNotMatch(g.recap(),hint);g.at(4);assert.match(g.recap(),hint);
});
test('preview is repeatable, discreet and does not consume delivery',()=>{
 const f=pending(),before=f.snapshot();assert.match(f.preview(),hint);assert.doesNotMatch(f.preview(),/rushing|checklist|tired|12-03/i);assert.equal(f.snapshot(),before);assert.match(f.recap(),hint);
});
test('delivery is shared across tabs, reloads and days',()=>{
 const f=pending(),tab=f.tab();assert.match(f.recap(),hint);assert.doesNotMatch(tab.recap(true),hint);f.reload();f.at(5);assert.doesNotMatch(f.recap(),hint);
});
test('oldest unanswered entry gets first invitation, at most one a day',()=>{
 const f=pending(true);assert.match(f.recap(),hint);assert.match(f.private(queue),/12-03 • already invited.*\n2. 2026-12-04 • awaiting/);assert.doesNotMatch(f.recap(),hint);f.at(6);assert.match(f.recap(),hint);
});
test('choice opens original reporting flow and removes only confirmed feedback',()=>{
 const f=pending(true);f.private(queue);assert.match(f.private(pick),/12-03.*checklist/);f.private(use);f.private(ok);
 const msg=f.private(queue);assert.match(msg,/12-04/);assert.doesNotMatch(msg,/12-03/);
});
test('reported non-use never remains pending',()=>{
 const f=logged('report check-in not used keep');f.private(enablePending);assert.doesNotMatch(f.recap(),hint);assert.match(f.private(queue),/No pending/);
});
test('individual snooze leaves other entries eligible',()=>{
 const f=pending(true);f.private(queue);assert.match(f.private(sleep),/until 2026-12-07/);assert.doesNotMatch(f.private(queue),/12-03/);assert.match(f.recap(),hint);
 assert.match(f.private(manage),/12-03 • snoozed.*\n2. 2026-12-04 • already invited/);
});
test('explicit snooze allows exactly one later invitation',()=>{
 const f=pending();f.recap();f.private(queue);f.private(sleep);f.at(5);assert.doesNotMatch(f.recap(),hint);f.at(6);assert.match(f.recap(),hint);f.at(7);assert.doesNotMatch(f.recap(),hint);
});
test('dismissal keeps original entry unanswered, restore reopens it',()=>{
 const f=pending();f.private(queue);f.private(dismiss);f.reload();assert.doesNotMatch(f.recap(),hint);assert.match(f.private(read),/No report/);assert.match(f.private(manage),/dismissed/);f.private(restore);assert.match(f.recap(),hint);
});
test('after inactivity only manual review remains',()=>{
 const f=pending();f.at(11);assert.doesNotMatch(f.recap(),hint);assert.match(f.private(queue),/manual review only/);assert.match(f.private(pick),/12-03/);
});
test('snooze cannot exceed the invitation window or expire with source',()=>{
 const f=pending();f.private(queue);const before=f.snapshot();assert.match(f.private('snooze pending check-in 1 for 7 days'),/Nothing changed/);assert.equal(f.snapshot(),before);
});
test('privacy, learning and quiet gates suppress invitation and private dates',()=>{
 for(const q of ['hide personal greeting','pause learning','skip practice today','skip situation check-ins today','hide practice for mistake 1']){
 const f=pending();f.ask(q);assert.doesNotMatch(f.recap(),hint,q);assert.doesNotMatch(f.private(queue),/12-03/,q);}
});
test('revoking and re-enabling in another tab invalidates a prior choice',()=>{
 const f=pending(),tab=f.tab();f.private(queue);tab.respond(off);assert.doesNotMatch(f.preview(),hint);tab.respond(enablePending);assert.match(f.private(dismiss),/fresh list/);assert.match(f.recap(),hint);
});
test('deletion prevents stale numbers targeting a different item',()=>{
 const f=pending(true),tab=f.tab();f.private(queue);tab.respond(read+' 2026-12-03');tab.respond('forget saved check-in');tab.respond(ok);
 assert.match(f.private(dismiss),/fresh list/);assert.match(f.private(queue),/1. 2026-12-04/);
});
test('two-minute timeout rejects late choices',()=>{
 const f=pending();f.private(queue);f.time+=120000;assert.match(f.private(pick),/fresh list/);
});
test('storage failure cannot create repeatable prompts or claim dismissal',()=>{
 const f=pending();f.fail=true;assert.doesNotMatch(f.recap(),hint);f.private(queue);assert.match(f.private(dismiss),/Could not save/);f.fail=false;assert.match(f.recap(),hint);
});
test('turning off situation check-ins also retires recap consent',()=>{
 const f=pending();f.private('disable situation check-ins');f.private(on);assert.doesNotMatch(f.recap(),hint);assert.match(f.private(queue),/enable pending/);
});
test('a recent entry cannot be deferred beyond its older journal source',()=>{
 const f=live();f.at(30);f.private(now);f.private(later);assert.match(f.private(ok),/saved for/);f.private(enablePending);
 f.at(31);assert.match(f.private(queue),/12-30/);assert.match(f.private('snooze pending check-in 1 for 1 day'),/source expires/);
 f.at(32);assert.doesNotMatch(f.recap(),hint);assert.match(f.private(queue),/No pending/);
});
