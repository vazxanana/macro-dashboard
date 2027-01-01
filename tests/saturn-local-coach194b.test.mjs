import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function fixture(){
 let now=new Date(2026,11,29,12).getTime();
 const d=Date.UTC(2026,11,29)/86400000;
 const record={items:[
  {kind:'goal',text:'check the plan six days a week',id:1,at:d-50,days:[d-40,d-1],kept:[d]},
  {kind:'mistake',text:'skip checks',id:2,at:d-40,days:[d-12,d-9,d-5,d-4,d-4,d-3,d-1,d],kept:[d-9,d-6,d-2]}
 ]};
 const c=Coach.create({u:'private',now:()=>now,store:()=>({
  getItem:()=>JSON.stringify(record),setItem:()=>assert.fail('report previews must remain private and read-only')
 })});
 const ask=(q,follow=true)=>{
  if(follow)assert.ok(c.ownsPractice(q),q);
  c.heard(q);
  const result=follow?c.practiceFollowup(q):c.turn(q);
  assert.equal(result?.private,true,q);
  return result.text;
 };
 return {d,ask,c,record,tick:n=>now+=n};
}
test('each proposed outcome starts from the saved evidence, including a different date',()=>{
 const p=fixture();
 p.ask('correct goal 1 yesterday to met',false);
 p.ask('what if we marked today missed?');
 const forecast=p.ask('can I still hit my weekly target?');
 assert.match(forecast,/Saved • 1 met, 5 needed, 5 open.*Preview .*2 met, 4 needed, 5 open.*Alternative .*0 met, 6 needed, 5 open.*short by 1/s);
 assert.match(p.ask('confirm correction',false),/Confirmation paused/);
});
test('scheduling respects a skipped weekday without editing the pending date',()=>{
 const p=fixture();
 p.ask('correct goal 1 yesterday to met',false);
 assert.match(p.ask('show revised schedule'),/Saved .*need them all.*Preview .*leave 1 open day unused/s);
 assert.match(p.ask('what if I skip Wednesday?'),/Saved .*fall short by 1.*Preview .*need them all/s);
 assert.match(p.ask('could I skip Monday?'),/outside the rest of this week/);
 assert.match(p.ask('show correction',false),/2026-12-28.*missed → met/);
});
test('unclear past dates cannot become additional chances',()=>{
 const p=fixture();
 p.record.items[0].kept=[p.d-1];
 p.record.items[0].days.push(p.d);
 p.ask('correct goal 1 yesterday to met',false);
 assert.match(p.ask('how many more days do I need?'),/Saved .*6 needed, 5 open.*unresolved.*Preview .*5 needed, 5 open.*reachable/s);
 assert.match(p.ask('which dates need checking?'),/Saved .*conflicting 2026-12-28.*Preview .*conflicting none/s);
 p.ask('use unreported');
 assert.match(p.ask('show uncertain days'),/Preview .*past gaps 2026-12-28/);
});
test('an old correction leaves this week alone and undefined targets are not invented',()=>{
 const p=fixture();
 p.ask('correct goal 1 40 days ago to met',false);
 assert.match(p.ask('show remaining target'),/earlier week.*stays the same/s);
 p.record.items[0].text='review five trades a week';
 p.ask('correct goal 1 yesterday to met',false);
 assert.match(p.ask('show remaining target'),/cannot infer it from trades or sessions/);
 p.ask('correct mistake 2 yesterday to avoided',false);
 assert.match(p.ask('show remaining target'),/no weekly target/);
});
test('distinct runs, repeated days and next-day recoveries use clear adjacent dates only',()=>{
 const p=fixture();
 p.ask('correct mistake 2 yesterday to avoided',false);
 assert.match(p.ask('show repeat pattern'),/Saved • 3 next-day repeats out of 4 .*Distinct repeated runs 2.*Unclear next days 1.*Preview .*2 next-day repeats out of 3 .*Distinct repeated runs 1/s);
 assert.match(p.ask('show recovery dates'),/Saved • 1 next-day recovery out of 4 .*2026-12-27.*Preview .*1 next-day recovery out of 3.*Today has no next-day evidence/s);
 assert.match(p.ask('show my current streak'),/Saved • slip on 2 consecutive days.*Preview .*slip on 1 consecutive day/s);
});
test('report coverage and weekdays retain unknown days in the denominator',()=>{
 const p=fixture();
 p.ask('correct mistake 2 yesterday to unreported',false);
 assert.match(p.ask('show report coverage'),/Saved • 8 of 28 clear.*conflicts 2026-12-20.*Preview .*7 of 28 clear/s);
 assert.match(p.ask('show weekday impact'),/Saved • Monday • 1 slip out of 1 clear, 3 unclear.*Preview .*Monday • 0 slips out of 0 clear, 4 unclear/s);
});
test('when today is unreported the run ends yesterday; a conflict breaks the run',()=>{
 const p=fixture();
 p.ask('correct mistake 2 today to unreported',false);
 assert.match(p.ask('show current streak'),/Preview .*2026-12-28 to 2026-12-28.*today unreported/);
 p.record.items[1].kept.push(p.d-1);
 p.ask('correct mistake 2 today to unreported',false);
 assert.match(p.ask('show current streak'),/Preview .*no verified current run \(conflict\)/);
});
test('new insight questions never extend the deadline or bypass changed records',()=>{
 for(const invalidate of [p=>p.record.items[1].days.pop(),p=>p.tick(1),p=>p.record.paused=true]){
  const p=fixture();
  p.ask('correct goal 1 yesterday to met',false);
  p.tick(119999);
  p.ask('show weekly impact');
  invalidate(p);
  assert.match(p.ask('show open dates'),/expired or your records changed/);
  assert.equal(p.c.ownsPractice('show open dates'),false);
 }
});
