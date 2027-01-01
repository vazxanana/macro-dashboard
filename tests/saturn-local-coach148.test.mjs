import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function fixture(kind='mistake'){
 const d=Date.UTC(2026,11,29)/86400000;
 const dates=(...list)=>list.map(n=>d+n-29);
 let clock=new Date(2026,11,29,12).getTime();
 const row={id:12,kind,text:'my daily checklist',at:d-28,days:dates(1,2,2,3,14,15,17,23,28,29),kept:dates(4,5,6,16,18,19,20,23)};
 const record={items:[row]};
 const c=Coach.create({u:'a',store:()=>({getItem:()=>JSON.stringify(record),setItem:()=>assert.fail('read only')}),now:()=>clock});
 const ask=q=>{c.heard(q);return (c.practiceFollowup(q)||c.turn(q))?.text||'';};
 return {ask,c,row,record,tick:()=>clock+=600000};
}
test('adjacent completed days yield separate repeat and carryover denominators',()=>{
 const {ask,c}=fixture();
 assert.equal(c.ownsPractice('could you compare repeat rates for mistake one?'),true);
 const answer=ask('compare repeat rates for mistake 1');
 assert.match(answer,/Repeated slips — 2 of 3.*Repeated slips — 0 of 2.*Repeat rate was 66.7 percentage points lower.*Carryover rate was 33.3 percentage points lower/s);
 const dates=ask('show repeat dates');
 assert.match(dates,/1 Dec slip → 2 Dec slip/);
 assert.doesNotMatch(dates,/14 Dec slip → 15 Dec|29 Dec/);
 assert.match(ask('show bounce-backs'),/15 Dec slip → 16 Dec avoided/);
});
test('goals use met and missed outcomes with narrower date windows',()=>{
 const {ask}=fixture('goal');
 assert.match(ask('review follow-through for goal one'),/Repeated misses/);
 assert.match(ask('show setbacks'),/16 Dec met → 17 Dec missed/);
 assert.match(ask('use seven day windows'),/Earlier · 15 Dec to 21 Dec.*Setbacks.*Recent · 22 Dec to 28 Dec/s);
 assert.match(ask('repeat the habit comparison'),/too few pairs/);
});
test('conflicting, missing and pre-tracking dates stay separate',()=>{
 const {ask,row}=fixture();
 row.at+=2;
 ask('compare habit consistency for mistake one');
 assert.match(ask('show excluded pairs'),/1 Dec before tracking.*22 Dec missing → 23 Dec conflicting/s);
 assert.doesNotMatch(ask('show carryover dates'),/23 Dec conflicting/);
});
test('follow-ups cannot silently reuse changed reports or expired context',()=>{
 for(const action of ['pause','revise','expire','clear']){
  const {ask,c,record,row,tick}=fixture();
  ask('compare next-day patterns for mistake one');
  if(action==='pause')record.paused=true;
  if(action==='revise')row.days.pop();
  if(action==='expire')tick();
  if(action==='clear')c.release();
  assert.doesNotMatch(ask('show repeat dates'),/daily checklist|Dec/);
 }
});
