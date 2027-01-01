import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function fixture(){
 const d=Date.UTC(2026,11,20)/86400000;
 let now=new Date(2026,11,20,12).getTime();
 const item=(id,kind,text,days,kept=[])=>({id,kind,text,at:d-20,days:days.map(n=>d-n),kept:kept.map(n=>d-n)});
 const record={items:[
  item(4,'goal','Wait for Gold confirmation',[0,2,4,6,8],[1,3,8]),
  item(6,'mistake','chasing Gold',[0,2,2,3,5,8],[1,4,6,8]),
  item(7,'mistake','overtrading NAS100',[0,2,4,6]),
  item(8,'mistake','overtrading Gold',[2,4],[3])
 ]};
 record.items[1].works='review the checklist';
 const c=Coach.create({u:'practice',now:()=>now,store:()=>({
  getItem:()=>JSON.stringify(record),setItem:()=>assert.fail('no practice writes')
 })});
 const ask=q=>{c.heard(q);return c.turn(q)?.text||'';};
 return {record,c,ask,tick:ms=>now+=ms};
}
const direct='give me a practice drill for mistakes linked to goal 1';
const review='which mistakes recur when I miss goal 1?';
test('paired audit separates both denominators and de-duplicates reports',()=>{
 const {ask,c}=fixture();
 ask(direct);
 assert.equal(c.ownsPractice('show the paired dates'),true);
 const evidence=ask('show the paired dates');
 assert.match(evidence,/Goal missed — 2 of 4.*Reported — 20 Dec, 18 Dec.*Avoided — 16 Dec, 14 Dec/s);
 assert.match(evidence,/Goal met — 1 of 2.*Reported — 17 Dec.*Avoided — 19 Dec/s);
 assert.doesNotMatch(evidence,/NAS100|12 Dec|15 Dec/);
 assert.match(ask('compare both goal outcomes'),/Goal missed — 2 of 4.*Goal met — 1 of 2.*Reported — 17 Dec/s);
});
test('missing, conflicting and untracked sides are distinct, empty dates omitted',()=>{
 const {ask,record}=fixture();
 record.items[0].days.push(record.items[0].at+9);
 record.items[1].at+=10;
 ask(review);
 const gaps=ask('which days were excluded?');
 assert.match(gaps,/15 Dec — goal missing, mistake reported/);
 assert.match(gaps,/12 Dec — goal conflicting reports, mistake conflicting reports/);
 assert.match(gaps,/9 Dec — goal missed, mistake before tracking/);
 assert.doesNotMatch(gaps,/13 Dec|NAS100/);
 assert.doesNotMatch(ask('show conflicting dates'),/15 Dec|9 Dec/);
 assert.doesNotMatch(ask('show missing reports'),/12 Dec|9 Dec/);
});
test('the selected goal day stays separate from the following mistake day',()=>{
 const {ask}=fixture();
 ask(review);
 ask('what about the next day?');
 assert.match(ask('which days were excluded?'),/20 Dec → 21 Dec — goal missed, mistake following day pending/);
 assert.match(ask('what about 16 Dec?'),/16 Dec → 17 Dec — goal missed, mistake reported.*selected outcome/s);
 assert.match(ask('why was yesterday counted?'),/19 Dec → 20 Dec — goal met, mistake reported.*opposite goal outcome/s);
 assert.match(ask('what about today?'),/pending.*Excluded/s);
 assert.match(ask('what about 1 Dec?'),/within the last 14 days/);
});
test('inspecting an avoidance date keeps the visible selection and reflection position',()=>{
 const {ask}=fixture();
 ask(review);ask('practise the second one');ask('walk me through it');
 const evidence=ask('when did i avoid it?');
 assert.match(evidence,/overtrading Gold.*17 Dec — goal met, mistake avoided/s);
 assert.doesNotMatch(evidence,/chasing Gold|NAS100/);
 assert.match(ask('next question'),/Reflection 2.*17 Dec/s);
});
test('an audit cannot extend the original deadline, cross a topic change or use altered records',()=>{
 for(const change of [f=>f.tick(1000),f=>f.record.paused=true,f=>f.record.items[1].kept.push(5),f=>f.ask('new topic'),f=>f.c.release()]){
  const f=fixture();
  f.ask(direct);f.tick(119000);f.ask('show the paired dates');
  change(f);
  assert.doesNotMatch(f.ask('show missing reports'),/15 Dec|chasing Gold|confirmation/);
 }
});
