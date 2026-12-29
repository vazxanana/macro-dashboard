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
const swap='what if I swap bookings 1 and 2?',push='what if I move booking 1 to 14:25 and push booking 2';
function pair(a='14:10 to 14:25',b='14:35 to 14:40'){
 const f=ready();f.private('I am busy from '+a);f.private('I am busy from '+b);return f;
}
test('swap retains unequal durations and recalculates goal slots and deadlines',()=>{
 const f=pair(),r=f.private(swap);
 assert.equal(f.private('what if we swap booking 1 with booking 2'),r);
 assert.match(r,/Busy 1 • 14:10–14:25 → 14:35–14:50 • 15 min duration/);
 assert.match(r,/Busy 2 • 14:35–14:40 → 14:10–14:15 • 5 min duration/);
 assert.match(r,/Goal 2 • due 2026-12-08 .*starts 25 min earlier/);
 assert.match(r,/Regain a slot • goal 3/);
});
test('equal durations cannot manufacture extra space',()=>{
 const f=pair('14:10 to 14:15'),r=f.private(swap);
 assert.match(r,/Equal durations/);assert.match(r,/No visible goal slots changed/);
});
test('cascading move explains overlap and measurable effect on remaining shortfall',()=>{
 const f=pair(),r=f.private(push);
 assert.match(r,/Move and push/);assert.match(r,/overlaps booking 2 by 5 min/);
 assert.match(r,/14:35–14:40 → 14:40–14:45/);assert.match(r,/Short by 20 min.*Short by 5 min/);
 assert.match(f.private('what if I move booking 1 to 14:25'),/and push booking 2.*swap bookings 1 and 2/);
});
test('cascade skips fixed windows and preserves touching boundaries',()=>{
 const f=pair();f.private('I am busy from 14:40 to 14:46');f.private('I am busy from 14:48 to 14:50');
 const r=f.private(push);assert.match(r,/14:50–14:55/);assert.match(r,/Kept busy 3 fixed.*\nKept busy 4 fixed/);
 assert.match(f.private('show busy times'),/Busy 3 • 14:40–14:46/);
});
test('explicit simultaneous moves free a step and can also displace another',()=>{
 const f=pair();const q='what if I move booking 1 to 14:00 and booking 2 to 14:15';
 assert.match(f.private(q),/Regain a slot • goal 1/);
 const g=pair('14:00 to 14:15','14:15 to 14:20');
 const r=g.private('what if I move booking 1 to 14:10 and move booking 2 to 14:35');
 assert.match(r,/lose a slot • goal 1/);assert.match(r,/Replan this step before its deadline/);
});
test('unsafe swaps and explicit collisions show exact minutes',()=>{
 const f=pair('14:05 to 14:10','14:15 to 14:35');
 assert.match(f.private(swap),/overlap the two bookings by 5 min/);
 assert.match(f.private('what if I move booking 1 to 14:20 and booking 2 to 14:21'),/overlap the two bookings by 4 min/);
});
test('third booking blocks either endpoint of a swap',()=>{
 const f=pair();f.private('I am busy from 14:44 to 14:47');
 assert.match(f.private(swap),/Booking 1 would overlap busy 3 by 3 min/);
 assert.match(f.private('what if I swap bookings 2 and 1'),/Booking 1 would overlap busy 3 by 3 min/);
});
test('hard stop, buffer and expired windows are enforced',()=>{
 const f=pair();f.private('keep 16 minutes free');
 assert.match(f.private(push),/exceed the work cutoff by 1 min/);assert.match(f.private(swap),/reserved time/);
 f.private('stop timeline at 14:45');assert.match(f.private(swap),/entire first booking/);
 assert.match(f.private('what if I swap bookings 2 and 1'),/entire second booking/);
 f.time+=120000;assert.match(f.private(push),/fresh preview/);
});
test('bad selectors, invalid times, identical settings and unnecessary pushes decline',()=>{
 const f=pair();
 for(const [q,reason] of [['swap bookings 1 and 1',/two different/],['swap bookings 1 and 9',/two different/],
 ['move booking 1 to 14:80 and push booking 2',/remaining timeline/],['move booking 1 to 14:10 and booking 2 to 14:35',/unchanged/],
 ['move booking 1 to 14:20 and push booking 2',/does not overlap/]])assert.match(f.private('what if I '+q),reason);
});
test('started bookings cannot move in either position and unknown tasks prevent projection',()=>{
 const f=page();f.private(preview);f.private('show daily timeline');f.private('I am busy from 11:58 to 12:15');f.private('I am busy from 12:30 to 12:35');
 for(const q of [swap,'what if I swap bookings 2 and 1'])assert.match(f.private(q),/already started/);
 const g=pair();g.ask('plan today Unknown');assert.match(g.private(swap),/Estimate all/);
});
test('comparison never writes, adds recurrence or consumes a budget preview or undo',()=>{
 const f=pair();f.private('compare daily capacity with 45 minutes');const state=f.snapshot(),r=f.private(review),v=f.private(view);
 f.private(swap);f.private(push);assert.equal(f.snapshot(),state);assert.equal(f.private(review),r);assert.equal(f.private(view),v);
 assert.match(f.private('use compared budget'),/45 min budget/);
 const g=pair();g.private(swap);assert.match(g.private(undo),/Busy times • 1/);
});
test('privacy controls, changed goals and live skip settings protect affected details',()=>{
 for(const q of ['pause learning','use planning only recaps','pause coaching for goal 1','next step for goal 1 Changed','clear daily timeline']){
  const f=pair();f.ask(q);assert.doesNotMatch(f.private(push),/14:|2026-12|Goal 1/,q);
 }
 const f=pair();f.private('skip duration for goal 2');assert.doesNotMatch(f.private(swap),/goal 2|2026-12-08/i);
});
