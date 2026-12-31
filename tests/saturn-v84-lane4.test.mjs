import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

function setup(){
 const data=new Map(),f={time:new Date(2026,11,10,12).getTime()};
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>{if(f.fail)throw Error('full');data.set(k,v)},removeItem:k=>data.delete(k)});
 const open=()=>T.brain('member',store,store,()=>f.time);
 let b=open();
 f.ask=q=>b.respond(q)?.text;
 f.reload=()=>{b=open()};
 f.private=q=>{const r=b.respond(q);assert.equal(r?.private,true,q);return r.text};
 f.snapshot=()=>JSON.stringify([...data]);
 for(const q of ['learn my habits','enable goal coaching','enable mistake goal links','my goal is Record reasons','my goal is Review notes'])f.ask(q);
 for(const [id,day] of [[1,10],[2,18]]){
  f.time=new Date(2026,11,day,12).getTime();
  f.ask('log mistake Rush');
  f.ask('preview link mistake '+id+' to goal 1');
  assert.match(f.ask('apply mistake link'),/Saved/);
 }
 f.ask('worked on goal 1');
 f.time=new Date(2026,11,20,12).getTime();
 return f;
}
const preview='preview move mistake 2 to date 2026-12-13',apply='apply goal correction',undo='undo goal correction',review='review recurrence for mistake 2';
test('date preview explains rolling buckets, recurrence and progress without writing',()=>{
 const f=setup(),before=f.snapshot();
 assert.match(f.private(review),/previous 7 days 1.*latest 7 days 1.*1\/2.*gap 8/);
 const text=f.private(preview);
 assert.match(text,/Projected.*previous 7 days 2.*latest 7 days 0.*0\/2.*gap 3/);
 assert.equal(f.private('show goal correction'),text);
 assert.equal(f.snapshot(),before);
 assert.match(f.private(apply),/saved/);
 assert.match(f.private(review),/gap 3/);
 assert.match(f.ask('progress for goal 1'),/2026-12-18/);
 assert.match(f.private(undo),/restored/);
 assert.match(f.private(review),/gap 8/);
 assert.doesNotMatch(f.private(undo),/restored/);
});
test('explicit progress move stays linked across reload and cannot be replayed',()=>{
 const f=setup();
 assert.match(f.private(preview+' and move progress'),/Projected.*1\/2/);
 f.private(apply);f.reload();
 assert.match(f.ask('progress for goal 1'),/2026-12-13/);
 assert.match(f.ask('show goal link for mistake 2'),/2026-12-13.*Record reasons/);
 assert.match(f.private(undo),/No unchanged/);
});
test('rename carries linked entries, card and progress and reverses the association',()=>{
 const f=setup();
 f.ask('remember about me Pause before acting');
 f.ask('preview recall memory 1 for goal 1 cue What comes first?');
 assert.match(f.ask('save recall card'),/saved/);
 assert.match(f.private('preview rename goal 1 to Keep a checklist'),/Progress days • 1 • linked mistake entries • 2 • recall cards • 1/);
 f.private(apply);
 assert.match(f.private(review),/Keep a checklist/);
 assert.match(f.ask('show recall cards for goal 1'),/What comes first/);
 assert.match(f.ask('progress for goal 1'),/2026-12-18/);
 f.private(undo);
 assert.match(f.private(review),/Record reasons/);
 assert.match(f.ask('show recall cards for goal 1'),/What comes first/);
});
test('duplicates, invalid dates and missing source progress never stage a correction',()=>{
 const f=setup();
 for(const q of ['preview rename goal 1 to review NOTES','preview move mistake 1 to date 2026-12-11 and move progress',
  ...['2026-12-10','2026-12-21','2026-11-31','2026-11-20','2026-12-18'].map(d=>'preview move mistake 2 to date '+d)]){
  f.private(preview);f.private(q);
  assert.match(f.private(apply),/No unchanged/,q);
 }
});
test('change, expiry, cancellation and paused learning invalidate previews',()=>{
 for(const invalidate of [f=>f.ask('worked on goal 1'),f=>f.time+=120000,f=>f.private('cancel goal correction'),f=>{f.ask('pause learning');f.ask('resume learning')}]){
  const f=setup();f.private(preview);invalidate(f);assert.match(f.private(apply),/No unchanged/);
 }
});
test('storage failure preserves the journal and later edits block undo',()=>{
 const f=setup();f.private(preview);const before=f.snapshot();
 f.fail=true;assert.match(f.private(apply),/couldn’t save/);assert.equal(f.snapshot(),before);
 f.fail=false;assert.match(f.private(apply),/saved/);
 f.ask('log mistake Late');assert.match(f.private(undo),/No unchanged/);
});
test('unlinked or paused evidence is not disclosed',()=>{
 const f=setup();f.ask('pause coaching for goal 1');
 assert.doesNotMatch(f.private(review),/Rush|Record reasons/);
 f.ask('resume coaching for goal 1');f.ask('disable mistake goal links');
 assert.doesNotMatch(f.private(review),/Rush|Record reasons/);
});
test('same label on a different goal or without a link cannot inflate recurrence',()=>{
 const f=setup();
 f.ask('log mistake RUSH');
 f.ask('preview link mistake 3 to goal 2');f.ask('apply mistake link');
 assert.doesNotMatch(f.private(review),/2026-12-20/);
 assert.match(f.private('review recurrence for mistake 3'),/Review notes.*RUSH[\s\S]*only one linked date/);
 f.ask('preview unlink mistake 3');f.ask('apply mistake link');
 assert.doesNotMatch(f.private('review recurrence for mistake 3'),/RUSH|Review notes/);
});
test('undo restores the linked note and effort together and refuses occupied destinations',()=>{
 const f=setup();f.private(preview+' and move progress');f.private(apply);
 assert.match(f.ask('progress for goal 1'),/2026-12-13/);
 f.private(undo);
 assert.match(f.ask('progress for goal 1'),/2026-12-18/);
 assert.match(f.private(review),/2026-12-18.*gap 8/);
 f.ask('worked on goal 1');
 assert.match(f.private('preview move mistake 2 to date 2026-12-20 and move progress'),/empty destination/);
});
test('existing immediate rename still preserves linked evidence',()=>{
 const f=setup();
 f.ask('rename goal 1 Updated title');
 assert.match(f.private(review),/Updated title/);
 assert.match(f.ask('progress for goal 1'),/2026-12-18/);
});
