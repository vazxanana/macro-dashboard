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
test('contractions find saved wording and present dated evidence without recording incidents',()=>{
 const f=logged(),before=f.snapshot();assert.match(f.private(question),/2 distinct matching dates.*12-02, 2026-12-01/);assert.equal(f.snapshot(),before);
});
test('ambiguous mistake clarifies situations and carries causal question through selection',()=>{
 const f=two();assert.match(f.private(cause),/Which.*\n1.*late.*\n2.*tired/i);assert.match(f.private('the second one'),/tired.*does not establish a cause/i);
});
test('situation shared by labels accepts a named clarification and preserves plan intent',()=>{
 const f=logged();f.report(5,'I am tired','Skipping notes');f.report(6,'I am tired','Skipping notes');
 assert.match(f.private('What should I do when I’m tired?'),/Which did you mean/);assert.match(f.private('I meant rushing'),/Read my checklist/);
});
test('ambiguous follow-up never guesses a response',()=>{
 const f=two();f.private(cause);assert.doesNotMatch(f.private(plan),/checklist|Check the time/);assert.match(f.private('I meant when I am late'),/Check the time/);
});
test('previous trigger review supports plan and follow-through questions',()=>{
 const f=logged();f.view();assert.match(f.private('What should I do in that situation?'),/Read my checklist/);assert.match(f.private(help),/1 of 1.*Too little.*\n.*12-03 • used helped/);
});
test('previous check-in supports the situation and dated evidence',()=>{
 const f=logged();f.private(read);assert.match(f.private('What was the previous situation?'),/tired/i);assert.match(f.private('How do you know?'),/12-02, 2026-12-01/);
});
test('current invitation reference stays read-only',()=>{
 const f=live();f.private(now);const before=f.snapshot();assert.match(f.private('How can I prevent that?'),/Read my checklist/);assert.equal(f.snapshot(),before);
});
test('exceptions cite explicit counterexamples',()=>{
 const f=logged();f.add();f.private(question);assert.match(f.private('Were there any exceptions?'),/without this mistake.*12-04.*Silence/);
});
test('other contexts and unspecified entries kept separate',()=>{
 const f=logged();f.report(5,'I am late');f.report(6,'');f.private(question);assert.match(f.private('Did it happen at other times?'),/Other situations.*12-05.*unspecified.*12-06/);
});
test('isolated saved context never promoted to pattern or invented response',()=>{
 const f=logged();f.report(5,'I am late');assert.match(f.private('What should I do when I am late?'),/No visible saved response.*Too little/);
});
test('rehearsal follow-up distinguished from actual use',()=>{
 const f=live();f.private(question);assert.match(f.private('Did I rehearse that?'),/12-03 hard.*cannot establish/);assert.match(f.private(help),/No confirmed use/);
});
test('outcomes separate uncertainty, missing, non-use and contradictory evidence',()=>{
 const f=logged();add(f,5,'not used keep');add(f,6,'used unsure keep');add(f,7);add(f,8,'used worse change');
 assert.match(f.private('What worked when I was very tired?'),/No visible exact/);
 assert.match(f.private("What helped when I'm tired?"),/1 of 2.*Mixed outcomes.*\n.*worse\n.*no report\n.*unsure\n.*not used\n.*helped/);
});
test('disabled check-in consent blocks outcome data independently',()=>{
 const f=logged();f.private('disable situation check-ins');f.private(question);assert.match(f.private(help),/off or quiet/);
});
test('hidden, quiet and learning controls suppress identifying information',()=>{
 for(const q of ['hide practice for mistake 1','pause learning','skip practice today','hide personal greeting','disable trigger review']){
 const f=logged();f.ask(q);assert.doesNotMatch(f.private(question),/tired|rushing|12-03|checklist/i);}
});
test('cross-tab changes and elapsed time invalidate references',()=>{
 for(const fn of [f=>f.time+=120000,f=>f.tab().respond('hide practice for mistake 1'),f=>f.at(5)]){
 const f=logged();f.private(question);fn(f);assert.doesNotMatch(f.private(plan),/tired|rushing|checklist/i);}
});
test('closing a discussion removes the reference and leaves history unchanged',()=>{
 const f=logged(),before=f.snapshot();f.private(question);f.private('close situation discussion');assert.match(f.private('What was that situation?'),/Ask about a saved/);assert.equal(f.snapshot(),before);
});
test('past tense finds present wording only when no exact entry exists',()=>{
 const f=logged();assert.match(f.private('What worked when I was tired?'),/Read my checklist/);
 f.report(6,'I was tired','Skipping notes');
 const msg=f.private('What mistakes did I make when I was tired?');
 assert.match(msg,/Skipping notes/);assert.doesNotMatch(msg,/Rushing|checklist/i);
});
