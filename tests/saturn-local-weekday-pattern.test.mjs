import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-coach.js';

function fixture(){
 const d=Date.UTC(2026,11,30)/86400000; // Wednesday
 const item={id:12,kind:'mistake',text:'chasing gold',works:'check the plan',at:d-35,
  days:[0,-7,7,7,14,21,1,8,29].map(delta=>d-delta),kept:[d-21,d-15]};
 const data={items:[{id:3,kind:'goal',text:'keep notes',at:d-32,days:[d-1,d-8]},item]};
 let writes=0;
 const c=C.create({u:'sam',now:()=>new Date(2026,11,30,12).getTime(),store:()=>( {
  getItem:()=>JSON.stringify(data),setItem:()=>writes++
 })});
 return {item,data,d,c,writes:()=>writes,ask:q=>{c.heard(q);return c.turn(q)?.text;}};
}
test('compare weekdays per mistake and preserve ties, original numbers and dates',()=>{
 const {ask,writes}=fixture();
 const a=ask('Which days do I slip most?');
 assert.match(a,/2\. “chasing gold” — 2 of 3 reported Tuesdays and 2 of 2 reported Wednesdays/);
 assert.doesNotMatch(a,/keep notes/);
 const b=ask('Show all seven days');
 assert.match(b,/Wednesday — 2 slips \(23 Dec, 16 Dec\), 0 avoided, 2 unknown/);
 assert.doesNotMatch(b,/30 Dec|Jan/);
 assert.match(ask('What about Tuesdays?'),/Avoided — 15 Dec/);
 assert.equal(writes(),0);
});
test('follow-ups separate unequal coverage from recurrence and unknown reports',()=>{
 const {ask}=fixture();
 assert.match(ask('show weekday patterns for mistake 1'),/does not identify/);
 assert.match(ask('show weekday patterns for mistake 2'),/chasing gold/);
 assert.match(ask('compare Tuesdays with Wednesdays'),/same number of reported slips\. Report counts differ/);
 assert.match(ask('compare Mondays and Fridays'),/at least one clear report/);
 assert.match(ask('compare Monday and Mondays'),/two different days/);
});
test('upcoming weekdays use local calendar dates and never schedule reminders',()=>{
 const {ask,writes}=fixture();
 ask('what mistakes recur today?');
 const r=ask('what should I watch for next week?');
 assert.match(r,/Tuesday 5 Jan.*\nWednesday 6 Jan/);
 assert.match(r,/check the plan/);
 assert.match(r,/No reminder was set/);
 assert.equal(writes(),0);
});
test('conflicts, duplicates, incomplete weeks and stale references cannot manufacture repeats',()=>{
 const {ask,item,d,data,c}=fixture();
 item.at=d-7;
 assert.match(ask('show my mistakes by weekday'),/No recurring weekday/);
 ask('show weekday patterns for mistake 2');
 item.at=d-35;
 assert.equal(ask('show all seven days'),undefined);
 ask('show weekday patterns for mistake 2');
 c.heard('different topic');
 assert.equal(ask('compare Wednesdays and Tuesdays'),undefined);
 data.paused=true;
 assert.doesNotMatch(ask('show my mistakes by weekday'),/chasing gold/);
});
test('several recurring mistakes require an explicit choice for a comparison',()=>{
 const {ask,item,data}=fixture();
 data.items.push({...item,id:13,text:'skipping notes'});
 assert.match(ask('show my mistakes by weekday'),/3\. “skipping notes”/);
 assert.equal(ask('show all seven days'),undefined);
 assert.match(ask('which days do I repeat mistake 3?'),/skipping notes/);
});
