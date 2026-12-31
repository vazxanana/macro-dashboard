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
test('saving requires a live invitation and separate consent',()=>{
 const f=live();assert.match(f.private(later),/No current/);f.private(now);const before=f.snapshot();
 f.private(later);f.private(cancel);f.private(ok);assert.equal(f.snapshot(),before);
});
test('confirmed date survives reload without assuming use or scheduling a reminder',()=>{
 const f=saved();f.reload();f.at(5);assert.match(f.private(list),/2026-12-03 • awaiting report/);
 assert.match(f.private(read),/Read my checklist.*\nNo report yet/);assert.doesNotMatch(f.recap()?.text||'',/check-in|checklist/i);
});
test('later outcome records both dates separately and leaves evidence intact',()=>{
 const f=saved(),index=f.index(),reports=f.reports();f.at(5);f.private(read);const before=f.snapshot();f.private(use);assert.equal(f.snapshot(),before);
 f.private(ok);f.reload();assert.match(f.private(read),/2026-12-03.*\nSelf-report on 2026-12-05 • used helped • keep/);
 assert.equal(f.index(),index);assert.equal(f.reports(),reports);
});
test('non-use is not counted as failed, helpful or attempted',()=>{
 const f=logged('report check-in not used undecided');assert.match(f.private(read),/0 reported uses • 0 felt helpful • 1 reported non-uses/);
});
test('new reports cannot overwrite, explicit correction previews previous outcome and can be cancelled',()=>{
 const f=logged();f.private(read);const before=f.snapshot();assert.match(f.private('report check-in used worse change'),/correct check-in/);
 f.private(read);assert.match(f.private('correct check-in used worse change'),/Replace “used helped • keep”/);f.private(cancel);assert.equal(f.snapshot(),before);
});
test('confirmed correction replaces one report without double counting',()=>{
 const f=logged();f.at(5);f.private(read);f.private('correct check-in used unsure undecided');f.private(ok);
 assert.match(f.private(read),/2026-12-05 • used unsure • undecided.*\nThis response • 1 reported uses • 0 felt helpful/);
});
test('a keep decision prevents implicit replacement',()=>{
 const f=logged();f.private(read);assert.match(f.private(revise),/First confirm/);assert.match(f.private(read),/Read my checklist/);
});
test('change preference opens a separate destructive preview and honors cancellation',()=>{
 const f=logged('report check-in used no change change');assert.match(f.private(read),/preview a replacement/);
 assert.match(f.private(revise),/Pause first.*erases.*saved check-ins/);f.private('cancel trigger rehearsal');assert.match(f.private(read),/Read my checklist/);
});
test('approved replacement clears stale follow-ups and old rehearsal evidence',()=>{
 const f=logged('report check-in used worse change');f.private(read);f.private(revise);assert.match(f.private(approve),/response saved/);
 assert.match(f.private(list),/No visible/);assert.match(f.private(now),silent);
});
test('date selection and selective erasure preserve a different follow-up',()=>{
 const f=logged();f.private(now);f.private(later);f.private(ok);assert.match(f.private(list),/12-04 • awaiting report\n2026-12-03 • reported/);
 f.private(read+' 2026-12-03');f.private('forget saved check-in');assert.match(f.private(ok),/erased/);
 assert.doesNotMatch(f.private(list),/12-03/);assert.match(f.private(read),/12-04/);
});
test('later rehearsal reports and clearing rehearsal feedback preserve real-world self-reports',()=>{
 const f=logged();f.rate('easy');f.view();f.private('clear trigger rehearsal reports');f.private(approve);assert.match(f.private(read),/used helped/);
});
test('saved entries expire with the anchor date',()=>{
 const f=saved();f.at(31);assert.match(f.private(list),/12-03/);f.at(32);assert.match(f.private(list),/No visible/);
});
test('hidden or paused practice and disabled check-ins conceal private reports',()=>{
 for(const q of ['hide practice for mistake 1','skip practice today','pause learning','disable situation check-ins','skip situation check-ins today']){
 const f=logged();f.ask(q);assert.doesNotMatch(f.private(read),/checklist|helped|tired/i,q);}
});
test('stale, interrupted and cross-tab revoked approvals cannot save a report',()=>{
 for(const fn of [f=>f.time+=120000,f=>f.private(list),f=>f.tab().respond('disable situation check-ins'),f=>f.at(4)]){
 const f=saved();f.private(read);f.private(use);fn(f);const before=f.snapshot();f.private(ok);assert.equal(f.snapshot(),before);}
});
test('invalid outcome, question and failed writes leave check-in pending',()=>{
 const f=saved();for(const q of ['report check-in used my password',use+'?']){f.private(read);f.private(q);f.private(ok);assert.match(f.private(list),/awaiting report/);}
 f.private(read);f.private(use);f.fail=true;assert.match(f.private(ok),/Could not save/);assert.match(f.private(list),/awaiting report/);
});
test('forgetting check-ins removes all private reports but retains rehearsal',()=>{
 const f=logged();f.private('forget situation check-ins');assert.doesNotMatch(f.snapshot(),/checkInReports|used helped/);assert.match(f.reports(),/1 hard/);
});
