import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function fixture(){
 const d=Date.UTC(2026,11,20)/86400000;
 let now=new Date(2026,11,20,12).getTime();
 const days=(...n)=>n.map(i=>d-i);
 const goal={id:3,kind:'goal',at:d-12,text:'record my journal',kept:days(0,2,3,5,8),days:days(1,3,4,6,7)};
 const mistake={id:9,kind:'mistake',at:d-9,text:'chasing breakouts',days:days(0,1,1,2,4,6,7,9,11),kept:days(3,5,7,8)};
 const data={items:[goal,mistake]};
 const c=Coach.create({u:'sam',now:()=>now,store:()=>({getItem:()=>JSON.stringify(data),setItem:()=>assert.fail('read only')})});
 const ask=q=>{c.heard(q);return (c.practiceFollowup(q)||c.turn(q))?.text||'';};
 ask('compare mistake 2 with goal 1');
 return {c,data,goal,ask,tick:()=>now+=600000};
}
test('next-day evidence starts from explicit mistake reports, even without same-day goal evidence',()=>{
 const {c,ask}=fixture();
 assert.equal(c.ownsPractice('did I meet the goal the next day?'),true);
 const result=ask('show next-day goal evidence');
 assert.match(result,/After a slip — goal met on 3 of 4.*11 Dec → 12 Dec.*Conflicting goal reports — 16 Dec → 17 Dec.*Following day pending — 20 Dec → 21 Dec/s);
 assert.match(result,/After avoidance — goal met on 1 of 3/);
 assert.doesNotMatch(result,/13 Dec → 14 Dec|9 Dec → 10 Dec/);
});
test('recovery and carryover condition on the goal outcome on the day of the mistake',()=>{
 const {ask}=fixture();
 assert.match(ask('did I bounce back?'),/missed the goal.*2 of 2.*After avoidance — no clear/s);
 assert.match(ask('did I stay on track?'),/also met the goal.*0 of 1.*0 of 2/s);
 assert.doesNotMatch(ask('what about after avoiding it?'),/After a slip/);
});
test('a missing day cannot be skipped and a seven-day comparison stays bounded',()=>{
 const {ask,goal}=fixture();
 goal.kept.pop();
 ask('compare goal 1 with mistake 2');
 assert.match(ask('what happened the next day?'),/Missing goal report — 11 Dec → 12 Dec/);
 ask('what about the last seven days?');
 assert.match(ask('compare next day goal outcomes'),/14 Dec to 20 Dec.*2 of 3/s);
});
test('stale or changed reports lose the paired references',()=>{
 for(const mode of ['changed','paused','expired','release']){
  const {ask,c,goal,data,tick}=fixture();
  if(mode==='changed')goal.kept.pop();
  if(mode==='paused')data.paused=true;
  if(mode==='expired')tick();
  if(mode==='release')c.release();
  assert.doesNotMatch(ask('show next day evidence'),/Dec|journal|chasing breakouts/);
 }
});
