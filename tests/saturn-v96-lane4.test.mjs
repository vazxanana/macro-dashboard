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
const busy='I am busy from 14:10 to 14:25',remove='remove busy time 1';
function ready(){
 const f=three();f.private('change daily capacity to 60 minutes');
 f.private('preview daily timeline from 14:00 to 15:00 with 5 minute breaks');return f;
}
const review='review timeline conflicts',one='explain timeline conflict for goal 1';
function booked(){
 const f=page();f.ask('plan today Prep');f.ask('estimate task 1 at 20 minutes');
 f.private(preview);f.private('allow 15 minutes for goal 1');f.private(timeline);return f;
}
test('direct collision explains an indirect loss and exact shortfall',()=>{
 const f=ready();f.private(busy);const r=f.private(one);
 assert.match(r,/Single conflict • 1\/2 previews • short by 5 min/);
 assert.match(r,/Busy 1 • 14:10–14:15 • 5 min overlap with goal 2/);
 assert.match(r,/Would fit without busy windows/);
});
test('distinct edits show recurring shortfalls with an automatic private hint',()=>{
 const f=ready();f.private(busy);const hint=f.private('change busy time 1 to 14:10 to 14:30');
 assert.match(hint,/Repeated conflict for goal 1/);
 const r=f.private(review);assert.match(r,/Repeated conflict • 2\/3/);assert.match(r,/5 → 10 min/);
 assert.match(r,/put goal 1 first today.*displace goal 2/);
 assert.match(f.private('put goal 1 first today'),/14:30–14:50 • Goal 1/);
});
test('reads, invalid edits and equivalent settings do not inflate repetition',()=>{
 const f=ready();f.private(busy);const a=f.private(review),snapshot=f.snapshot();
 for(const q of [show,view,review,'set timeline breaks to 5 minutes','stop timeline at 11:00','what if goal 1 takes 10 minutes'])f.private(q);
 assert.equal(f.private(review),a);assert.equal(f.snapshot(),snapshot);
});
test('undo removes the last conflict and resolving the window clears the current finding',()=>{
 const f=ready();f.private(busy);const r=f.private(one);f.private('set timeline breaks to 6 minutes');
 f.private(undo);assert.equal(f.private(one),r);f.private(remove);assert.match(f.private(review),/No current booking/);
});
test('fixed task consumes time and verified budget advice keeps commitments',()=>{
 const f=booked(),r=f.private(one);
 assert.match(r,/short by 10 min/);assert.match(r,/Task 1 \(20 min\)/);
 assert.match(r,/compare daily capacity with 40 minutes/);
 assert.match(f.private('change daily capacity to 40 minutes'),/13:25–13:40 • Goal 1/);
 assert.match(f.private(review),/No current booking/);
});
test('budget alone cannot be blamed on a booking',()=>{
 const f=booked();f.private('allow 40 minutes for goal 1');
 assert.match(f.private(one),/No current booking conflict.*Short by 35 min/);
});
test('busy and booked time can jointly block a slot',()=>{
 const f=booked();f.private('I am busy from 13:00 to 13:20');
 const r=f.private(one);assert.match(r,/only without both/);assert.match(r,/20 min overlap with Task 1/);
 assert.match(r,/compare daily capacity with 60 minutes/);
});
test('hard stop prevents impossible budget advice',()=>{
 const f=booked();f.private('stop timeline at 13:30');const r=f.private(one);
 assert.doesNotMatch(r,/compare daily capacity/);assert.match(r,/defer goal 1 in preview/);
});
test('unknown estimates block conclusions and live workload changes reset recurrence',()=>{
 const f=booked();f.private('change daily capacity to 31 minutes');assert.match(f.private(one),/Repeated/);
 f.ask('estimate task 1 at 22 minutes');assert.match(f.private(one),/Single conflict • 1\/1/);
 f.ask('plan today Other');assert.match(f.private(review),/Estimate all/);
});
test('bounded distinct previews retain only five settings',()=>{
 const f=booked();for(let n=31;n<=38;n++)f.private('change daily capacity to '+n+' minutes');
 assert.match(f.private(one),/Repeated conflict • 5\/5 previews .*6 → 5 → 4 → 3 → 2 min/s);
});
test('expired, cleared, muted, deferred and paused settings withhold evidence',()=>{
 for(const q of ['clear daily timeline','pause learning','use planning only recaps','pause coaching for goal 1','defer goal 1 in preview','skip duration for goal 1','expire']){
  const f=booked();if(q==='expire')f.time+=120000;else f.ask(q);
  assert.doesNotMatch(f.private(one),/short by|Task 1|13:30/,q);
 }
});
test('review does not overwrite an alternative budget or apply it',()=>{
 const f=booked();f.private('compare daily capacity with 45 minutes');const s=f.snapshot();f.private(one);
 assert.equal(f.snapshot(),s);assert.match(f.private(show),/30 min budget/);
 assert.match(f.private('use compared budget'),/45 min budget/);
});
test('edits to a later goal cannot create a repeated loss of the same slot',()=>{
 const f=ready();f.private(busy);f.private('allow 8 minutes for goal 3');
 assert.match(f.private(one),/Single conflict/);
});
test('a recovery reservation counts as fixed work, with its budget cap enforced',()=>{
 const f=page();f.at(9);f.ask('worked on goal 1');f.at(16);
 f.private('preview recovery for goal 1 for 15 minutes within 30 minutes');
 f.private('move recovery to tomorrow');assert.match(f.private('apply goal recovery'),/Reserved/);
 f.at(17);f.reload();f.private(preview);f.private('allow 15 minutes for goal 2');f.private(timeline);
 const r=f.private('show schedule conflicts for goal 2');
 assert.match(r,/Recovery reservation 1 \(15 min\)/);assert.match(r,/short by 5 min/);
 assert.doesNotMatch(r,/compare daily capacity/);
});
test('a blocked break is distinguished from work and touching windows add no overlap',()=>{
 const f=ready();f.private('I am busy from 14:15 to 14:35');
 assert.match(f.private(one),/No current booking conflict/);
 f.private('change busy time 1 to 14:15 to 14:36');
 const r=f.private(one);assert.match(r,/14:15–14:20 • 5 min overlap with a break/);
 assert.doesNotMatch(r,/overlap with goal 2/);
});
