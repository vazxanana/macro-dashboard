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
function setup(name='Read chapter'){
 const f=ready();f.add(name);
 f.split=(parts='Open book then Read page')=>f.private('split step 1 for goal 1'+(parts?' into '+parts:''));
 f.apply=()=>f.private('confirm split for goal 1');
 f.parts=()=>f.private('review split for goal 1');return f;
}
test('preview replaces one step in place only on confirmation',()=>{
 const f=setup();f.add('Take notes');const before=f.snapshot();
 assert.match(f.split(),/replace step 1 “Read chapter”\nPart 1 → step 1 • Open book\nPart 2 → step 2 • Read page/);
 assert.equal(f.snapshot(),before);assert.match(f.apply(),/saved/);f.reload();
 assert.match(f.review(),/1. Open book.*\n2. Read page.*\n3. Take notes/);
});
test('guided split waits for two concrete actions',()=>{
 const f=setup();const before=f.snapshot();assert.match(f.split(''),/first action/);
 f.private('add part for goal 1 Find a page');assert.match(f.apply(),/at least two/);assert.equal(f.snapshot(),before);
 f.private('add part for goal 1 Read aloud');f.apply();assert.match(f.review(),/Read aloud/);
});
test('an explicit ordered sequence can supply parts directly',()=>{
 const f=setup('Open notes and then Highlight ideas');assert.match(f.split(''),/Part 2 → step 2 • Highlight ideas/);
 f.apply();assert.match(f.review(),/0\/2/);
});
test('edit, add and remove proposed parts without saving intermediate drafts',()=>{
 const f=setup();const before=f.snapshot();f.split('Open book; Read page; Check index');
 f.private('revise part 2 for goal 1 to Read aloud');f.private('remove part 3 for goal 1');f.private('add part for goal 1 Summarize');
 assert.equal(f.snapshot(),before);f.apply();assert.match(f.review(),/Read aloud.*\n3. Summarize/);assert.doesNotMatch(f.review(),/Check index/);
});
test('preview numbers account for completed earlier steps and preserve dates',()=>{
 const f=setup();f.edit('finish step 1 for goal 1');f.add('Summarize');
 assert.match(f.private('split step 2 for goal 1 into Find quotes then Write bullets'),/Part 1 → step 2.*\nPart 2 → step 3/);
 f.apply();assert.match(f.review(),/1\/3 done\n1. Read chapter • done 2026-12-01/);
 assert.match(f.ask('what goals did i work on today'),/Read/);
});
test('completed and nonexistent targets cannot be split',()=>{
 const f=setup();f.edit('finish step 1 for goal 1');assert.match(f.split(),/open step/);
 assert.match(f.private('split step 3 for goal 1'),/open step/);assert.match(f.review(),/1\/1/);
});
test('capacity respects remaining slots and keeps the original at the limit',()=>{
 const f=setup();for(const x of ['One','Two','Three'])f.add(x);
 assert.match(f.split('Find book; Read page; Highlight'),/Only 2 parts/);
 f.split();f.apply();assert.match(f.split(),/five places/);assert.match(f.review(),/0\/5/);
});
test('duplicate, vague and private parts reject the full preview',()=>{
 const f=setup();f.add('Notes');const before=f.snapshot();
 for(const bad of ['Begin; begin','Begin; Notes','Read chapter; Begin','Start; do it','Start; password is example','Start;;End','Start; '+'A'.repeat(161)]){
  assert.doesNotMatch(f.split(bad),/confirm split/);f.apply();assert.equal(f.snapshot(),before,bad);
 }
});
test('a split can be reviewed after a checklist interruption without extending expiry',()=>{
 const f=setup();f.split();f.review();f.time+=100000;assert.match(f.parts(),/Open book/);
 f.private('revise part 2 for goal 1 to Read aloud');f.time+=20000;assert.match(f.apply(),/No current/);
 assert.match(f.review(),/Read chapter/);
});
test('cancel, reload, wrong goal, questions and ordinary confirmations cannot approve splits',()=>{
 for(const command of ['cancel split','reload','confirm split for goal 2','confirm split for goal 1?','confirm step change for goal 1']){
  const f=setup();f.split();const before=f.snapshot();if(command==='reload')f.reload();else f.private(command);
  f.apply();assert.equal(f.snapshot(),before,command);
 }
});
test('privacy interruptions invalidate approvals even after restoration',()=>{
 for(const pair of [['pause learning','resume learning'],['hide personal greeting','show personal greeting'],['pause coaching for goal 1','resume coaching for goal 1']]){
  const f=setup();f.split();const t=f.tab();for(const q of pair)t.respond(q);assert.match(f.apply(),/No current/);
 }
});
test('another tab editing the goal retires the draft',()=>{
 const f=setup();f.split();const t=f.tab();t.respond('revise step 1 for goal 1 to New chapter');t.respond('confirm step change for goal 1');
 assert.match(f.apply(),/No current/);assert.match(f.review(),/New chapter/);
});
test('skip carries over, resumes tomorrow and the split does not count as activity',()=>{
 const f=setup();f.enable();f.private('skip step reminders for goal 1 today');f.split();f.apply();
 assert.match(f.review(),/quiet today/);assert.doesNotMatch(f.preview(),/private goal step/);
 assert.doesNotMatch(f.ask('what goals did i work on today'),/Read/);f.at(2);assert.match(f.preview(),/private goal step/);
});
test('undo restores original wording and order without rearming delivered reminders',()=>{
 const f=setup();f.add('Review');f.enable();assert.match(f.recap(),/private goal step/);const original=f.review();
 f.split();f.apply();assert.doesNotMatch(f.recap(),/private goal step/);assert.match(f.private('undo step change for goal 1'),/undone/);
 assert.equal(f.review(),original);assert.doesNotMatch(f.recap(),/private goal step/);
});
test('storage failure leaves source intact and requires a new preview',()=>{
 const f=setup();f.split();f.fail=true;assert.match(f.apply(),/Could not save/);f.fail=false;
 assert.match(f.apply(),/No current/);assert.match(f.review(),/Read chapter/);
});
test('an incomplete part edit cannot leave an older preview armed',()=>{
 const f=setup();f.split();assert.match(f.private('revise part 2 for goal 1 to'),/Incomplete/);
 assert.match(f.apply(),/No current/);assert.match(f.review(),/Read chapter/);
});
