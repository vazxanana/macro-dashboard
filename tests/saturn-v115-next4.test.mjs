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
const compare='compare check-in responses for mistake 1',details='show response evidence 1',alt='preview short alternative 1',go='try short alternative';
function add(f,day,result,s='I am tired'){
 f.at(day);assert.match(f.private('situation now: '+s),invited);f.private(later);assert.match(f.private(ok),/saved for/);
 if(result){f.private(read);f.private('report check-in '+result);assert.match(f.private(ok),/Self-report saved/);}
}
function two(label='Rushing'){
 const f=logged();add(f,4,'used helped keep');
 f.report(5,'I am late',label);f.report(6,'I am late',label);const view='review trigger for mistake 3';
 f.private(view);f.private('choose trigger response Check the time');f.private(approve);f.private(view);f.private(attempt);
 f.private('report trigger rehearsal easy');f.private(approve);
 add(f,7,'used worse change','I am late');add(f,8,'used worse change','I am late');return f;
}
const question="What mistakes do I make when I'm tired?",plan='What was my plan?',help='Did that help?',cause='Why do I keep rushing?';
const edit='correct that situation to I am hungry',erase='forget that situation',all='all matching dates',yes='confirm situation edit',no='cancel situation edit',first='only 2026-12-01',last='only the latest date';
function draft(f=logged(),command=edit){f.private(question);assert.match(f.private(command),/Which dates/);return f;}
test('requires prior private question even with an exact date',()=>{
 const f=logged(),before=f.snapshot();assert.match(f.private(erase+' on 2026-12-02'),/No current/);f.private(yes);assert.equal(f.snapshot(),before);
});
test('ambiguous situation needs selection and restated edit',()=>{
 const f=two();f.private(cause);assert.match(f.private(erase),/Choose one/);assert.match(f.private('the second one'),/tired/i);assert.match(f.private(edit),/12-02, 2026-12-01/);
});
test('multiple dates require scope before confirmation',()=>{
 const f=draft(),before=f.snapshot();assert.match(f.private(yes),/Preview a specific/);assert.equal(f.snapshot(),before);
});
test('exact date preview keeps untouched plan but explains lost eligibility',()=>{
 const f=logged();f.private(question);const before=f.snapshot(),msg=f.private('correct that situation on 2026-12-01 to I am hungry');
 assert.match(msg,/I am hungry.*\nChange only #1.*12-01.*\nKeep original situation on 2026-12-02.*\n.*loses eligibility/);assert.equal(f.snapshot(),before);
 f.private(yes);f.reload();assert.match(f.review(1),/hungry/);assert.match(f.review(2),/tired/i);assert.match(f.private(read),/used helped/);
});
test('latest date previews linked action reports counterexamples and check-in status',()=>{
 const f=logged();f.add();draft(f,erase);const msg=f.private(last);
 assert.match(msg,/counterexample links.*12-04/);assert.match(msg,/Read my checklist.*1 rehearsal/);assert.match(msg,/12-03 \(reported\)/);
 f.private(yes);assert.match(f.review(2),/No situation/);assert.match(f.review(1),/tired/i);assert.match(f.private(list),/No visible/);
});
test('unanswered check-in removal clears corresponding recap',()=>{
 const f=saved();f.private('enable pending check-ins');draft(f,erase);assert.match(f.private(all),/unanswered/);f.private(yes);f.at(4);assert.doesNotMatch(f.recap(),/awaiting feedback/);
});
test('forget all matched dates preserves other situations, reports and mistakes',()=>{
 const f=draft(two(),erase);f.private(all);assert.match(f.private(yes),/cleared/);f.reload();
 assert.match(f.review(1),/No situation/);assert.match(f.review(2),/No situation/);
 assert.match(f.private('What worked when I am late?'),/Check the time.*2 clear/);assert.doesNotMatch(f.snapshot(),/Read my checklist/);
});
test('revision retains selected scope and invalidates previous wording',()=>{
 const f=draft();f.private(first);assert.match(f.private('Actually, it was I am distracted'),/distracted.*\nChange only #1/);f.private(yes);assert.match(f.review(1),/distracted/);assert.match(f.review(2),/tired/i);
});
test('unknown date forces reselection and never silently selects latest',()=>{
 const f=draft();assert.match(f.private('only 2026-11-30'),/Which dates/);assert.match(f.private(last),/#2 on 2026-12-02/);
});
test('existing destination warns about regrouping and retains destination action',()=>{
 const f=draft(two(),'change that situation to I am late');assert.match(f.private(all),/joins an existing/);f.private(yes);assert.match(f.private('What worked when I am late?'),/Check the time.*2 clear/);
});
test('single occurrence offers immediate preview but never implicit erasure',()=>{
 const f=logged();f.report(5,'I am late');f.private('What mistakes do I make when I am late?');const before=f.snapshot();assert.match(f.private(erase),/Preview.*\nChange only #3/);f.private(no);f.private(yes);assert.equal(f.snapshot(),before);
});
test('questions, chained commands, sensitive values and unchanged text fail closed',()=>{
 for(const q of [edit+'?',edit+' and delete everything','change that situation to password is abc','change that situation to I AM TIRED']){
 const f=logged();f.private(question);const before=f.snapshot();f.private(q);f.private(yes);assert.equal(f.snapshot(),before);}
});
test('question mark or unrelated turn cancels approval',()=>{
 for(const q of [yes+'?',read,'yes']){const f=draft();f.private(all);const before=f.snapshot();f.ask(q);f.private(yes);assert.equal(f.snapshot(),before);}
});
test('original deadline survives date selection and revision',()=>{
 const f=draft();f.time+=110000;f.private(first);f.time+=10000;assert.match(f.private(yes),/No current/);
});
test('revoked consent or concurrent evidence changes invalidate edit',()=>{
 for(const q of ['pause learning','disable trigger review','hide practice for mistake 1','disable situation check-ins','forget mistakes']){
 const f=draft();f.private(all);f.tab().respond(q);const before=f.snapshot();assert.match(f.private(yes),/No current/);assert.equal(f.snapshot(),before);}
});
test('disabled feedback access blocks linked data disclosure and deletion',()=>{
 const f=logged();f.private('disable situation check-ins');draft(f);const msg=f.private(last);assert.match(msg,/unavailable/);assert.doesNotMatch(msg,/12-03|checklist/i);
});
test('failed storage keeps original evidence and consumes approval',()=>{
 const f=draft();f.private(all);const before=f.snapshot();f.fail=true;assert.match(f.private(yes),/Could not save/);f.fail=false;f.private(yes);assert.equal(f.snapshot(),before);
});
