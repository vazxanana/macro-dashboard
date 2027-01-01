import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function fixture(kind='mistake'){
 const dates=(...days)=>days.map(n=>Date.UTC(2026,11,n)/86400000);
 let clock=new Date(2026,11,29,12).getTime();
 const item={id:7,kind,text:'daily checklist',at:dates(1)[0],
   days:dates(1,2,2,3,15,22,23,29),kept:dates(8,9,10,16,17,24)};
 const record={items:[item]};
 const c=Coach.create({u:'local',store:()=>({getItem:()=>JSON.stringify(record),setItem:()=>assert.fail('read only')}),now:()=>clock});
 const ask=q=>{c.heard(q);return (c.practiceFollowup(q)||c.turn(q))?.text||'';};
 return {ask,c,item,record,dates,tick:()=>clock+=600000};
}
test('equal weighting of matched outcome weekdays despite uneven reporting',()=>{
 const {ask,c}=fixture();
 assert.equal(c.ownsPractice('compare repeats and setbacks for mistake one'),true);
 const report=ask('compare repeats and setbacks for mistake one');
 assert.match(report,/Wednesday .*2 of 3.*0 of 1/);
 assert.match(report,/Thursday .*1 of 2.*0 of 2/);
 assert.match(report,/2 matched weekdays equally.*58\.3% after a slip and 0% after avoidance/);
 assert.match(report,/cannot establish a cause/);
 assert.doesNotMatch(ask('show unmatched weekdays'),/Wednesday|Thursday/);
});
test('goal evidence distinguishes recovery, setback, repeat and maintained days',()=>{
 const {ask,item,dates}=fixture('goal');
 item.days.push(...dates(10));
 item.kept=item.kept.filter(x=>x!==dates(10)[0]);
 ask('compare repeat rates for goal one');
 ask('compare repeats and setbacks');
 assert.match(ask('explain Wednesdays'),/2 Dec missed \(repeat\).*9 Dec met \(stayed on track\).*16 Dec met \(bounce-back\)/s);
 assert.match(ask('what about Thursdays?'),/10 Dec missed \(setback\)/);
});
test('conflicts and pre-tracking reports are excluded and period boundaries are never bridged',()=>{
 const {ask,item,dates}=fixture();
 item.at=dates(2)[0];
 item.kept.push(...dates(23));
 ask('compare repeat rates by weekday for mistake one');
 assert.match(ask('show Wednesday pairs'),/1 Dec before tracking.*23 Dec conflicting \(excluded\)/s);
 assert.doesNotMatch(ask('show Tuesday pairs'),/15 Dec|29 Dec/);
 assert.match(ask('use seven day windows'),/No pair ends on this weekday/);
 assert.match(ask('compare the same weekdays'),/Too few matched weekdays/);
});
test('selection edits, paused coaching, expiry and release protect private evidence',()=>{
 for(const action of ['edit','pause','expire','release']){
  const {ask,item,record,c,tick}=fixture();
  ask('compare repeats and setbacks for mistake one');
  if(action==='edit')item.days.pop();
  if(action==='pause')record.paused=true;
  if(action==='expire')tick();
  if(action==='release')c.release();
  assert.doesNotMatch(ask('explain Wednesdays'),/daily checklist|Dec|bounce-back/);
 }
});
