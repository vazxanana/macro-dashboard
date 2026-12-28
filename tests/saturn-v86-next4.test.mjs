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
const preview='preview prevention card 1 for mistake 1',save='save prevention card link',inspect='inspect prevention card link 1';
function card(f,n=1,goal=1){
 f.ask('remember about me Read checklist '+n);
 f.private('preview recall memory '+n+' for goal '+goal+' cue What stops rushing '+n+'?');
 assert.match(f.private('save recall card'),/Card saved/);
}
function setup(){
 const f=ready();card(f);f.private('enable recall invitations');return f;
}
function linked(){
 const f=setup();assert.match(f.private(preview),/Private cue/);assert.match(f.private(save),/linked/);return f;
}
const dispute='that evidence is outdated',ignore='ignore reminder date 2026-12-10',apply='apply reminder correction';
const list='show reminder exclusions for goal 1',restore='restore reminder mistake 1 for goal 1 on 2026-12-10';
function opened(f=linked()){
 assert.match(f.recap(),hint);assert.match(f.private(review),/that evidence is outdated/);return f;
}
function excluded(){
 const f=opened();f.private(ignore);assert.match(f.private(apply),/Excluded/);return f;
}
test('challenge requires a reviewed invitation and gives exact entry, progress and cue provenance without answer',()=>{
 const f=linked();f.at(15);f.ask('worked on goal 1');f.at(16);f.recap();
 assert.doesNotMatch(f.private(dispute),/Rush|checklist/i);f.private(review);
 const s=f.private(dispute);
 assert.match(s,/2026-12-10 • mistake #1 • 6 days ago • no progress entry/);
 assert.match(s,/2026-12-15 • mistake #2 • 1 day ago • progress logged/);
 assert.match(s,/source options for goal 1 on 2026-12-15.*preview unlink mistake 2/);
 assert.match(s,/Card 1.*Saved 2026-12-16.*inspect coaching source 1.*hold coaching source 1/);
 assert.doesNotMatch(s,/Read checklist/);
});
test('preview reports threshold and cue impact, cancellation leaves no exclusion',()=>{
 const f=opened();assert.match(f.private(ignore),/fall below.*cue would also be withheld/);
 f.private('cancel reminder correction');assert.match(f.private(apply),/Preview/);
 assert.match(f.private(list),/No visible/);assert.match(f.private(review),/stops rushing/);
});
test('non-supporting dates cancel a pending selection',()=>{
 const f=opened();f.private(ignore);assert.match(f.private('ignore reminder date 2026-12-11'),/supporting date/);
 assert.match(f.private(apply),/Preview/);
});
test('excluding a date preserves the journal and affects only reminder evidence across reload',()=>{
 const f=excluded();f.reload();assert.match(f.private(list),/Rush.*restore reminder mistake 1/);
 assert.match(f.private('weekly recap for goal 1'),/2026-12-15/);
 assert.match(f.private('source options for goal 1 on 2026-12-10'),/linked mistakes #1/);
 f.at(19);assert.match(f.private(explain),/two linked dates/);
 f.log(19);f.at(20);const s=f.private(explain);assert.match(s,/2026-12-15, 2026-12-19/);
 assert.doesNotMatch(s,/stops rushing|2026-12-10/);
});
test('restore checks goal, date and entry and preserves cooldown',()=>{
 const f=excluded();
 f.private(list);assert.match(f.private(restore.replace('12-10','12-11')),/Check/);
 assert.match(f.private(restore.replace('goal 1','goal 2')),/active goal/);
 assert.match(f.private(restore),/restored/);assert.doesNotMatch(f.recap(),hint);
 f.log(19);f.at(20);assert.match(f.private(explain),/stops rushing/);
});
test('stale or private context blocks confirmation',()=>{
 for(const change of [f=>f.time+=120000,f=>f.ask('correct mistake 1 Late'),f=>f.ask('pause learning'),f=>f.ask('hold coaching source 1'),f=>f.ask('skip practice today'),f=>f.reload()]){
  const f=opened();f.private(ignore);change(f);
  assert.doesNotMatch(f.private(apply),/Excluded|Rush|checklist/);
 }
});
test('storage failure preserves the invitation and allows retry',()=>{
 const f=opened();f.private(ignore);f.fail=true;assert.match(f.private(apply),/Could not save/);
 f.fail=false;assert.match(f.private(apply),/Excluded/);
});
test('same-day unrelated entries never enter the challenged source set',()=>{
 const f=page();f.log(10,1,'Late');f.log(10);f.log(12);f.log(15);f.at(16);f.private(watch);opened(f);
 assert.doesNotMatch(f.private(dispute),/Late|#1 /);
 assert.match(f.private(ignore),/exclude #2 .*still meet/);
 f.private(apply);assert.doesNotMatch(f.private(list),/Late/);
});
test('hidden practice conceals corrections and forgetting the watch clears them',()=>{
 const f=excluded();f.ask('hide practice for mistake 1');assert.doesNotMatch(f.private(list),/Rush|2026-12-10/);
 const g=excluded();g.private('forget mistake reminders for goal 1');g.private(watch);g.reload();
 assert.match(g.private(list),/No visible/);
});
test('a stale restore command requires a fresh private list',()=>{
 const f=excluded();assert.match(f.private(restore),/current list/);
 f.private(list);f.time+=120000;assert.match(f.private(restore),/current list/);
 assert.match(f.private(list),/Rush/);assert.match(f.private(restore),/restored/);
});
