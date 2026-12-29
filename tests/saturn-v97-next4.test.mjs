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
const ask='protect goal 1 if booking 1 is delayed by 5 minutes',show='show daily timeline';
function schedule(budget=50,first='14:00 to 14:10',second){
 const f=page();f.private('preview daily capacity for '+budget+' minutes');
 f.private('allow 15 minutes for goal 2');f.private('allow 20 minutes for goal 1');
 f.private('preview daily timeline from 14:00 to 15:30 with 5 minute breaks');
 f.private('I am busy from '+first);if(second)f.private('I am busy from '+second);return f;
}
function two(budget=51){return schedule(budget,'14:00 to 14:05','14:20 to 14:25')}
const small='keep goal 1 if booking 1 is delayed by 1 minute';
test('exact minimum budget fits at cutoff and a lower limit rejects it',()=>{
 const f=schedule(),r=f.private(ask);
 assert.match(r,/14:00–14:10 → 14:05–14:15/);assert.match(r,/delay alone • Short by 5 min/);
 assert.match(r,/Add 5 min of budget for 55 min total/);assert.match(r,/14:35–14:55/);
 assert.match(f.private(ask+' within 4 minutes'),/No single adjustment/);
});
test('late starts preserve the duration while overruns preserve the start',()=>{
 const f=schedule();const r=f.private('save goal 1 if booking 1 runs 5 minutes over?');
 assert.match(r,/runs over • 14:00–14:10 → 14:00–14:15/);assert.match(r,/Add 5 min/);
});
test('existing slack avoids unnecessary adjustments and shows changed slots',()=>{
 const r=schedule(55).private(ask);
 assert.match(r,/No adjustment needed/);assert.match(r,/starts 5 min later/);
});
test('a one-minute booking shift beats a fourteen-minute extension',()=>{
 const r=two().private(small);assert.match(r,/Smallest adjustment .*Move booking 2 1 min later/);
 assert.match(r,/14:20–14:25 → 14:21–14:26/);assert.match(r,/Alternative • Add 14 min/);
});
test('ties favor keeping bookings fixed and expose the other option',()=>{
 const r=two(58).private('protect goal 1 if booking 1 is delayed by 7 minutes');
 assert.match(r,/Smallest adjustment .*Add 7 min/);assert.match(r,/Equal cost.*Move booking 2 7 min earlier/);
});
test('priority fallback discloses a deadline and lost slot',()=>{
 const f=schedule();f.private('stop timeline at 14:50');const r=f.private(ask);
 const alternate=f.private(ask.replace('goal 1','goal 2'));
 assert.match(alternate,/selected goal still fits.*another fitted step/);assert.match(alternate,/lose a slot • goal 1/);
 assert.match(r,/Priority alternative/);assert.match(r,/lose a slot • goal 2/);assert.match(r,/Goal 2 • due 2026-12-08 .*waiting/);
});
test('delay overlapping another booking must be resolved even if a goal still fits',()=>{
 const f=schedule(85,'14:00 to 14:10','14:12 to 14:17'),r=f.private(ask);
 assert.match(r,/Overlaps booking 2 by 3 min/);assert.match(r,/Move booking 2 3 min later/);
 assert.match(f.private(ask+' within 2 minutes'),/budget change cannot resolve/);
});
test('multiple independent collisions cannot be solved with one adjustment',()=>{
 const f=schedule(85,'14:00 to 14:10','14:11 to 14:12');
 f.private('I am busy from 14:13 to 14:15');const r=f.private(ask);
 assert.match(r,/More than one other booking/);assert.doesNotMatch(r,/Smallest adjustment/);
});
test('unavailable goals, already waiting goals and invalid search bounds are explained',()=>{
 const f=schedule();for(const n of [0,121])assert.match(f.private(ask+' within '+n+' minutes'),/1 to 120/);
 assert.match(f.private(ask.replace('5 minutes','0 minutes')),/positive delay/);
 assert.match(f.private(ask.replace('booking 1','booking 9')),/booking number/);
 assert.match(schedule(49).private(ask),/already waiting/);
 f.private('defer goal 1 in preview');assert.match(f.private(ask),/visible active goal/);
});
test('hard stop, buffer, unknown tasks and started windows constrain the review',()=>{
 const f=schedule(55);f.private('keep 5 minutes free');assert.match(f.private(ask),/Add 5 min of budget for 60/);
 assert.match(f.private(ask.replace('5 minutes','81 minutes')),/hard stop stays fixed/);
 f.ask('plan today Unknown');assert.match(f.private(ask),/Estimate all/);
 const g=schedule(90,'11:55 to 14:05');assert.match(g.private(ask),/already started/);
});
test('privacy, opt outs, goal changes and stale settings withhold evidence',()=>{
 for(const q of ['pause learning','use planning only recaps','pause coaching for goal 1','skip duration for goal 1','next step for goal 1 New work','expire','clear daily timeline']){
  const f=schedule();if(q==='expire')f.time+=120000;else f.ask(q);
  assert.doesNotMatch(f.private(ask),/14:|Protect goal|2026-12/,q);
 }
});
test('read-only search preserves saved state, conflict counts, budget approval and undo',()=>{
 const f=two(),review='review timeline conflicts';f.private('compare daily capacity with 60 minutes');
 const snap=f.snapshot(),r=f.private(review),v=f.private(show);
 f.private(small);assert.equal(f.private(review),r);assert.equal(f.private(show),v);assert.equal(f.snapshot(),snap);
 assert.match(f.private('use compared budget'),/60 min budget/);
 const g=two();g.private(small);assert.match(g.private('undo capacity edit'),/Busy times • 1/);
});
