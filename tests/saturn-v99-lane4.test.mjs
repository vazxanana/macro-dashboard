import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

function page(){
 const data=new Map(),f={time:new Date(2026,11,1,12).getTime()};
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>{if(f.fail)throw Error('full');data.set(k,v)},removeItem:k=>data.delete(k)});
 let brain;
 f.reload=()=>{brain=T.brain('member',store,store,()=>f.time)};f.reload();
 f.at=(day,hour=12)=>{f.time=new Date(2026,11,day,hour).getTime()};
 f.ask=q=>brain.respond(q)?.text;
 f.private=q=>{const r=brain.respond(q);assert.equal(r?.private,true,q);return r.text};
 f.snapshot=()=>JSON.stringify([...data]);f.preview=()=>brain.recap(true,true);
 f.recap=()=>brain.recap(true);
 let n=0;
 f.log=(day,goal=1,label='Rush')=>{
  f.at(day);assert.match(f.ask('log mistake '+label),/Logged/);n++;
  if(goal){f.ask('preview link mistake '+n+' to goal '+goal);assert.match(f.ask('apply mistake link'),/Saved/)}
 };
 for(const q of ['learn my habits','enable goal coaching','enable mistake goal links','enable mistake practice','enable learning reminders','my goal is Review notes','my goal is Track ideas'])f.ask(q);
 return f;
}
const suffix=' weekly practice reflections for goal 1',enable='enable'+suffix,show='weekly practice reflection for goal 1',hint=/private practice reflection is ready/;
function cycle(){
 const f=page();f.log(8);f.log(14);f.log(15,1,'RUSH');f.at(16);
 f.private('preview prevention for mistake 3 and goal 1');f.private('set prevention response to Read checklist');
 assert.match(f.private('accept prevention plan'),/accepted/);f.private('prevention goal 1 missed');
 f.at(17);f.private('prevention goal 1 missed');f.private('set setback reason for goal 1 on 2026-12-17 to no time');
 f.at(18);f.private('prevention goal 1 not needed');
 f.at(19);f.private('prevention goal 1 applied');f.ask('worked on goal 1');
 f.at(21);f.private(enable);return f;
}
test('separate goal opt-in and explicit links only',()=>{
 const f=page();f.log(14);f.log(15,2,'Other');f.log(16,0,'Unlinked');f.at(21);
 assert.match(f.private(show),/Opt in/);f.private(enable);const r=f.private(show);
 assert.match(r,/1 single-date/);assert.doesNotMatch(r,/Other|Unlinked/);
 assert.match(f.private('weekly practice reflection for goal 2'),/Opt in/);
});
test('completed local weeks compare distinct dates and cite original entry numbers',()=>{
 const f=cycle();f.log(21,1,'Current');const before=f.snapshot(),r=f.private(show);
 assert.match(r,/2026-12-14 through 2026-12-20/);assert.match(r,/1 → 2 linked dates • 2026-12-14 #2 • 2026-12-15 #3/);
 assert.match(r,/Earlier dates • 2026-12-08/);assert.doesNotMatch(r,/Current/);assert.equal(f.snapshot(),before);
});
test('multiple missed dates yield one return to practice using latest miss',()=>{
 const r=cycle().private(show);assert.equal(r.match(/Return to practice/g).length,1);
 assert.match(r,/missed 2026-12-17 → applied 2026-12-19/);assert.match(r,/missed \(no time\)/);
 assert.match(r,/applied • progress logged/);assert.match(r,/does not prove/);
});
test('only covered plan days count and no-opportunity reports stay distinct',()=>{
 const r=cycle().private(show);assert.match(r,/Applied 1 • missed 2 • not needed 1 • unreported 1 of 5/);
 assert.match(r,/source options for goal 1 on 2026-12-19/);
});
test('live corrections remove an unsupported return and guide next action',()=>{
 const f=cycle();f.private('correct prevention goal 1 on 2026-12-19 to remove');
 const r=f.private(show);assert.doesNotMatch(r,/Return to practice/);assert.match(r,/unreported 2 of 5/);
 assert.match(r,/review setbacks for goal 1/);
});
test('unlinked entries and unrelated plan labels never supply recovery evidence',()=>{
 const f=cycle();f.log(20,1,'Delay');f.at(21);
 for(const id of [2,3]){f.private('preview unlink mistake '+id);f.private('apply mistake link')}
 const r=f.private(show);assert.match(r,/Delay/);assert.doesNotMatch(r,/Rush|Read checklist|applied|no time/i);
});
test('earlier weeks are accessible and excluded weeks are respected',()=>{
 const f=cycle();assert.match(f.private(show+' two weeks ago'),/2026-12-08 #1/);
 f.private('exclude week of 2026-12-07 in retrospective for goal 1');
 assert.match(f.private(show+' two weeks ago'),/excluded/);assert.match(f.private(show),/Earlier week excluded/);
 f.private('exclude week of 2026-12-14 in retrospective for goal 1');assert.doesNotMatch(f.recap(),hint);
});
test('invitation is generic, once weekly across reloads and previews are free',()=>{
 const f=cycle(),s=f.snapshot();assert.match(f.preview(),hint);assert.equal(f.snapshot(),s);
 const r=f.recap();assert.match(r,hint);assert.doesNotMatch(r,/Read checklist|Rush|no time/i);
 f.reload();assert.doesNotMatch(f.recap(),hint);f.at(24);assert.doesNotMatch(f.recap(),hint);
});
test('single-day logs cannot trigger a reflection prompt',()=>{
 const f=page();f.log(15);assert.match(f.ask('log mistake RUSH'),/Already logged/);f.at(21);f.private(enable);assert.doesNotMatch(f.recap(),hint);
 assert.match(f.private(show),/0 repeated[\s\S]*2026-12-15 #1/);assert.match(f.private(show+' three weeks ago'),/Missing logs cannot establish improvement/);
});
test('privacy and learning controls suppress evidence and automatic invitation',()=>{
 for(const q of ['pause learning','pause coaching for goal 1','disable mistake practice','skip practice today','hide practice for mistake 1','use planning only recaps','disable mistake goal links']){
  const f=cycle();f.ask(q);assert.doesNotMatch(f.private(show),/Rush|Read checklist|no time|Return to practice/i,q);
  assert.doesNotMatch(f.recap(),hint,q);
 }
});
test('pause resume and forget work without erasing underlying outcomes',()=>{
 const f=cycle();f.private('pause'+suffix);f.reload();assert.match(f.private(show),/paused/);
 f.private('resume'+suffix);assert.match(f.private(show),/Return to practice/);
 f.private('forget'+suffix);assert.match(f.private(show),/Opt in/);f.private(enable);assert.match(f.private(show),/Return to practice/);
});
test('failed storage does not consume prompts or claim settings saved',()=>{
 const f=cycle();f.fail=true;assert.doesNotMatch(f.recap(),hint);assert.match(f.private('pause'+suffix),/Could not save/);
 f.fail=false;assert.match(f.recap(),hint);
});
test('reminder preferences suppress the invitation while explicit review remains available',()=>{
 for(const q of ['pause learning reminders','set learning reminders to recall','snooze learning reminders for 3 days']){
  const f=cycle();f.private(q);assert.doesNotMatch(f.recap(),hint,q);assert.match(f.private(show),/Return to practice/);
 }
});
