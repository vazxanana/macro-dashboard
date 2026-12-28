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
 f.snapshot=()=>JSON.stringify([...data]);
 let n=0;
 f.log=(day,goal=1,label='Rush')=>{
  f.at(day);assert.match(f.ask('log mistake '+label),/Logged/);n++;
  if(goal){f.ask('preview link mistake '+n+' to goal '+goal);assert.match(f.ask('apply mistake link'),/Saved/)}
 };
 for(const q of ['learn my habits','enable goal coaching','enable mistake goal links','enable mistake practice','enable learning reminders','my goal is Review notes','my goal is Track ideas'])f.ask(q);
 return f;
}
const recap='weekly recap for goal 1',days='which weekdays have progress?',mistakes='which mistakes repeat across weeks?';
function sample(){
 const f=page();
 for(const n of [6,7,9,14,20,21,28]){
  f.log(n);f.ask('worked on goal 1');
 }
 f.log(29,1,'RUSH');f.log(29,1,'Late');f.log(30,1,'Late');
 f.private(recap);return f;
}
test('distinct progress dates, Monday boundary and partial week calendar counts',()=>{
 const f=sample(),s=f.private(days);
 assert.match(s,/2026-12-07 through 2026-12-30.*current week partial/);
 assert.match(s,/Monday • 4 of 4 calendar dates • 2026-12-07, 2026-12-14, 2026-12-21, 2026-12-28/);
 assert.match(s,/Sunday • 1 of 3 calendar dates • 2026-12-20/);
 assert.doesNotMatch(s,/2026-12-06|best|worst/);
});
test('weekday detail surfaces only matching progress and correction path',()=>{
 const f=sample(),s=f.private('show Wednesday progress');
 assert.match(s,/Wednesday • 1 of 4 calendar dates • 2026-12-09/);
 assert.match(s,/source options for goal 1 on 2026-12-09/);
 assert.doesNotMatch(s,/Monday|Sunday/);
 assert.match(f.private('show Tuesday progress'),/no visible progress/);
});
test('same label on multiple dates and case variants count once per calendar week',()=>{
 const f=sample(),s=f.private(mistakes);
 assert.match(s,/#8 “Rush” • 4 weeks • 7 dates • logged this week/);
 assert.doesNotMatch(s,/Late/);
 const detail=f.private('show weeks for mistake 8');
 assert.match(detail,/Week of 2026-12-07 • 2026-12-07, 2026-12-09/);
 assert.match(detail,/source options for goal 1 on 2026-12-29/);
 assert.doesNotMatch(detail,/2026-12-06/);
 assert.match(f.private('show weeks for mistake 10'),/Choose a visible entry/);
});
test('explicit exclusions apply to both reports, weekday exceptions only to progress',()=>{
 const f=sample();f.private('exclude week of 2026-12-14 in retrospective for goal 1');
 f.private('exclude 2026-12-21 from coaching for goal 1');
 const s=f.private(days);assert.match(s,/Monday • 2 of 3/);assert.match(s,/exceptions applied/);
 assert.doesNotMatch(s,/2026-12-14|2026-12-21/);
 assert.match(f.private(mistakes),/3 weeks • 5 dates/);
 f.private('restore week of 2026-12-14 in retrospective for goal 1');
 assert.match(f.private(mistakes),/4 weeks • 7 dates/);
});
test('same week alone, unlinked notes and foreign goals never qualify',()=>{
 const f=page();f.log(7,2);f.log(14,0);f.log(21);f.log(22);f.private(recap);
 assert.match(f.private(mistakes),/two different weeks/);
 assert.match(f.private(days),/No visible progress dates/);
});
test('Sunday and Monday across a year change are separate weeks and past repeats are dated',()=>{
 const f=page();f.log(34);f.log(35);f.at(42);f.private(recap);
 assert.match(f.private(mistakes),/2 weeks • 2 dates • last linked 2027-01-04/);
});
test('hiding, skipping or pausing protects labels and drilldown',()=>{
 for(const q of ['hide practice for mistake 2','skip practice today','pause coaching for goal 1','disable mistake goal links','pause learning']){
  const f=sample();f.ask(q);
  for(const cmd of [mistakes,'show weeks for mistake 8'])assert.doesNotMatch(f.private(cmd),/rush|2026-12-29/i,q);
 }
});
test('follow-ups require live context, switch goals, do not persist or prolong it',()=>{
 const f=sample(),before=f.snapshot();f.time+=119000;f.private(mistakes);f.private(days);
 assert.equal(f.snapshot(),before);f.time+=1000;assert.match(f.private(days),/Open/);
 f.private('weekly recap for goal 2');assert.match(f.private(mistakes),/two different weeks/);
 f.reload();assert.match(f.private('show Monday progress'),/Open/);
});
test('the concise list prioritizes coverage and offers all repeats on request',()=>{
 const f=page();
 for(const n of [7,14])for(const label of ['Late','Rush','Miss','Skip'])f.log(n,1,label);
 f.log(21,1,'Skip');f.private(recap);
 const s=f.private(mistakes);assert.match(s,/\n#9 “Skip” • 3 weeks/);assert.match(s,/Showing 3 of 4/);
 const all=f.private('show all repeating mistakes');assert.equal(all.match(/ • \d weeks/g).length,4);
 assert.doesNotMatch(all,/Showing 3/);
});
test('a live link correction removes the repeat from both answers',()=>{
 const f=page();f.log(7);f.log(14);f.private(recap);
 assert.match(f.private(mistakes),/Rush/);
 f.private('preview unlink mistake 2');f.private('apply mistake link');
 assert.doesNotMatch(f.private(mistakes),/Rush/);
 assert.doesNotMatch(f.private('show weeks for mistake 1'),/Rush/);
});
