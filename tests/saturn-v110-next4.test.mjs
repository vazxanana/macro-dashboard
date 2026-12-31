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
 const f=page();f.ask('enable goal coaching');f.ask('my goal is Read');f.ask('my goal is Write');
 f.review=(i=1)=>f.private('review steps for goal '+i);
 f.confirm=(i=1)=>f.private('confirm step change for goal '+i);
 f.edit=(q,i=1)=>{assert.match(f.private(q),/confirm step change/);assert.match(f.confirm(i),/saved/)};
 f.add=(name='Read one page',i=1)=>f.edit('add step for goal '+i+' '+name,i);
 f.enable=()=>f.private('enable step reminders for goal 1');
 return f;
}
const scope=' for step 1 of goal 1';
const enable='enable focus window for goal 1',confirm='confirm focus observation for goal 1',review='review focus window for goal 1',show='show focus observations for goal 1';
function setup(){
 const f=ready();assert.match(f.private(enable),/enabled/);
 f.record=(d,h,state='focused',goal=1)=>{
  f.at(d,h);assert.match(f.private(state+' now for goal '+goal),/confirm focus observation/);
  assert.match(f.private('confirm focus observation for goal '+goal),/saved/);
 };
 f.compare=(a,b)=>{for(let i=0;i<a.length;i++){
  f.record(i+1,9,a[i]?'focused':'distracted');f.record(i+1,14,b[i]?'focused':'distracted');
 }};
 return f;
}
const pair='compare focus blocks 08:00 and 12:00 for goal 1',plan='try step 1 for 10 minutes in the first block tomorrow',apply='confirm focus trial for goal 1',trial='review focus trial for goal 1';
function observed(){
 const f=setup();f.add('Read one page');f.compare([1,1,0],[0,1,0]);
 f.pick=(s=plan)=>{f.private(pair);return f.private(s)};
 f.save=()=>{assert.match(f.pick(),/Preview/);assert.match(f.private(apply),/saved/)};
 return f;
}
test('two selected blocks compare shared dates separately from exclusive samples',()=>{
 const f=observed();f.record(4,9,'distracted');f.record(5,14,'focused');
 const before=f.snapshot();assert.match(f.private(pair),/2\/4 overall.*2\/3 on shared dates.*12-04[\s\S]*2\/4 overall.*1\/3 on shared dates.*12-05[\s\S]*Consider 08:00/);
 assert.equal(f.snapshot(),before);
});
test('drilldown preserves timestamp and marks unmatched dates',()=>{
 const f=observed();f.record(4,9);f.private(pair);
 assert.match(f.private('show paired focus evidence'),/12-01 09:00 • focused • paired[\s\S]*12-04 09:00 • focused • single block/);
});
test('disjoint evidence cannot imply a better block',()=>{
 const f=setup();for(let i=1;i<=6;i++)f.record(i,i<4?9:13,i<4?'focused':'distracted');
 assert.match(f.private(pair),/Shared dates • none.*\nToo few/);
});
test('tie and no majority leave the choice open',()=>{
 const a=setup();a.compare([1,1,0],[1,0,1]);assert.match(a.private(pair),/Equal focused/);
 const b=setup();b.compare([0,1,0],[0,0,0]);assert.match(b.private(pair),/Neither block/);
});
test('invalid or duplicate starts and unobserved choices rejected',()=>{
 const f=observed();for(const s of ['08:00','13:00'])assert.match(f.private(pair.replace('12:00',s)),/distinct local/);
 f.private(pair.replace('08:00','04:00'));assert.match(f.private(plan),/No confirmed observation/);
});
test('trial requires comparison and separate confirmation, cancellation writes nothing',()=>{
 const f=observed(),before=f.snapshot();assert.match(f.private(plan),/Compare two/);f.pick();f.private('cancel focus trial');f.private(apply);
 assert.equal(f.snapshot(),before);
});
test('user can choose the lower share without modifying observations, progress or tasks',()=>{
 const f=observed(),evidence=f.private(show);assert.match(f.pick(plan.replace('first','second')),/12:00–16:00/);
 f.private(apply);f.reload();assert.match(f.private(trial),/2026-12-04.*12:00–16:00.*Read one page/);
 assert.equal(f.private(show),evidence);assert.equal(f.private('show daily plan'),'None yet.');assert.doesNotMatch(f.ask('what goals did i work on today'),/Read/);
});
test('short duration and open step required',()=>{
 const f=observed();for(const m of ['0','26'])assert.match(f.pick(plan.replace('10',m)),/1–25/);
 f.edit('finish step 1 for goal 1');assert.match(f.pick(),/available open/);
});
test('past block rejected and remaining time checked again before saving',()=>{
 const f=observed();assert.match(f.pick(plan.replace('tomorrow','today')),/too little/);
 f.at(3,15);f.time+=50*60000;assert.match(f.pick(plan.replace('first','second').replace('tomorrow','today')),/Preview/);
 f.time+=60000;assert.match(f.private(apply),/no longer available/);
});
test('expiry and wrong goal approvals cannot commit a trial',()=>{
 for(const mode of ['timeout','wrong','question','reload']){
  const f=observed();f.pick();const before=f.snapshot();
  if(mode==='timeout')f.time+=120000;if(mode==='reload')f.reload();
  f.private(mode==='wrong'?apply.replace('1','2'):mode==='question'?apply+'?':apply);assert.equal(f.snapshot(),before);
 }
});
test('changed observations or step invalidate a preview',()=>{
 for(const mode of ['observation','step']){
  const f=observed();f.pick();const t=f.tab();
  if(mode==='step'){t.respond('revise step 1 for goal 1 to New title');t.respond('confirm step change for goal 1')}
  else{t.respond('remove focus observation 2026-12-01 09:00 for goal 1');t.respond(confirm)}
  assert.match(f.private(apply),/No current/);
 }
});
test('duplicate trial blocked and replacement needs approval',()=>{
 const f=observed();f.save();assert.match(f.pick(),/already saved/);
 assert.match(f.pick(plan.replace('first','second')),/Replace/);f.private('cancel focus trial');assert.match(f.private(trial),/08:00–12:00/);
});
test('passed trial remains unknown without creating a report',()=>{
 const f=observed();f.save();const evidence=f.private(show);f.at(5);assert.match(f.private(trial),/Outcome unknown/);assert.equal(f.private(show),evidence);
});
test('quiet, skip and disabled learning hide both evidence and plan',()=>{
 for(const q of ['skip focus window for goal 1 today','hide personal greeting','disable focus window for goal 1','pause learning','pause coaching for goal 1']){
  const f=observed();f.save();f.private(q);assert.doesNotMatch(f.private(pair),/12-01|shared dates/);assert.doesNotMatch(f.private(trial),/Read one page/);
 }
});
test('trial-only clearing requires approval and preserves evidence',()=>{
 const f=observed();f.save();const before=f.snapshot(),cmd='clear focus trial for goal 1';f.private(cmd);assert.equal(f.snapshot(),before);
 f.private('confirm '+cmd);assert.match(f.private(trial),/No saved/);assert.match(f.private(pair),/2\/3/);
});
test('changed checklist cannot silently repoint saved intention',()=>{
 const f=observed();f.save();f.edit('revise step 1 for goal 1 to Another task');
 assert.match(f.private(trial),/Step changed or unavailable/);
});
test('failed trial save leaves evidence and prior trial intact',()=>{
 const f=observed();f.save();const before=f.snapshot();f.pick(plan.replace('first','second'));f.fail=true;
 assert.match(f.private(apply),/Could not save/);f.fail=false;assert.equal(f.snapshot(),before);assert.match(f.private(trial),/08:00–12:00/);
});
test('clearing the focus window also removes trial and timestamps',()=>{
 const f=observed();f.save();f.private('clear focus window for goal 1');f.private('confirm focus clear for goal 1');f.private(enable);
 assert.match(f.private(trial),/No saved/);assert.doesNotMatch(f.private(show),/12-01/);
});
