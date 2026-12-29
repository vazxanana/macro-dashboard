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
const misses='when did I miss practice?',returns='show reported returns',progress='when did I log progress?',all='show reflection dates',close='close practice reflection';
function open(){const f=cycle();f.private(show);return f}
test('missed dates show recorded reasons but never invent missing ones',()=>{
 const f=open(),r=f.private(misses);assert.match(r,/Reported misses • 2/);
 assert.match(r,/2026-12-16 • Wednesday • missed •/);assert.match(r,/2026-12-17 • Thursday • missed \(no time\)/);
 assert.doesNotMatch(r,/not needed|applied/);assert.match(f.private('why did I miss practice on Wednesday?'),/No reason was recorded/);
 assert.match(f.private('why did I miss practice on Friday?'),/No missed practice report/);
});
test('weekday and ISO lookups cite the exact linked mistake and source action',()=>{
 const f=open(),r=f.private('what happened on Tuesday?');
 assert.equal(r,f.private('show practice evidence for 2026-12-15'));
 assert.match(r,/outside the practice plan .*#3/);assert.match(r,/source options for goal 1 on 2026-12-15/);
});
test('reported returns show only the latest missed report per later application',()=>{
 const f=open(),r=f.private('why did you count a return?');
 assert.match(r,/Reported returns • 1/);assert.match(r,/2026-12-17 .*missed[\s\S]*2026-12-19 .*applied[\s\S]*Gap • 2 calendar days/);
 assert.doesNotMatch(r,/2026-12-16/);
});
test('progress evidence separates logged dates from missed and applied reports',()=>{
 const f=open(),r=f.private(progress);assert.match(r,/Progress on 1 date • 1 of 1 applied date and 0 of 2 missed dates/);
 assert.match(r,/2026-12-19 .*goal progress logged/);assert.match(f.private('what about that day?'),/Reported return/);
});
test('missing check-ins exclude not-needed dates and uncovered days',()=>{
 const f=open(),r=f.private('which practice dates are missing?');
 assert.match(r,/Unreported • 1 of 5 plan dates/);assert.match(r,/2026-12-20 • Sunday • no check-in/);
 assert.doesNotMatch(r,/Friday|Tuesday/);assert.match(f.private('what happened on Friday?'),/not needed/);
});
test('relative day navigation stays inside the selected week and does not guess',()=>{
 const f=open();assert.match(f.private('what about that day?'),/Choose a day/);
 f.private('what about Thursday?');assert.match(f.private('what about the next day?'),/Friday/);
 assert.match(f.private('what about the previous day?'),/Thursday/);
 f.private('what about Sunday?');assert.match(f.private('what about the next day?'),/outside/);
 for(const day of ['2026-12-21','2026-12-32'])assert.match(f.private('what happened on '+day+'?'),/valid date/);
 f.private(misses);assert.match(f.private('what about that day?'),/Choose a day/);
});
test('earlier review replaces the week and does not borrow newer outcomes',()=>{
 const f=open();f.private(show+' two weeks ago');assert.match(f.private('what about Tuesday?'),/2026-12-08 .*#1/);
 const r=f.private(returns);assert.match(r,/No matching practice plan/);assert.doesNotMatch(r,/no time|2026-12-19/);
});
test('follow-ups recompute after report corrections without stale recovery claims',()=>{
 const f=open();f.private('correct prevention goal 1 on 2026-12-19 to remove');
 assert.match(f.private(returns),/Reported returns • 0[\s\S]*No later application/);
 assert.match(f.private('what happened on Saturday?'),/no check-in • goal progress logged/);
});
test('close, invalid switch, timeout, reload and clock reversal clear focus',()=>{
 for(const q of [close,'cancel practice reflection','weekly practice reflection for goal 9','weekly practice reflection for goal 2','reload','timeout','back']){
  const f=open();if(q==='reload')f.reload();else if(q==='timeout')f.time+=120000;else if(q==='back')f.time-=10;else f.private(q);
  assert.match(f.private(misses),/Open .*first/,q);
 }
});
test('practice privacy changes are rechecked and hidden records do not resurface',()=>{
 for(const q of ['pause learning','disable mistake practice','hide practice for mistake 1','use planning only recaps','pause coaching for goal 1','skip practice today','pause'+suffix,'exclude week of 2026-12-14 in retrospective for goal 1']){
  const f=open();f.ask(q);assert.doesNotMatch(f.private(all),/Rush|#3|2026-12-17|no time/i,q);
 }
});
test('all conversational paths remain private and do not write or commit an edit',()=>{
 const f=open(),snapshot=f.snapshot();
 for(const q of [all,'what happened on Friday?',misses,returns,progress,'when did I apply it?',close])f.private(q);
 assert.equal(f.snapshot(),snapshot);assert.match(f.private('forget'+suffix+'?'),/direct command/);assert.equal(f.snapshot(),snapshot);
});
