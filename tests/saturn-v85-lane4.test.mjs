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
const recap='weekly recap for goal 1',dates='show recap dates',compare='compare recap weeks',next='what next for this recap';
function sample(){
 const f=page();
 f.log(7);f.ask('worked on goal 1');f.log(11);f.ask('worked on goal 1');
 f.log(14);f.log(14,1,'Late');f.ask('worked on goal 1');
 f.log(15,2,'Private');f.log(15,0,'Other');f.log(16,1,'RUSH');return f;
}
test('uses calendar dates, groups by label and separates overlap from cause',()=>{
 const f=sample(),s=f.private(recap);
 assert.match(s,/2026-12-14 through 2026-12-16/);
 assert.match(s,/Progress • 1 day • 2026-12-14/);
 assert.match(s,/Linked mistake days • 2 • 2026-12-14, 2026-12-16/);
 assert.match(s,/Dates with both • 2026-12-14.*does not establish cause/);
 assert.match(s,/Rush.*repeated on .*preview prevention for mistake 7 and goal 1/i);
 assert.doesNotMatch(s,/Private|Other|2026-12-11/);
});
test('date drilldown resolves individual IDs and gives safe edit commands',()=>{
 const f=sample();f.private(recap);
 const s=f.private(dates);assert.match(s,/#3 “Rush”.*#4 “Late”/);
 assert.doesNotMatch(s,/Private|Other/);assert.match(s,/2026-12-15 — no visible records/);
 const day=f.private('explain recap date 2026-12-14');
 assert.match(day,/preview evidence edit for goal 1 on 2026-12-14 set progress unlogged/);
 assert.match(day,/preview unlink mistake 3/);
 assert.match(f.private('explain recap date 2026-12-11'),/Choose a date/);
});
test('matched weekdays exclude late prior entries and measure all three deltas',()=>{
 const f=sample();f.private(recap);const s=f.private(compare);
 assert.match(s,/Monday through Wednesday.*2026-12-07 through 2026-12-09/);
 assert.match(s,/Progress days • 1 vs 1 \(0\)/);
 assert.match(s,/Linked mistake days • 2 vs 1 \(\+1\)/);
 assert.match(s,/Dates with both • 1 vs 1/);assert.doesNotMatch(s,/2026-12-11/);
});
test('weekly exclusion suppresses prior evidence until explicitly restored',()=>{
 const f=sample();f.private(recap);
 f.private('exclude week of 2026-12-07 in retrospective for goal 1');
 assert.match(f.private(compare),/excluded/);
 f.private('restore week of 2026-12-07 in retrospective for goal 1');
 assert.match(f.private(compare),/Progress days/);
});
test('context switches goals, expires and closes without storing a recap',()=>{
 const f=sample(),before=f.snapshot();f.private(recap);f.private(dates);f.private(next);f.private(compare);
 assert.equal(f.snapshot(),before);
 f.private('weekly recap for goal 2');assert.match(f.private(dates),/Track ideas[\s\S]*Private/);
 f.private('close weekly recap');assert.match(f.private(dates),/Open/);
 f.private(recap);f.time+=120000;assert.match(f.private(next),/Open/);
 f.private(recap);f.reload();assert.match(f.private(compare),/Open/);
 f.private(recap);f.at(17);assert.match(f.private(dates),/Open/);
});
test('follow-ups use current evidence and honor practice hiding',()=>{
 const f=sample();f.private(recap);f.ask('worked on goal 1');
 assert.match(f.private(next),/Progress already logged/);
 f.ask('hide practice for mistake 3');assert.doesNotMatch(f.private(dates),/rush/i);
 assert.doesNotMatch(f.private(next),/preview prevention/);
 f.ask('skip practice today');assert.doesNotMatch(f.private(compare),/Linked mistake/);
});
test('privacy and muted goals block both opening and follow-ups',()=>{
 for(const q of ['pause learning','pause coaching for goal 1','disable goal coaching','skip goal coaching today','use planning only recaps']){
  const f=sample();f.private(recap);f.ask(q);
  for(const cmd of [dates,recap,next])assert.doesNotMatch(f.private(cmd),/Review notes|Rush|Late|2026-12-14/,q);
 }
});
test('empty Monday and unrelated labels never imply a setback',()=>{
 const f=page();f.at(14);assert.match(f.private(recap),/No progress entries yet/);
 f.log(14);f.log(15,1,'Late');assert.match(f.private(recap),/No visible label repeated/);
 assert.doesNotMatch(f.private(next),/prevention/);
});
test('reached and unreachable targets yield different actions',()=>{
 const f=sample();
 for(const target of [1,7]){
  f.ask('discuss goal 1');assert.match(f.ask('aim for '+target+' days a week on this goal'),/weekly target/);
  assert.match(f.private(recap),target===1?/Weekly target reached/:/Only 5 eligible days remain.*review goal recovery/);
 }
});
test('recommended preview leads to a plan only on acceptance and then offers review',()=>{
 const f=sample(),s=f.private(recap);
 const command=s.match(/“(preview prevention [^”]+)”/)[1];
 assert.match(f.private(command),/accept prevention plan/);
 assert.match(f.private('accept prevention plan'),/accepted/);
 assert.match(f.private(next),/review prevention for goal 1/);
 assert.doesNotMatch(f.private(next),/preview prevention/);
});
test('Monday through Sunday boundaries work across a year change',()=>{
 const f=page();f.log(27);f.log(28);f.log(34);
 const s=f.private(recap);
 assert.match(s,/2026-12-28 through 2027-01-03/);assert.doesNotMatch(s,/2026-12-27/);
 assert.match(f.private(compare),/Linked mistake days • 2 vs 1/);
});
