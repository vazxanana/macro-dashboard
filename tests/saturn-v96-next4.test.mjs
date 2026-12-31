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
const find='find a better time for booking 1 to fit goal 1',move='what if I move booking 1 to 14:05?';
function blocked(){
 const f=ready();f.private('defer goal 3 in preview');f.private(busy);return f;
}
test('earlier booking restores the waiting goal without shortening the booking',()=>{
 const r=blocked().private(move);
 assert.match(r,/Busy 1 • 14:10–14:25 → 14:05–14:20 • 5 min earlier • 15 min duration/);
 assert.match(r,/Goal 1 • due 2026-12-10 .*waiting .*→ 14:40–15:00/);
 assert.match(r,/Regain a slot • goal 1 • lose a slot • none/);
});
test('absolute ranges and relative movement use the same baseline',()=>{
 const f=blocked(),r=f.private(move);
 for(const q of ['what if we move busy window 1 5 minutes earlier','what if I move busy time 1 to 14:05 until 14:20'])assert.equal(f.private(q),r);
 assert.match(f.private('what if I move booking 1 5 minutes later'),/14:15–14:30/);
});
test('nearest safe search breaks ties earlier and offers a reversible preview command',()=>{
 const f=blocked(),base=f.private(view),r=f.private(find);
 assert.match(r,/Nearest move/);assert.match(r,/change busy time 1 to 14:05 to 14:20/);assert.equal(f.private(view),base);
 assert.match(f.private('change busy time 1 to 14:05 to 14:20'),/14:40–15:00 • Goal 1/);
 assert.equal(f.private(undo),base);
});
test('tradeoff shows displaced work and search refuses a false solution',()=>{
 const f=ready();f.private(busy);
 assert.match(f.private(move),/Regain a slot • goal 1 • lose a slot • goal 3/);
 assert.match(f.private(find),/No move before the work cutoff/);
});
test('overlap is measured and rejected while touching windows are accepted',()=>{
 const g=ready();g.private('defer goal 3 in preview');g.private('I am busy from 14:00 to 14:05');g.private(busy);
 assert.match(g.private(one),/find a better time for booking 2 to fit goal 1/);
 assert.match(g.private('find a better time for booking 2 to fit goal 1'),/14:05–14:20/);
 const f=blocked();f.private('I am busy from 14:25 to 14:30');
 assert.match(f.private('what if I move booking 1 to 14:12'),/overlaps busy 2 by 2 min/);
 assert.match(f.private('what if I move booking 1 to 14:30'),/14:30–14:45/);
});
test('invalid index, changed duration, no-op, bad time and overflow are rejected',()=>{
 const f=blocked();
 for(const [suffix,why] of [['0 to 14:05',/numbered window/],['1 to 14:05 to 14:21',/original 15 min/],['1 to 14:10',/already/],['1 to 14:65',/inside/],['1 to 14:46',/inside/],['1 11 minutes earlier',/inside/]])
  assert.match(f.private('what if I move booking '+suffix),why);
});
test('a remaining shortfall is quantified without claiming relief',()=>{
 const f=blocked();assert.match(f.private('what if I move booking 1 to 14:09'),/Short by 5 min.*Short by 4 min/);
});
test('move checks never change saved state, conflict counts, budget proposals or undo',()=>{
 const f=blocked();f.private('compare daily capacity with 45 minutes');const s=f.snapshot(),r=f.private(review);
 f.private(move);f.private(find);assert.equal(f.snapshot(),s);assert.equal(f.private(review),r);
 assert.match(f.private('use compared budget'),/45 min budget/);
 const g=blocked();g.private(find);assert.match(g.private(undo),/Finish 14:40/);assert.match(g.private('show busy times'),/Busy times • 0/);
});
test('stale or private previews and unavailable targets do not expose suggestions',()=>{
 for(const q of ['pause learning','use planning only recaps','pause coaching for goal 1','skip duration for goal 1','defer goal 1 in preview','expire','clear daily timeline','next step for goal 1 New work']){
  const f=blocked();if(q==='expire')f.time+=120000;else f.ask(q);
  assert.doesNotMatch(f.private(find),/Nearest move|14:|2026-12/,q);
 }
});
test('remaining work must be estimated and already fitted targets are identified',()=>{
 const f=blocked();assert.match(f.private('find time for booking 1 for goal 2'),/already fits/);
 f.ask('plan today Unknown');assert.match(f.private(move),/Estimate all/);
});
test('a manual move past work cutoff warns about reserved time',()=>{
 const f=blocked();f.private('keep 5 minutes free');
 assert.match(f.private('what if I move booking 1 to 14:45'),/extends beyond the work cutoff/);
 assert.match(f.private(find),/14:15–14:30/);
});
test('fixed task shift remains visible and the original booking must be in the future',()=>{
 const f=booked();f.private('change daily capacity to 60 minutes');f.private('I am busy from 13:10 to 13:20');
 const r=f.private('what if I move booking 1 to 13:30');
 assert.match(r,/Task 1 • 13:20–13:40 → 13:00–13:20/);
 const g=page();g.private(preview);g.private('show daily timeline');g.private('I am busy from 11:58 to 12:15');
 assert.match(g.private('what if I move booking 1 to 12:30'),/already started/);
});
