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
 f.recap=()=>brain.recap(true);
 f.snapshot=()=>JSON.stringify([...data]);
 for(const q of ['learn my habits','enable goal coaching','my goal is Review notes','next step for goal 1 Read chapter','set deadline for goal 1 2026-12-10'])f.ask(q);
 for(const q of ['my goal is Write notes','next step for goal 2 Draft summary','set deadline for goal 2 2026-12-08'])f.ask(q);
 return f;
}
const preview='preview daily capacity for 30 minutes',show='show daily capacity',undo='undo capacity edit';
const fits=s=>s.split('Must wait')[0];
function three(){
 const f=page();f.ask('my goal is Archive');f.ask('next step for goal 3 File notes');f.private(preview);
 for(const [i,n] of [[1,20],[2,15],[3,10]])f.private('allow '+n+' minutes for goal '+i);
 return f;
}
const timeline='preview daily timeline from 13:00 to 14:00 with 5 minute breaks',view='show daily timeline';
test('shows local start and finish with one break, no writes and no trailing break',()=>{
 const f=three(),before=f.snapshot(),s=f.private(timeline);
 assert.match(s,/13:00–13:15 • Goal 2 • Draft summary/);
 assert.match(s,/13:15–13:20 • Break\s13:20–13:30 • Goal 3 • File notes/);
 assert.equal(s.match(/• Break/g).length,1);assert.match(s,/Finish 13:30 • 0 min unallocated/);
 assert.equal(f.snapshot(),before);
});
test('revising a hard stop rejects overflow and undo restores the prior window',()=>{
 const f=three();f.private(timeline);const s=f.private('stop timeline at 13:29');
 assert.match(s,/13:29 hard stop[\s\S]*Finish 13:15[\s\S]*Short by 1 min/);assert.doesNotMatch(s,/• Break/);
 assert.match(f.private(undo),/Finish 13:30/);
});
test('revised start, breaks and priorities recalculate within the budget',()=>{
 const f=three();f.private(timeline);f.private('start timeline at 13:10');f.private('set timeline breaks to 0 minutes');
 const s=f.private('put goal 1 first today');assert.match(s,/13:10–13:30 • Goal 1[\s\S]*13:30–13:40 • Goal 3/);
 assert.doesNotMatch(s,/• Break/);
});
test('time buffer and budget affect the finish without changing the hard stop',()=>{
 const f=three();f.private(timeline);f.private('change daily capacity to 60 minutes');
 assert.match(f.private('keep 5 minutes free'),/work ends by 13:55[\s\S]*Finish 13:55/);
 assert.match(f.private('keep 6 minutes free'),/Finish 13:40[\s\S]*Short by 1 min/);
});
test('unknown commitments block fabricated timings and tasks refresh live',()=>{
 const f=three();f.ask('plan today Private task');const s=f.private(timeline);
 assert.match(s,/No reliable timeline.*Estimate task 1/);assert.doesNotMatch(s,/Private task|13:00–/);
 f.ask('estimate task 1 at 10 minutes');assert.match(f.private(view),/13:00–13:10 • Task 1[\s\S]*13:15–13:30 • Goal 2/);
 f.ask('finish task 1');assert.match(f.private(view),/13:00–13:15 • Goal 2/);
});
test('existing work that cannot finish is flagged without partial or late blocks',()=>{
 const f=three();f.ask('plan today A');f.ask('estimate task 1 at 35 minutes');
 const s=f.private(timeline);assert.match(s,/exceeds capacity by 5 min/);assert.doesNotMatch(s,/13:00–|Finish /);
});
test('invalid input preserves the last good settings',()=>{
 const f=three();f.private(timeline);
 for(const q of ['start timeline at 11:00','stop timeline at 13:00','stop timeline at 25:00','set timeline breaks to 1441 minutes']){
  assert.match(f.private(q),/unchanged/);assert.match(f.private(view),/Finish 13:30/);
 }
});
test('budget comparisons and extra-minute explanations include breaks',()=>{
 const f=three();f.private(timeline);
 assert.match(f.private('why did goal 1 wait?'),/First fit • 10 extra min • 40 min total/);
 assert.match(f.private('compare daily capacity with 40 minutes'),/Newly fit • goal 1/);
 assert.match(f.private('use compared budget'),/Finish 13:40/);
 assert.match(f.private('clear daily timeline'),/Fits today/);
});
test('midnight and elapsed time bound the start',()=>{
 const f=page();f.at(1,23);f.private(preview);f.private('allow 30 minutes for goal 1');
 assert.match(f.private('preview daily timeline from 23:30 to 24:00'),/23:30–24:00/);
 const g=three();g.time+=5000;assert.match(g.private(view),/12:01 start/);
});
test('goal changes, privacy, expiry and reload invalidate follow-ups',()=>{
 for(const change of [f=>f.ask('pause learning'),f=>f.ask('next step for goal 1 Changed'),f=>f.time+=120000,f=>f.reload()]){
  const f=three();f.private(timeline);change(f);assert.doesNotMatch(f.private(view),/Draft summary|Read chapter/);
 }
});
test('a reservation precedes goal work and its cap includes the break',()=>{
 const f=page();f.at(11);f.private('preview recovery for goal 1 for 10 minutes within 20 minutes starting tomorrow');
 f.private('apply goal recovery');f.at(12);f.private(preview);f.private('allow 10 minutes for goal 2');
 const s=f.private(timeline);assert.match(s,/Reservation cap • 20 min[\s\S]*13:00–13:10 • Recovery reservation 1[\s\S]*Short by 5 min/);
 assert.match(f.private('set timeline breaks to 0 minutes'),/13:10–13:20 • Goal 2/);
});
test('a hard stop that passes during review never produces future task claims',()=>{
 const f=three();f.private('preview daily timeline from 12:00 to 12:01');
 f.time+=60000;assert.match(f.private(view),/hard stop has passed/);
});
