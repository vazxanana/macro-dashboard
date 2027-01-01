import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function fixture(kind='mistake'){
 const dates=(...ns)=>ns.map(n=>Date.UTC(2026,11,n)/86400000);
 let clock=new Date(2026,11,29,12).getTime();
 const item={id:7,kind,text:'daily checklist',at:dates(1)[0],works:'a written reminder',
   days:dates(1,2,2,3,13,14,15,19,20,21,23,24,28,29),kept:dates(4,16,20)};
 const record={items:[item]};
 const c=Coach.create({u:'local',store:()=>({getItem:()=>JSON.stringify(record),setItem:()=>assert.fail('read only')}),now:()=>clock});
 const ask=q=>{c.heard(q);return (c.practiceFollowup(q)||c.turn(q))?.text||'';};
 return {ask,c,record,item,tick:()=>clock+=600000};
}
test('adjacent repeat pairs reconcile with observed streaks across the split',()=>{
 const {ask}=fixture();
 ask('compare repeat rates for mistake one');
 const report=ask('were those all one streak?');
 assert.match(report,/3 streaks .*3 single days observed/);
 assert.match(report,/13 Dec to 15 Dec .*crosses the split/);
 assert.match(report,/3 earlier and 1 recent repeat pairs/);
 assert.doesNotMatch(report,/29 Dec|19 Dec to 21 Dec/);
});
test('longest ties, previous and next preserve the selected evidence for the drill',()=>{
 const {ask,c}=fixture();
 assert.equal(c.ownsPractice('show my streaks for mistake one'),true);
 ask('show my streaks for mistake one');
 assert.match(ask('show the longest streak'),/Streak 2 .*Tied for longest/s);
 assert.match(ask('previous streak'),/Streak 1 .*outside the review/s);
 assert.match(ask('next streak'),/Day after — 16 Dec avoided/);
 assert.match(ask('how can I break that streak?'),/13 Dec .*14 Dec.*16 Dec.*a written reminder/s);
});
test('goal misses and missing reports do not imply recovery',()=>{
 const {ask}=fixture('goal');
 assert.match(ask('review streaks for goal 1'),/missed days/);
 assert.match(ask('what broke that streak?'),/Choose a streak first/);
 assert.match(ask('explain streak three'),/Day after — 25 Dec missing/);
 assert.doesNotMatch(ask('help me break this streak'),/You reported/);
 assert.match(ask('use seven day windows'),/1 streak of two.*23 Dec to 24 Dec/s);
});
test('do not expose remembered evidence after a changed selection, expiry or pause',()=>{
 for(const action of ['pause','edit','expire','release']){
  const {ask,c,item,record,tick}=fixture();
  ask('show streaks for mistake 1');
  ask('show the latest streak');
  if(action==='pause')record.paused=true;
  if(action==='edit')item.works='something new';
  if(action==='expire')tick();
  if(action==='release')c.release();
  assert.doesNotMatch(ask('help me break that streak'),/checklist|written reminder|something new|Dec/);
 }
});
