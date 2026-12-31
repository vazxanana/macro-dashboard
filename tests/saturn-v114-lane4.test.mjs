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
test('compares the same recurring mistake across situations with no winner',()=>{
 const f=two(),before=f.snapshot(),msg=f.private(compare);
 assert.match(msg,/Check the time.*I am late.*2 worse.*Repeatedly reported worse/i);
 assert.match(msg,/Read my checklist.*i am tired.*2 helped.*Repeatedly reported helpful/i);
 assert.match(msg,/cannot establish a winner/);assert.equal(f.snapshot(),before);
});
test('other mistake labels stay outside comparison',()=>{
 const f=two('Forgetting notes');assert.doesNotMatch(f.private(compare),/Check the time/);assert.match(f.private(compare),/Only one saved/);
});
test('simulated practice is not counted',()=>{
 const f=live();assert.match(f.private(compare),/No saved check-ins/);
});
test('missing, non-use and uncertain use are separate and cannot establish repetition',()=>{
 const f=logged();add(f,4,'not used keep');add(f,5,'used unsure undecided');add(f,6);
 assert.match(f.private(compare),/2 uses • 1 helped.*1 unsure • 1 not used • 1 missing.*Too few/);
});
test('dated conflicting reports remain mixed',()=>{
 const f=logged();add(f,4,'used no change change');assert.match(f.private(compare),/Mixed reports/);
 assert.match(f.private(details),/12-04 • used no change • change.*\n2026-12-03 • used helped • keep • reported 2026-12-04/);
});
test('repeated neutral outcomes distinguished from worse',()=>{
 const f=logged('report check-in used no change keep');add(f,4,'used no change change');assert.match(f.private(compare),/2 no change • 0 worse.*No reported benefit/);
});
test('window uses check-in date rather than later reporting date',()=>{
 const f=logged();f.at(10);assert.match(f.private(compare+' over 7 days'),/No saved/);assert.match(f.private(compare+' over 14 days'),/1 helped/);
});
test('correction on cited date updates evidence',()=>{
 const f=logged();f.private(compare);f.private(details);f.private(read+' 2026-12-03');f.private('correct check-in not used keep');f.private(ok);assert.match(f.private(compare),/0 uses.*1 not used/);
});
test('invalid selection offers retry without revealing another action',()=>{
 const f=two();f.private(compare);assert.match(f.private('show response evidence 0'),/Choose a numbered/);assert.match(f.private('show response evidence 2'),/Read my checklist/);
});
test('preview and explicit one-time practice preserve plan and real reports',()=>{
 const f=two(),before=f.snapshot();f.private(compare);assert.match(f.private(alt),/Check the time.*Pause and name/);
 assert.match(f.private(go),/One private rehearsal.*I am late/);assert.match(f.private(go),/fresh comparison/);assert.equal(f.snapshot(),before);
});
test('user can revise alternative before practicing',()=>{
 const f=logged();f.private(compare);f.private(alt);f.private(alt+' as Take a breath');assert.match(f.private(go),/Take a breath/);
});
test('sensitive, duplicate and oversized steps invalidate the pending trial',()=>{
 for(const s of ['password is abc','Read my checklist','a'.repeat(61)]){const f=logged();f.private(compare);f.private(alt);assert.match(f.private(alt+' as '+s),/non-sensitive/);assert.match(f.private(go),/fresh comparison/);}
});
test('closing or timing out prevents stale trial',()=>{
 for(const fn of [f=>f.private('close response comparison'),f=>f.time+=120000]){const f=logged();f.private(compare);f.private(alt);fn(f);assert.match(f.private(go),/fresh comparison/);}
});
test('cross-tab deletion invalidates evidence and approval',()=>{
 const f=logged();f.private(compare);f.private(alt);const tab=f.tab();tab.respond(read);tab.respond('forget saved check-in');tab.respond(ok);assert.match(f.private(go),/fresh comparison/);assert.match(f.private(compare),/No saved/);
});
test('quiet, hidden, disabled and paused controls conceal comparison',()=>{
 for(const q of ['skip situation check-ins today','hide practice for mistake 1','disable situation check-ins','pause learning']){
 const f=logged();f.ask(q);assert.doesNotMatch(f.private(compare),/checklist|helped|tired/i);}
});
