import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-coach.js';

function fixture(){
 const d=Date.UTC(2026,11,17)/86400000;
 let now=new Date(2026,11,17,12).getTime();
 const goal={id:6,kind:'goal',text:'journal three days a week',at:d-30,
  kept:[d-9,d-8,d-6,d-3,d-3,d-1,d+1],days:[d-10,d-2,d-1,d]};
 const mistake={id:9,kind:'mistake',text:'chasing',at:d-9,
  days:[d-10,d-9,d-1],kept:[d-8,d-7,d-2,d,d+1]};
 const data={items:[{id:1,kind:'habit',text:'notes',at:d-30},goal,mistake]};
 const coach=C.create({u:'alice',now:()=>now,store:()=>({getItem:()=>JSON.stringify(data),setItem:()=>assert.fail('read only')})});
 return {data,goal,coach,tick:n=>{now+=n;},ask(q){coach.heard(q);return coach.turn(q)?.text||'';}};
}
test('paired weekdays use independent coverage and do not conceal offsetting changes',()=>{
 const f=fixture(),r=f.ask('Compare my weekly debriefs');
 assert.match(r,/7 Dec to 10 Dec → 14 Dec to 17 Dec/);
 assert.match(r,/Goal 2 .*goal met on 1 → 1 of 2 matched weekdays\. 1 improved, 1 worsened, 0 unchanged\. 2 excluded/);
 assert.match(r,/Mistake 3 .*mistake avoided on 2 → 2 of 3 matched weekdays\. 1 improved, 1 worsened, 1 unchanged\. 1 excluded/);
 assert.doesNotMatch(r,/18 Dec|notes|11 Dec/);
 const changes=f.ask('which weekdays changed?');
 assert.match(changes,/Monday · 7 Dec missed → 14 Dec met/);
 assert.match(changes,/Tuesday · 8 Dec slip → 15 Dec avoided/);
 assert.doesNotMatch(changes,/Thursday|conflicting/);
});
test('comparison explains exclusions and retains saved item numbers',()=>{
 const f=fixture();
 f.ask('weekly debrief');
 assert.match(f.ask('compare it with last week'),/Weekly debrief comparison/);
 const gaps=f.ask('show excluded weekdays');
 assert.match(gaps,/9 Dec met → 16 Dec conflicting/);
 assert.match(gaps,/10 Dec unreported → 17 Dec missed/);
 assert.match(gaps,/7 Dec before tracking → 14 Dec unreported/);
 const dates=f.ask('show dates for mistake 3');
 assert.match(dates,/10 Dec avoided → 17 Dec avoided/);
 assert.doesNotMatch(dates,/journal/);
 assert.doesNotMatch(f.ask('show matched weekdays'),/unreported|conflicting|before tracking/);
});
test('relative comparisons from a previous week cover both complete weeks',()=>{
 const f=fixture();
 f.ask('weekly debrief for last week');
 const r=f.ask('compare it to the week before');
 assert.match(r,/30 Nov to 6 Dec → 7 Dec to 13 Dec/);
 assert.match(r,/no matched weekdays/);
 assert.doesNotMatch(r,/14 Dec|improved/);
 assert.match(f.ask('what about this week?'),/Personal debrief · 14 Dec to 17 Dec/);
});
test('paused or stale debrief references cannot reveal past dates',()=>{
 for(const change of ['pause','release','change','timeout','other']){
  const f=fixture();f.ask('compare weekly debriefs');
  if(change==='pause')f.data.paused=true;
  if(change==='release')f.coach.release();
  if(change==='change')f.goal.kept=[];
  if(change==='timeout')f.tick(601000);
  if(change==='other')f.ask('hello');
  assert.doesNotMatch(f.ask('show matched weekdays'),/chasing|journal|14 Dec/,change);
 }
});
