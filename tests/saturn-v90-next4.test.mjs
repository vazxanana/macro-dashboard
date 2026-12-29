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
test('whole steps move after busy time, a shorter later goal can still fit and nothing is saved',()=>{
 const f=ready(),before=f.snapshot(),s=f.private(busy);
 assert.match(s,/Goal 2 • 14:00 → 14:25/);assert.match(s,/Goal 1 • 14:20 → waiting/);
 assert.match(s,/14:25–14:40 • Goal 2/);assert.match(s,/14:45–14:55 • Goal 3/);
 assert.doesNotMatch(s,/14:00–14:10 • Goal 2/);assert.equal(f.snapshot(),before);
});
test('editing and removing a numbered window identifies newly fitting goals',()=>{
 const f=ready();f.private(busy);const s=f.private('change busy time 1 to 14:55 to 15:00');
 assert.match(s,/Goal 1 • waiting → 14:20/);assert.match(s,/Finish 14:55 • 0 min unallocated/);
 assert.match(f.private(remove),/Busy times • 0[\s\S]*5 min unallocated/);
 assert.match(f.private(undo),/Busy 1 • 14:55–15:00/);
});
test('overlapping windows count once but can be removed separately',()=>{
 const f=ready();f.private(busy);const s=f.private("I'm busy from 14:20 to 14:30");
 assert.match(s,/14:30–14:45 • Goal 2/);assert.match(s,/Finish 15:00 • 10 min unallocated/);
 assert.match(f.private('remove busy window 2'),/14:25–14:40 • Goal 2/);
});
test('a break cannot overlap busy time even when the previous task finishes at its start',()=>{
 const f=ready(),s=f.private('I am busy from 14:15 to 14:20');
 assert.match(s,/14:00–14:15 • Goal 2[\s\S]*14:20–14:25 • Break[\s\S]*14:25–14:45 • Goal 1/);
});
test('adjacent windows and a window crossing the start leave no phantom slot',()=>{
 const f=ready();f.private('I am busy from 13:50 to 14:05');const s=f.private('I am busy from 14:05 to 14:10');
 assert.match(s,/14:10–14:25 • Goal 2/);assert.match(f.private('clear busy times'),/14:00–14:15 • Goal 2/);
});
test('invalid input, duplicate windows and bad IDs preserve the valid preview',()=>{
 const f=ready();f.private(busy);
 for(const q of [busy,'I am busy from 14:70 to 14:80','I am busy from 15:00 to 16:00','change busy time 1 to 14:30 to 14:10','remove busy time 9']){
  assert.match(f.private(q),/unchanged/);assert.match(f.private('show busy times'),/Busy 1 • 14:10–14:25/);
 }
});
test('existing tasks move first and full-window conflicts prevent all goals',()=>{
 const f=ready();f.ask('plan today Prepare');f.ask('estimate task 1 at 12 minutes');
 assert.match(f.private(busy),/14:25–14:37 • Task 1/);
 const s=f.private('I am busy from 14:00 to 15:00');assert.match(s,/No room for Task 1/);
 assert.doesNotMatch(s,/• Goal 2 • Draft summary/);
});
test('changes invalidate pending budget choices and preserve windows across revised stops',()=>{
 const f=ready();f.private('compare daily capacity with 50 minutes');f.private(busy);
 assert.match(f.private('use compared budget'),/Compare again/);
 assert.match(f.private('stop timeline at 14:39'),/14:00–14:10 • Goal 3/);
 assert.match(f.private('explain capacity for goal 2'),/Whole steps.*busy times/);
});
test('busy times stay local to the private preview',()=>{
 for(const change of [f=>f.time+=120000,f=>f.reload(),f=>f.ask('pause learning'),f=>f.private('dismiss daily capacity')]){
  const f=ready();f.private(busy);change(f);
  assert.doesNotMatch(f.private('show busy times'),/14:25|Draft summary/);
 }
});
test('a moving start invalidates a comparison even when both budgets are below the stop',()=>{
 const f=three();f.private('preview daily timeline from 12:00 to 15:00');
 f.private('I am busy from 12:15 to 12:30');f.private('compare daily capacity with 50 minutes');
 f.time+=60000;assert.match(f.private('use compared budget'),/Compare again/);
});
test('capacity explanations account for the full busy gap before a step can fit',()=>{
 const f=ready();f.private(busy);f.private('change daily capacity to 30 minutes');
 assert.match(f.private('explain capacity for goal 2'),/First fit • 10 extra min • 40 min total/);
 assert.match(f.private('compare daily capacity with 40 minutes'),/Newly fit • goal 2/);
});
