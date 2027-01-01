import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-coach.js';

function fixture(){
 const d=Date.UTC(2026,11,17)/86400000;
 let now=new Date(2026,11,17,12).getTime(),writes=0;
 const goal={id:2,kind:'goal',text:'journal three days a week',at:d-30,
   kept:[d-1,d-1,d-2,d+1,d-7,d-8,d-9],days:[d-3,d-2]};
 const mistake={id:3,kind:'mistake',text:'chasing',at:d-2,days:[d-3,d-1,d-1,d+1],
   kept:[d-2],works:'pause for a minute'};
 const data={items:[{id:1,kind:'habit',text:'take notes',at:d-30},goal,mistake],focus:3};
 const coach=C.create({u:'alice',now:()=>now,store:()=>({
   getItem:()=>JSON.stringify(data),setItem:()=>writes++
 })});
 return {d,data,goal,coach,writes:()=>writes,advance:ms=>{now+=ms;},
  ask(q){coach.heard(q);return coach.turn(q)?.text||'';}};
}
test('calendar week combines goal and mistake reports and suggests one saved focus step',()=>{
 const f=fixture(),text=f.ask('Give me my weekly debrief');
 assert.match(text,/14 Dec to 17 Dec/);
 assert.match(text,/Goal 2 .*1 of 3 target days confirmed, 1 missed, 1 unreported, 1 conflicting/);
 assert.match(text,/Mistake 3 .*1 avoided, 1 slip, 1 unreported/);
 assert.match(text,/Next step .*16 Dec.*pause for a minute/);
 assert.doesNotMatch(text,/take notes|18 Dec/);
 assert.match(f.ask('why that step?'),/pause for a minute/);
 assert.equal(f.writes(),0);
});
test('drill down by item number or weekday, respecting tracking dates and future dates',()=>{
 const f=fixture();
 f.ask('review my goals and mistakes');
 assert.match(f.ask('show dates for goal 2'),/Met — 16 Dec\nMissed — 14 Dec\nNo report — 17 Dec\nConflicting — 15 Dec/);
 assert.doesNotMatch(f.ask('what happened on Monday?'),/chasing/);
 assert.match(f.ask('what happened on Wednesday?'),/Goal 2 .*Met[\s\S]*Mistake 3 .*Slip/);
 assert.match(f.ask('show Friday'),/still ahead/);
 assert.equal(f.writes(),0);
});
test('switch calendar weeks without carrying over current slips or inventing goals',()=>{
 const f=fixture();
 f.data.focus=2;
 const last=f.ask('my weekly debrief for last week');
 assert.match(last,/7 Dec to 13 Dec/);
 assert.match(last,/3 of 3 target days confirmed/);
 assert.doesNotMatch(last,/chasing/);
 assert.match(f.ask('what about this week?'),/Next step .*conflicting reports for 15 Dec/);
 f.goal.days=[f.d-3];
 // Resolving Tuesday's conflict leaves both Tuesday and Wednesday confirmed.
 assert.match(f.ask('weekly debrief'),/2 of 3 target days confirmed.*needs 1 more confirmed day/s);
 f.goal.kept=[f.d-1];
 assert.match(f.ask('weekly debrief'),/needs 2 more confirmed days/);
 assert.equal(f.writes(),0);
});
test('changed memory, intervening turns, pause and expiry cannot disclose old evidence',()=>{
 for(const change of ['paused','changed','expired','release','interrupted']){
  const f=fixture();f.ask('weekly debrief');
  if(change==='paused')f.data.paused=true;
  if(change==='changed')f.goal.kept=[];
  if(change==='expired')f.advance(601000);
  if(change==='release')f.coach.release();
  if(change==='interrupted')f.ask('hello');
  assert.doesNotMatch(f.ask('what happened on Wednesday?'),/journal|chasing|16 Dec/,change);
  assert.equal(f.writes(),0);
 }
});
