import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function fixture(){
 const d=Date.UTC(2026,11,20)/86400000;
 let clock=new Date(2026,11,20,12).getTime();
 const together=[0,2,2,3,5,7,9,11];
 const row=(id,text,days,kept,works)=>({id,kind:'mistake',text,days:days.map(x=>d-x),kept:kept.map(x=>d-x),at:d-13,works});
 const record={items:[
  row(4,'chasing Gold',[...together,4,8],[1,6,8],'check the list'),
  row(8,'overtrading Gold',[...together,6],[1,4,8],'review my tally')
 ]};
 const coach=Coach.create({u:'pairs',now:()=>clock,store:()=>({
  getItem:()=>JSON.stringify(record),setItem:()=>assert.fail('no check-in during rehearsal')
 })});
 const ask=q=>{coach.heard(q);return (coach.practiceFollowup(q)||coach.turn(q))?.text||'';};
 return {record,ask,coach,advance:ms=>clock+=ms};
}
const compare='compare mistakes 1 and 2';
test('only the immediately following calendar day counts for each pair',()=>{
 const {ask,coach}=fixture();
 ask(compare);
 assert.equal(coach.ownsPractice('what happened the next day?'),true);
 assert.match(ask('what happened the next day?'),/4 of 6.*Both repeated — 1.*Only the first repeated — 1.*Only the second repeated — 1.*Both avoided — 1.*Conflicting reports — 1.*Incomplete reports — 1.*no following day yet/s);
 assert.match(ask('show next day evidence'),/17 Dec → 18 Dec.*15 Dec → 16 Dec.*13 Dec → 14 Dec.*18 Dec → 19 Dec.*11 Dec → 12 Dec.*9 Dec → 10 Dec/s);
});
test('the contrast changes when the user isolates either mistake',()=>{
 const {ask}=fixture();
 ask('which mistakes happen together?');
 assert.match(ask('practise this pair'),/20 Dec and 18 Dec.*Compare 19 Dec.*both mistakes.*confirmation.*check the list.*session limit.*review my tally/s);
 const first=ask('focus on the first mistake');
 assert.match(first,/Compare 14 Dec.*chasing Gold.*check the list/s);
 assert.doesNotMatch(first,/review my tally/);
 assert.match(ask('practice the second one'),/Compare 16 Dec.*overtrading Gold.*review my tally/s);
});
test('a single day cannot establish recurrence',()=>{
 const {record,ask}=fixture();
 record.items[0].days.length=1;
 ask(compare);
 assert.match(ask('how can I avoid both?'),/need two shared days/);
});
test('a changed, paused, expired or unrelated review cannot disclose saved cues',()=>{
 for(const change of [f=>f.record.items[0].days.pop(),f=>f.record.paused=true,f=>f.advance(600000),f=>f.ask('another topic'),f=>f.coach.release()]){
  const f=fixture();
  f.ask(compare);
  change(f);
  assert.doesNotMatch(f.ask('rehearse this pair'),/check the list|review my tally/);
 }
});
