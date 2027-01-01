import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

const dates=(...days)=>days.map(x=>Date.UTC(2026,11,x)/86400000);
function fixture(){
 let clock=new Date(2026,11,29,12).getTime();
 const goal={id:5,kind:'goal',text:'daily checklist',at:dates(1)[0],kept:dates(1,8,21,27,29),days:dates(14,20,28)};
 const mistake={id:9,kind:'mistake',text:'skip checks',at:dates(1)[0],kept:dates(1,14,20,29),days:dates(8,21,27,28)};
 const record={items:[goal,mistake]};
 const c=Coach.create({u:'local',store:()=>({getItem:()=>JSON.stringify(record),setItem:()=>assert.fail('read only')}),now:()=>clock});
 const ask=q=>{c.heard(q);return (c.practiceFollowup(q)||c.turn(q))?.text||'';};
 return {ask,c,record,goal,mistake,tick:()=>clock+=600000};
}
const start='compare mistake two with goal one by weekday';
test('same weekdays in non-overlapping fortnights exclude today and same outcomes',()=>{
 const {ask,c}=fixture();
 assert.ok(c.ownsPractice(start));
 const text=ask(start);
 assert.match(text,/2 of 14 pairs matched.*1 of 2 avoidance days and 2 of 2 slip days/);
 assert.match(text,/Only on slip day · 1.*Same result · 1/);
 assert.match(text,/cannot establish cause/);
 assert.match(ask('what about Mondays?'),/Excluded.*21 Dec slip.*28 Dec slip/);
 assert.doesNotMatch(ask('show unmatched pairs'),/29 Dec/);
});
test('follow up from ordinary goal comparison and preserve numbered selection',()=>{
 const {ask}=fixture();
 ask('compare goal 1 with mistake 2');
 assert.match(ask('compare them by weekday'),/2 of 14 pairs matched/);
 assert.match(ask('show pair 1'),/Sunday.*20 Dec avoided.*27 Dec slip/);
 assert.match(ask('next pair'),/Tuesday.*1 Dec avoided.*8 Dec slip/);
 assert.match(ask('next pair'),/kept your position/);
 assert.match(ask('previous pair'),/Pair 1/);
 assert.match(ask('show exceptions'),/2 pairs where/);
 assert.match(ask('which came first'),/Slip first · No matching pairs.*Avoidance first · Goal met/s);
});
test('exclude contradictory or untracked evidence and show both dates',()=>{
 const {ask,goal,mistake}=fixture();
 goal.days.push(...dates(1));
 mistake.at=dates(2)[0];
 ask(start);
 assert.match(ask('show unmatched pairs'),/1 Dec before tracking .*conflict/);
});
test('withhold prior evidence after edits, pauses, release and expiry',()=>{
 for(const action of ['edit','pause','release','expire']){
  const {ask,c,record,goal,tick}=fixture();
  ask(start);
  if(action==='edit')goal.days.pop();
  if(action==='pause')record.paused=true;
  if(action==='release')c.release();
  if(action==='expire')tick();
  assert.doesNotMatch(ask('show pair 1'),/daily checklist|20 Dec/);
 }
});
