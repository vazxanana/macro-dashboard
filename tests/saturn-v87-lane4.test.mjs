import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

const watch='enable mistake reminders for goal 1',explain='explain mistake reminders for goal 1',review='review learning reminder';
const hint=/private learning reminder/i;
function page(){
 const data=new Map(),f={time:new Date(2026,11,1,12).getTime()};
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>{if(f.fail)throw Error('full');data.set(k,v)},removeItem:k=>data.delete(k)});
 let brain;
 f.reload=()=>{brain=T.brain('member',store,store,()=>f.time)};f.reload();
 f.at=(day,hour=12)=>{f.time=new Date(2026,11,day,hour).getTime()};
 f.ask=q=>brain.respond(q)?.text;
 f.private=q=>{const r=brain.respond(q);assert.equal(r?.private,true,q);return r.text};
 f.recap=()=>brain.recap(true);
 let n=0;
 f.log=(day,goal=1,label='Rush')=>{
  f.at(day);assert.match(f.ask('log mistake '+label),/Logged/);n++;
  if(goal){f.ask('preview link mistake '+n+' to goal '+goal);assert.match(f.ask('apply mistake link'),/Saved/)}
 };
 for(const q of ['learn my habits','enable goal coaching','enable mistake goal links','enable mistake practice','enable learning reminders','my goal is Review notes','my goal is Track ideas'])f.ask(q);
 return f;
}
function ready(){
 const f=page();f.log(10);f.log(15,1,'RUSH');f.at(16);assert.match(f.private(watch),/enabled/);return f;
}
const suffix=' prevention follow ups for goal 1',enable='enable'+suffix,report='review'+suffix;
function plan(opt=true){
 const f=ready();f.private('preview prevention for mistake 2 and goal 1');
 f.private('set prevention response to Read one checklist');assert.match(f.private('accept prevention plan'),/accepted/);
 if(opt)assert.match(f.private(enable),/enabled/);
 return f;
}
test('opt-in is separate from acceptance and requires a watch',()=>{
 const f=plan(false);assert.match(f.private(report),/off/);
 f.private('forget mistake reminders for goal 1');assert.match(f.private(enable),/Enable shared/);
});
test('only a private invitation after the start day and no repetition without reports',()=>{
 const f=plan();assert.doesNotMatch(f.recap(),hint);f.at(17);
 assert.match(f.ask('preview session recap'),hint);const msg=f.recap();assert.match(msg,hint);assert.doesNotMatch(msg,/checklist|Rush/);
 assert.match(f.private(review),/no reports yet.*[\s\S]*Read one checklist[\s\S]*Missing reports/);
 f.reload();f.at(20);assert.doesNotMatch(f.recap(),hint);
});
test('a later report and three-day spacing are both required',()=>{
 const f=plan();f.at(17);assert.match(f.recap(),hint);f.at(18);f.private('prevention goal 1 missed');
 f.at(19);assert.doesNotMatch(f.recap(),hint);f.at(20);assert.match(f.recap(),hint);
 assert.match(f.private(review),/Missed • 2026-12-18[\s\S]*review setbacks for goal 1/);
});
test('explicit progress preview, approval and undo stay independent of outcome',()=>{
 const f=plan();f.private('prevention goal 1 applied');f.at(17);f.recap();
 const s=f.private(review);assert.match(s,/0 applied dates also have progress/);
 const cmd=s.match(/“(preview evidence edit [^”]+)”/)[1];
 assert.match(f.private(cmd),/apply evidence edit/);assert.match(f.private(report),/0 applied dates/);
 f.private('apply evidence edit');assert.match(f.private(report),/1 applied date also has/);
 f.private('undo evidence edit');assert.match(f.private(report),/Applied 1[\s\S]*0 applied dates/);
});
test('cycle closes once, with separate no-opportunity dates and no new check-in request',()=>{
 const f=plan();f.private('prevention goal 1 not needed');f.at(23);assert.match(f.recap(),hint);
 const s=f.private(review);assert.match(s,/final review[\s\S]*Not needed • 2026-12-16[\s\S]*through today • 6/);
 assert.doesNotMatch(s,/prevention goal 1 applied/);f.reload();f.at(26);assert.doesNotMatch(f.recap(),hint);
});
test('quiet controls, privacy and existing reports suppress invitations',()=>{
 for(const q of ['pause'+suffix,'pause learning','hide practice for mistake 1','skip practice today','pause coaching for goal 1','pause mistake reminders for goal 1','set learning reminders to recall','worked on goal 1','prevention goal 1 missed']){
  const f=plan();f.at(17);f.ask(q);assert.doesNotMatch(f.recap(),hint,q);
 }
});
test('changing the outcome invalidates a live review',()=>{
 const f=plan();f.private('prevention goal 1 applied');f.at(17);f.recap();
 f.private('correct prevention goal 1 on 2026-12-16 to missed');
 assert.doesNotMatch(f.private(review),/checklist/);assert.match(f.private(report),/Missed • 2026-12-16/);
});
test('forgetting follow-ups or watch retains reports and removes opt-in',()=>{
 for(const q of ['forget'+suffix,'forget mistake reminders for goal 1']){
  const f=plan();f.private('prevention goal 1 applied');f.private(q);f.reload();
  assert.match(f.private(report),/Applied 1[\s\S]*off/);
 }
});
test('failed save consumes no invitation',()=>{
 const f=plan();f.at(17);f.fail=true;assert.doesNotMatch(f.recap(),hint);f.fail=false;assert.match(f.recap(),hint);
});
test('clearing links suppresses automatic follow-up and a replacement plan needs fresh consent',()=>{
 const f=plan();f.private('forget linked mistakes for goal 1');f.at(17);assert.doesNotMatch(f.recap(),hint);
 const g=plan();g.private('preview prevention for mistake 2 and goal 1');g.private('accept prevention plan');
 assert.match(g.private(report),/Follow-ups • off/);
});
test('paused follow-ups can resume and final reviews expire after seven days',()=>{
 const f=plan();f.private('pause'+suffix);f.at(17);assert.doesNotMatch(f.recap(),hint);
 f.private('resume'+suffix);assert.match(f.recap(),hint);f.at(30);assert.doesNotMatch(f.recap(),hint);
 assert.match(f.private(report),/Cycle ended/);
});
