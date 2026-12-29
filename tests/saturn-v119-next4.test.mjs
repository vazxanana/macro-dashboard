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
const request='How can I prevent rushing for goal 1?',refer='Can we prevent that for goal 1?',approveGoal='confirm goal prevention plan',inspect='What is my prevention plan for goal 1?',remove='forget that goal prevention plan',forget='confirm forgetting goal prevention plan',adjust='change that goal response to Read the checklist';
function goals(f=setup()){
 for(const q of ['enable goal coaching','enable mistake goal links','my goal is Review notes','my goal is Write ideas'])f.ask(q);
 return f;
}
function accepted(){
 const f=goals();assert.match(f.private(request),/New links proposed/);assert.match(f.private(approveGoal),/Plan saved/);return f;
}
const feedback='How did my prevention plan go for goal 1?',suggest='What should I change?',step='Try one short pause instead',aim='Aim for 2 days instead',save='confirm feedback adjustment';
const invite='follow up on that plan',consent='confirm plan follow-through';
const named='How am I doing with Review notes?',other='What about Write ideas?',back='Go back to the previous goal',whyPlan='Did that help?',hide='Leave 2026-12-03 out',restore='Put 2026-12-03 back';
const nextStep='What should I do next?',pick='preview step 1',block='What could get in the way?',add='confirm checklist addition',stop='cancel checklist addition';
function steps(){
 const f=accepted();
 f.edit=(q,i=1)=>{assert.match(f.private(q),/confirm step change/);f.private('confirm step change for goal '+i)};
 f.addStep=(s,i=1)=>f.edit('add step for goal '+i+' '+s,i);
 f.addStep('Read notes');f.addStep('Read summary');
 const scope=' for step 1 of goal 1';
 f.modify=(op,value='')=>{assert.match(f.private(op+scope+(value?' '+value:'')),/confirm blocker change/);f.private('confirm blocker change'+scope)};
 f.block=(n,reason='Too noisy')=>{f.at(n);f.modify('log blocker',reason)};
 f.start=()=>{f.private(named);return f.private(nextStep)};
 return f;
}
function blocked(){
 const f=steps();f.modify('enable blocker reflections');f.block(4);f.modify('save recovery','Go upstairs');f.block(5);return f;
}
const short='Make that step smaller',approve='confirm short attempt',undo='undo short attempt',total='how much work is left';
function trial(n){
 const f=blocked();
 if(n!==undefined){f.ask('plan today Read notes');if(n)f.ask('estimate task 1 at '+n+' minutes');}
 f.start();f.private(pick);return f;
}
const scope=' short feedback for step 1 of goal 1',enableF='enable'+scope,historyF='review'+scope,confirmF='confirm short feedback',natural='I tried 3 minutes and it helped';
function enabled(){
 const f=blocked();assert.match(f.private(enableF),/enabled/);
 f.plan=n=>{f.at(n);f.start();f.private(pick);return f.private(short)};
 f.try=(n,r=natural)=>{f.plan(n);assert.match(f.private(approve),/Added/);if(r){assert.match(f.private(r),/Preview/);assert.match(f.private(confirmF),/saved/);}};
 f.reviewF=()=>f.private(historyF);return f;
}
function learned(){const f=enabled();f.try(5);f.try(6);return f;}
const begin='plan my goals in 15 minutes',learn='use learned short attempts',full='use full steps only',commit='confirm checklist day',reverse='undo checklist day',first='put goal 1 first in this plan';
function multi(){
 const f=learned();f.at(7);f.addStep('Write outline',2);f.ask('my goal is Organize');f.addStep('File pages',3);
 f.ask('set deadline for goal 2 2026-12-08');
 f.previewDay=()=>{f.private(begin);for(const [i,n] of [[1,13],[2,7],[3,5]])f.private('estimate goal '+i+' at '+n+' minutes');return f.private('show checklist day')};
 return f;
}
const skip='skip goals 2 and 3 today',lock='lock goal 1',both='must do goals 1, 2',show='show checklist day',why='Why was goal 1 left out?',revertPlan='undo last plan adjustment';
function planDay(){const f=multi();f.previewDay();return f;}
test('short exclusions rebalance the plan and restore individual entries',()=>{
 const f=planDay(),before=f.snapshot();const msg=f.private(skip);assert.match(msg,/Fits • Goal 1/);assert.equal(msg.match(/Excluded for today/g).length,2);
 assert.match(f.private('restore goal 2'),/Fits • Goal 2/);assert.equal(f.snapshot(),before);
});
test('invalid list cannot partially exclude or approve unseen edits',()=>{
 const f=planDay();assert.match(f.private('exclude goals 2, 9'),/visible goal numbers/);assert.match(f.private(commit),/Review the unchanged/);assert.match(f.private(show),/Fits • Goal 2/);
});
test('duplicate numbers normalized and exclusions temporary',()=>{
 const f=planDay();const msg=f.private('leave out goals 1, 1 and 3');assert.equal(msg.match(/Excluded for today/g).length,2);
 f.private('cancel checklist day');assert.doesNotMatch(f.previewDay(),/Excluded/);
});
test('must-do reserves full duration even with learned attempts enabled',()=>{
 const f=planDay();f.private(learn);const msg=f.private(lock);assert.match(msg,/Fits • Goal 1.*13 min full step/);assert.doesNotMatch(msg,/short attempt instead/);
 assert.match(f.private('unlock goal 1'),/3 min short attempt/);
});
test('locked task cannot quietly change its identity, budget or exclusion',()=>{
 const f=planDay();f.private(lock);for(const q of ['use step 2 for goal 1 today','estimate goal 1 at 5 minutes','skip goal 1 today'])assert.match(f.private(q),/Unlock/);
 assert.match(f.private(show),/Read notes • 13 min full/);
});
test('excluded goal needs explicit restoration before a priority or lock',()=>{
 const f=planDay();f.private('skip goal 1');assert.match(f.private(lock),/Restore excluded/);assert.match(f.private(first),/Restore/);
});
test('overcommitted locks identify exact shortage and prevent partial writes',()=>{
 const f=planDay(),before=f.snapshot();assert.match(f.private(both),/need 20 min.*Add 5 min/);assert.match(f.private(commit),/Cannot confirm/);assert.equal(f.snapshot(),before);
 assert.match(f.private('I now have 20 minutes'),/Fits • Goal 2.*\nFits • Goal 1/);
});
test('locks missing an estimate can be undone before pricing',()=>{
 const f=multi();f.private(begin);assert.match(f.private(lock),/Missing full estimates/);assert.match(f.private(revertPlan),/Estimate needed/);
});
test('locked duplicate titles cannot create duplicate bookings',()=>{
 const f=planDay();f.addStep('Write outline',3);f.previewDay();f.private('use step 2 for goal 3 today');f.private('estimate goal 3 at 5 minutes');assert.match(f.private('lock goals 2 and 3'),/same task/);
});
test('locked daily duplicate is refused with remedy',()=>{
 const f=multi();f.ask('plan today Read notes');f.previewDay();assert.match(f.private(lock),/already on today.*Unlock/);
});
test('must-do conflicts account for a full daily list',()=>{
 const f=multi();for(let i=0;i<9;i++){f.ask('plan today Item '+i);f.ask('estimate task '+(i+1)+' at 1 minute');}
 f.previewDay();f.private('I now have 60 minutes');assert.match(f.private(both),/Need 1 more daily task slot/);
});
test('why explains shortfall and reversible unlocked displacement',()=>{
 const f=planDay(),before=f.snapshot();assert.match(f.private(why),/Needs 10 more min.*\nSmallest available step • 13 min.*3 min.*\n.*skip goals 2, 3/);assert.equal(f.snapshot(),before);
});
test('locked work is not offered for displacement',()=>{
 const f=planDay();f.private('lock goal 2');assert.match(f.private(why),/protected by must-do/);
});
test('exclusion explanation directs restoration and rejects a false premise',()=>{
 const f=planDay();f.private('skip goal 1');assert.match(f.private(why),/restore goal 1/);assert.match(f.private("Why didn't goal 2 fit?"),/already included/);
});
test('relative reduction identifies dropped steps and undo restores prior coverage',()=>{
 const f=planDay();assert.match(f.private('I lost 5 minutes'),/10 min total[\s\S]*Goal 3 now waits/);assert.match(f.private(revertPlan),/15 min total[\s\S]*Goal 3 now fits/);
});
test('new smaller budget explains full to learned transition without dropping goals',()=>{
 const f=planDay();f.private(learn);f.private('I now have 25 minutes');assert.match(f.private('I only have 15 minutes left'),/Goal 1 • 13 → 3 min/);
});
test('invalid reduction leaves original time, remaining edits include pending work',()=>{
 const f=multi();f.ask('plan today Existing');f.ask('estimate task 1 at 3 minutes');f.previewDay();assert.match(f.private('15 minutes less'),/positive budget/);
 assert.match(f.private('cut 5 minutes'),/10 min total • 3 min pending/);
});
test('confirm and undo match constrained preview and preserve all goal progress',()=>{
 const f=planDay();f.private('lock goal 3');f.private('skip goal 2');assert.match(f.private(commit),/Added 1 task/);assert.match(f.private(reverse),/Removed only/);
 assert.match(f.ask('daily progress'),/0 of 0/);assert.match(f.ask('progress for goal 3'),/No days logged/);
});
test('global coaching skip stays available during an active checklist preview',()=>{
 const f=planDay();f.ask('skip goal coaching today');assert.match(f.private(begin),/quiet/);
});
