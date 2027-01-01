import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function fixture(){
 let now=new Date(2026,11,29,12).getTime(),writes=0;
 const d=Date.UTC(2026,11,29)/86400000;
 let record={items:[
  {kind:'goal',text:'check the plan two days a week',id:3,at:d-50,days:[d-40,d-3,d-1],kept:[d]},
  {kind:'mistake',text:'skip checks',id:5,at:d-7,days:[d-5,d-2,d],kept:[d-5,d-2,d-1]}
 ]};
 const c=Coach.create({u:'local',now:()=>now,store:()=>({
  getItem:()=>JSON.stringify(record),setItem:(_,value)=>{writes++;record=JSON.parse(value);}
 })});
 const ask=q=>{
  const routed=c.ownsPractice(q);
  c.heard(q);
  const result=routed?c.practiceFollowup(q):c.turn(q);
  assert.equal(result?.private,true,q);
  return result.text;
 };
 return {d,ask,c,tick:n=>now+=n,get record(){return record;},get writes(){return writes;}};
}
test('weekly and rolling counts compare the proposed change without writing',()=>{
 const p=fixture();
 p.ask('correct goal 1 yesterday to met');
 assert.ok(p.c.ownsPractice('show weekly impact'));
 assert.match(p.ask('show weekly impact'),/2026-12-28 to 2026-12-29.*1 short of 2.*target reached.*current weekly goal/s);
 assert.match(p.ask('show 30-day impact'),/1 met, 2 missed.*2 met, 1 missed/);
 assert.match(p.ask('I meant 40 days ago'),/2026-11-19/);
 assert.match(p.ask('show 30-day impact'),/outside the last 30 days/);
 assert.equal(p.writes,0);
});
test('changing date and result edits exactly one report, and remains undoable',()=>{
 const p=fixture();
 p.ask('correct goal 1 yesterday to met');
 assert.match(p.ask('actually, I meant today missed'),/2026-12-29.*met → missed/);
 p.ask('confirm correction');
 assert.deepEqual(p.record.items[0].kept,[]);
 assert.deepEqual(p.record.items[0].days,[p.d-40,p.d-3,p.d-1,p.d]);
 p.ask('undo that');
 assert.deepEqual(p.record.items[0].kept,[p.d]);
});
test('conflict navigation stays separate from the pending edit until explicitly selected',()=>{
 const p=fixture();
 p.ask('correct mistake 2 today to avoided');
 assert.match(p.ask('first conflict'),/2026-12-24.*still refers to 2026-12-29/);
 assert.match(p.ask('next conflict'),/2026-12-27/);
 assert.match(p.ask('correct that report to avoided'),/2026-12-27.*conflicting reports → avoided/);
 p.ask('confirm correction');
 assert.deepEqual(p.record.items[1].days,[p.d-5,p.d]);
 assert.deepEqual(p.record.items[1].kept,[p.d-5,p.d-2,p.d-1]);
});
test('an alternative must be selected before confirmation',()=>{
 const p=fixture();
 p.ask('correct mistake 2 today to avoided');
 assert.match(p.ask('what if we marked yesterday as slip?'),/Alternative only.*2026-12-28/s);
 assert.match(p.ask('compare correction options'),/avoided.*slip.*unreported.*Alternative/s);
 assert.match(p.ask('show affected week'),/Alternative/);
 assert.match(p.ask('confirm correction'),/paused/);
 assert.equal(p.writes,0);
 p.ask('use that alternative');
 p.ask('confirm correction');
 assert.deepEqual(p.record.items[1].kept,[p.d-5,p.d-2]);
});
test('revert and restore apply only to pending corrections',()=>{
 const p=fixture();
 p.ask('correct goal 1 yesterday to met');
 p.ask('use 3 days ago instead');
 p.ask('change it to unreported');
 assert.match(p.ask('undo correction edit'),/2026-12-26.*missed → met/);
 assert.match(p.ask('restore original correction'),/2026-12-28.*missed → met/);
 assert.equal(p.writes,0);
});
test('invalid dates, wrong outcomes, absent reports and unavailable cursors block stale confirmation',()=>{
 for(const q of ['use 2026-02-31','i meant 2 days ago','use avoided','correct that day to missed','i meant met missed']){
  const p=fixture();
  p.ask('correct goal 1 yesterday to met');
  assert.match(p.ask(q),/Confirmation paused/,q);
  assert.match(p.ask('confirm correction'),/paused/);
  assert.equal(p.writes,0);
  p.ask('keep current correction');
  p.ask('confirm correction');
  assert.equal(p.writes,1);
 }
});
test('retargeting never extends the deadline or ignores external edits',()=>{
 for(const change of [p=>p.tick(1),p=>p.record.items[1].days.pop(),p=>p.record.paused=true]){
  const p=fixture();
  p.ask('correct goal 1 yesterday to met');
  p.tick(119999);
  p.ask('use 3 days ago');
  change(p);
  assert.match(p.ask('confirm correction'),/expired or your records changed/);
  assert.equal(p.writes,0);
 }
});
test('release clears pending details and conversational ownership',()=>{
 const p=fixture();
 p.ask('correct goal 1 yesterday to met');
 p.ask('what if we used unreported?');
 p.c.release();
 assert.equal(p.c.ownsPractice('use that alternative'),false);
 assert.match(p.ask('confirm correction'),/No current correction/);
 assert.equal(p.writes,0);
});
