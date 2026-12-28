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
test('cue is opt-in even on a qualifying repeated label and preview is reversible',()=>{
 const f=ready();card(f);assert.match(f.private(preview),/Enable recall invitations/);
 f.private('enable recall invitations');assert.doesNotMatch(f.private(explain),/stops rushing/);
 assert.doesNotMatch(f.private(preview),/Read checklist/);f.private('cancel prevention card link');
 assert.match(f.private(save),/expired/);assert.doesNotMatch(f.private(explain),/stops rushing/);
});
test('private review explains anchor and evidence, keeps answer behind reveal and shares cooldown',()=>{
 const f=linked();f.reload();const s=f.recap();assert.match(s,hint);assert.doesNotMatch(s,/Rush|checklist/i);
 const why=f.private(review);assert.match(why,/2026-12-10, 2026-12-15.*linked card 1 to the 2026-12-10 entry.*What stops rushing 1.*practice recall card 1/);
 assert.doesNotMatch(why,/Read checklist/);assert.doesNotMatch(f.recap(),hint);
 assert.doesNotMatch(f.private('practice recall card 1'),/Read checklist/);
 assert.match(f.private('reveal recall answer'),/Read checklist 1/);
});
test('cross-goal, unlinked and duplicate card choices cannot silently replace a selection',()=>{
 const f=linked();card(f,2,2);card(f,3);f.log(16,0,'Other');
 assert.match(f.private('preview prevention card 2 for mistake 1'),/active mistake reminders/);
 f.private('enable mistake reminders for goal 2');
 assert.match(f.private('preview prevention card 2 for mistake 1'),/explicitly linked/);
 assert.match(f.private('preview prevention card 3 for mistake 3'),/explicitly linked/);
 assert.match(f.private('preview prevention card 3 for mistake 2'),/Already linked to card 1/);
});
test('stale preview, edits and failed writes cannot bind a changed source',()=>{
 for(const change of [f=>f.time+=120000,f=>f.ask('edit memory 1 Replacement'),f=>f.ask('correct mistake 1 Late'),f=>f.fail=true]){
  const f=setup();f.private(preview);change(f);
  assert.doesNotMatch(f.private(save),/Prevention card linked/);f.fail=false;f.reload();
  assert.doesNotMatch(f.private(explain),/stops rushing/);
 }
});
test('card pause, source hold, topic restrictions and privacy suppress the cue',()=>{
 for(const q of ['pause recall card 1','hold coaching source 1','disable recall invitations','set learning reminders to mistakes','hide practice for mistake 1','pause learning','pause coaching for goal 1','skip practice today']){
  const f=linked();f.ask(q);assert.doesNotMatch(f.private(explain),/stops rushing/,q);
 }
});
test('detaching during a live offer retires it without deleting the original material',()=>{
 const f=linked();assert.match(f.recap(),hint);
 assert.match(f.private('forget prevention card link 1'),/removed/);
 assert.doesNotMatch(f.private(review),/stops rushing/);
 f.private('practice recall card 1');assert.match(f.private('reveal recall answer'),/Read checklist/);
});
test('forgetting the watch or unlinking the anchor retires the binding across reload',()=>{
 for(const q of ['forget mistake reminders for goal 1','preview unlink mistake 1']){
  const f=linked();f.private(q);
  if(q.startsWith('preview')){f.private('apply mistake link');f.private('undo mistake link')}
  f.reload();f.private(watch);assert.doesNotMatch(f.private(explain),/stops rushing/);
  assert.match(f.private('forget prevention card link 1'),/No prevention link/);
 }
});
test('rating defers resurfacing until due, without adding progress',()=>{
 const f=linked();f.private('practice recall card 1');f.private('reveal recall answer');f.private('rate recall clear');
 assert.match(f.private(inspect),/Waiting until 2026-12-19/);assert.doesNotMatch(f.private(explain),/stops rushing/);
 f.at(19);assert.match(f.private(explain),/Due since 2026-12-19.*stops rushing/);
});
test('a live reminder cannot reveal a replaced, stale or held cue',()=>{
 for(const q of ['edit memory 1 Replacement','hold coaching source 1','disable recall invitations','pause recall card 1']){
  const f=linked();assert.match(f.recap(),hint);f.ask(q);
  assert.doesNotMatch(f.private(review),/stops rushing|Read checklist|Replacement/,q);
 }
 const f=linked();f.private('set source age limit for goal 1 to 1 day');f.at(17);
 assert.match(f.private(inspect),/Source unavailable/);
 assert.doesNotMatch(f.private(explain),/stops rushing/);
});
test('accepted plan and authored recall cue coexist in a single review',()=>{
 const f=linked();f.private('preview prevention for mistake 2 and goal 1');
 f.private('set prevention response to Check notes');assert.match(f.private('accept prevention plan'),/accepted/);
 assert.match(f.recap(),hint);assert.match(f.private(review),/What stops rushing 1.*Accepted response.*Check notes/);
 assert.doesNotMatch(f.recap(),hint);
});
test('a saved link never creates evidence or carries over to another repeated label',()=>{
 const f=linked();f.log(17,1,'Late');f.log(18,1,'Late');f.at(19);
 const s=f.private(explain);assert.match(s,/Late/);assert.doesNotMatch(s,/stops rushing/);
});
