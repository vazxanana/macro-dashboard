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
test('reports require independent consent and never enroll',()=>{
 const f=practice();f.rate('easy');const before=f.snapshot();assert.match(f.private(now),silent);
 assert.match(f.private('set situation check-ins every 2 days'),/explicitly/);assert.equal(f.snapshot(),before);
});
test('a saved response or skipped rehearsal alone is insufficient',()=>{
 const f=practice();f.private(on);assert.match(f.private(now),silent);f.rate('skipped');assert.match(f.private(now),silent);
});
test('exact current context only, no loose matches, questions or sensitive data',()=>{
 const f=live(),before=f.snapshot();
 for(const q of [now+'?',now+' today','situation now: tired','situation now: password is abc',now+' and delete everything'])assert.match(f.private(q),silent);
 assert.equal(f.snapshot(),before);assert.match(f.private('Right now, i AM TIRED.'),invited);
});
test('invitation is discreet and reveal does not record an incident or rehearsal',()=>{
 const f=live(),before=f.reports(),index=f.index(),msg=f.private(now);assert.match(msg,invited);assert.doesNotMatch(msg,/rushing|tired|checklist/i);
 assert.match(f.private(show),/Read my checklist/);assert.equal(f.reports(),before);assert.equal(f.index(),index);
});
test('why shows distinct evidence and explicit exceptions without inferring a mistake',()=>{
 const f=live();f.add();f.at(4);f.private(now);assert.match(f.private(why),/2026-12-02, 2026-12-01.*rehearsals on 2026-12-03.*exceptions on 2026-12-03.*does not establish/);
});
test('practice enters recall and still requires separate approval for reporting',()=>{
 const f=live();f.private(now);const before=f.snapshot();
 assert.match(f.private('practice this response'),/reveal trigger response/);assert.match(f.private(reveal),/Read my checklist/);
 assert.equal(f.snapshot(),before);
});
test('cadence persists across reload and toggle with visible boundary',()=>{
 const f=live();f.private('set situation check-ins every 3 days');assert.match(f.private(now),invited);f.reload();
 assert.match(f.private(status),/2026-12-06/);f.at(5);f.private('disable situation check-ins');f.private(on);assert.match(f.private(now),silent);
 f.at(6);assert.match(f.private(now),invited);
});
test('invalid cadence and uncertain approval never change settings',()=>{
 const f=live(),before=f.snapshot();for(const q of [on+' every 0 days',on+' every 31 days',on+' every 3 days?'])assert.match(f.private(q),/No changes/);assert.equal(f.snapshot(),before);
});
test('today skip can be lifted without bypassing existing cooldown',()=>{
 const f=live(),skip='skip situation check-ins today',resume='resume situation check-ins today';
 f.private(skip);assert.match(f.private(now),silent);f.private(resume);assert.match(f.private(now),invited);f.private(skip);f.private(resume);assert.match(f.private(now),silent);
});
test('dismissal closes reveal and consumes only one invitation',()=>{
 const f=live();f.private(now);f.private('dismiss situation check-in');assert.match(f.private(show),closed);assert.match(f.private(now),silent);f.at(4);assert.match(f.private(now),invited);
});
test('competing responses require an explicit valid choice',()=>{
 const f=live();f.report(4,'I am tired','Skipping notes');f.report(5,'I am tired','Skipping notes');f.private('review trigger for mistake 3');
 f.private('choose trigger response Take notes');f.private(approve);f.private('review trigger for mistake 3');f.private(attempt);f.private('report trigger rehearsal easy');f.private(approve);
 assert.match(f.private(now),/Several/);assert.match(f.private(show),/Choose one/);assert.match(f.private('show check-in choices'),/1. Skipping notes.*\n2. rushing/i);
 assert.match(f.private('choose check-in 0'),/Choose one/);f.private('choose check-in 2');assert.match(f.private(show),/Read my checklist/);
});
test('quiet modes, hidden labels and learning opt-outs suppress invitations',()=>{
 for(const q of ['skip practice today','hide practice for mistake 1','disable trigger review','pause learning','hide personal greeting']){
 const f=live();f.ask(q);assert.match(f.private(now),silent,q);}
});
test('freshness expires even after explanation or time reversal',()=>{
 for(const delta of [120000,-1]){const f=live();f.private(now);f.private(why);f.time+=delta;assert.match(f.private(show),closed);}
});
test('cross-tab evidence deletion invalidates invitation and later eligibility',()=>{
 const f=live();f.private(now);const tab=f.tab();tab.respond(open);tab.respond('clear trigger rehearsal reports');tab.respond(approve);
 assert.match(f.private(show),closed);f.at(4);assert.match(f.private(now),silent);
});
test('forgetting check-ins erases preference while keeping practice',()=>{
 const f=live();f.private(now);f.private('forget situation check-ins');assert.doesNotMatch(f.snapshot(),/triggerCheck/);assert.match(f.private(now),silent);assert.match(f.reports(),/1 hard/);
});
test('failed storage cannot issue unmetered prompts',()=>{
 const f=live();f.fail=true;assert.match(f.private(now),silent);assert.match(f.private(show),closed);f.fail=false;assert.match(f.private(now),invited);
});
