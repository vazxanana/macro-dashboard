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
test('private review explains exact dates, overlap and action, without leaking the label in the invitation',()=>{
 const f=ready();f.at(15);f.ask('worked on goal 1');f.at(16);
 assert.match(f.ask('preview session recap'),hint);
 const prompt=f.recap();assert.match(prompt,hint);assert.doesNotMatch(prompt,/rush/i);
 const why=f.private(review);
 assert.match(why,/Goal 1.*Review notes.*2026-12-10, 2026-12-15.*1 also had progress.*preview prevention for mistake 2/i);
 assert.doesNotMatch(f.recap(),hint);
});
test('unlinked and different goal dates cannot qualify or fall through to a generic reminder',()=>{
 const f=page();f.log(9,0);f.log(10,2);f.log(14);f.at(15);f.private(watch);
 assert.doesNotMatch(f.recap(),hint);assert.match(f.private(explain),/two linked dates/);
});
test('persistent cooldown plus new evidence required even after reload',()=>{
 const f=ready();assert.match(f.recap(),hint);f.reload();assert.doesNotMatch(f.recap(),hint);
 f.at(19);assert.doesNotMatch(f.recap(),hint);assert.match(f.private(explain),/newer linked date/);
 f.log(20);assert.doesNotMatch(f.recap(),hint);f.at(21);assert.match(f.recap(),hint);
 f.log(22);f.at(23);assert.doesNotMatch(f.recap(),hint);assert.match(f.private(explain),/quiet until/);
 f.at(24);assert.match(f.recap(),hint);
});
test('snooze, pause and resume persist without resetting delivery history',()=>{
 const f=ready();f.private('snooze mistake reminders for goal 1 for 2 days');f.reload();
 assert.doesNotMatch(f.recap(),hint);f.at(18);assert.match(f.recap(),hint);
 f.private('pause mistake reminders for goal 1');assert.doesNotMatch(f.private(review),/rush/i);
 f.private('resume mistake reminders for goal 1');f.at(19);assert.doesNotMatch(f.recap(),hint);
});
test('privacy, disabled topics, hidden evidence and completed work prevent disclosure',()=>{
 for(const q of ['pause learning','disable goal coaching','skip practice today','pause coaching for goal 1','disable mistake practice','set learning reminders to recall','worked on goal 1','hide practice for mistake 1','use planning only recaps','skip learning reminders today']){
  const f=ready();f.ask(q);assert.doesNotMatch(f.recap(),hint,q);
 }
});
test('stale reviews expire on clock or source changes',()=>{
 for(const change of [f=>f.time+=120000,f=>f.ask('correct mistake 1 late'),f=>f.ask('worked on goal 1')]){
  const f=ready();assert.match(f.recap(),hint);change(f);assert.doesNotMatch(f.private(review),/rush/i);
 }
});
test('failed save does not deliver or consume a reminder',()=>{
 const f=ready();f.fail=true;assert.doesNotMatch(f.recap(),hint);
 f.fail=false;assert.match(f.recap(),hint);
});
test('active prevention action takes priority and a report closes the current invitation',()=>{
 const f=ready();f.ask('preview prevention for mistake 2 and goal 1');
 f.ask('set prevention response to Read one checklist');assert.match(f.ask('accept prevention plan'),/accepted/);
 assert.match(f.recap(),hint);assert.match(f.private(review),/Accepted response.*Read one checklist/);
 f.ask('prevention goal 1 applied');assert.doesNotMatch(f.private(review),/Read one checklist/);
});
test('newest eligible goal takes the shared slot and the other waits until tomorrow',()=>{
 const f=page();f.log(10);f.log(11,2);f.log(13);f.log(15,2);f.at(16);
 f.private(watch);f.private('enable mistake reminders for goal 2');
 assert.match(f.private(explain),/2026-12-10, 2026-12-13/);
 assert.match(f.recap(),hint);assert.match(f.private(review),/Goal 2.*Track ideas/);
 assert.doesNotMatch(f.recap(),hint);f.at(17);assert.match(f.recap(),hint);
 assert.match(f.private(review),/Goal 1.*Review notes/);
});
test('aging evidence, weekend limits and invalid snoozes',()=>{
 const f=ready();assert.match(f.private('snooze mistake reminders for goal 1 for 29 days'),/1 to 28/);
 f.private('weekday learning reminders');f.at(19);assert.doesNotMatch(f.recap(),hint);
 assert.match(f.private(explain),/Weekends/);f.at(23);
 assert.doesNotMatch(f.recap(),hint);assert.match(f.private(explain),/within seven/);
});
test('forgetting removes watches across reloads while retaining source links',()=>{
 for(const q of ['forget mistake reminders for goal 1','forget goal mistake reminders','forget learning reminders','restore separate learning invitations']){
  const f=ready();f.private(q);f.reload();assert.match(f.private('show goal mistake reminders'),/No visible watches/,q);
  f.private('enable learning reminders');f.private(watch);assert.match(f.private(explain),/2026-12-10, 2026-12-15/);
 }
});
