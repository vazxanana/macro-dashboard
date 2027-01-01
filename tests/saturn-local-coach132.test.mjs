import test from 'node:test';
import assert from 'node:assert/strict';
import coach from '../assets/saturn-coach.js';

function fixture(){
 const d=Date.UTC(2026,11,17)/86400000;
 let t=new Date(2026,11,17,12).getTime();
 const entry=(id,kind,text)=>({id,kind,text,at:d-34,
  kept:[0,0,1,3,7,8,14,35,-1].map(v=>d-v),
  days:[2,3,9,15,16,16].map(v=>d-v)});
 const data={items:[entry(1,'mistake','chasing entries'),entry(2,'goal','follow my checklist')]};
 const c=coach.create({u:'baseline',now:()=>t,store:()=>({getItem:()=>JSON.stringify(data),setItem(){assert.fail('unexpected write');}})});
 return {data,d,tick:ms=>t+=ms,release:()=>c.release(),ask:q=>{c.heard(q);return c.turn(q)?.text||'';}};
}
test('one selected mistake uses disjoint weeks and excludes duplicate and contradictory reports',()=>{
 const {ask}=fixture();
 const r=ask('compare mistake 1 with my baseline');
 assert.match(r,/Last 7 days .*2 of 3 .*Earlier baseline .*3 of 6 .*16.7 percentage points higher/s);
 assert.match(ask('which days were excluded?'),/Conflicting — 14 Dec/);
 assert.match(ask('show baseline dates'),/Avoided — 16 Dec, 17 Dec.*Happened — 15 Dec/s);
});
test('a goal follow-up uses the selected goal and matching weekdays get equal weight',()=>{
 const {ask}=fixture();
 ask('review goal 2');
 assert.match(ask('compare it to my usual rate'),/follow my checklist.*met on reported days/);
 assert.match(ask('compare matching weekdays'),/Tuesday .*missed.*3 matching weekdays equal weight.*higher/s);
 assert.match(ask('show baseline reports'),/Met — 16 Dec, 17 Dec/);
});
test('a recent start and sparse earlier reports cannot establish a baseline',()=>{
 const {ask,d,data}=fixture();
 data.items[0].at=d-4;
 assert.match(ask('show my baseline for mistake 1'),/tracking had not started.*Too few reports/s);
 assert.match(ask('what about the same weekdays?'),/Too few matching weekdays/);
 assert.doesNotMatch(ask('show baseline dates'),/10 Dec/);
});
test('changed reports, expiry, pausing and release cannot reuse a baseline',()=>{
 for(const change of [f=>f.data.items[0].days.pop(),f=>f.tick(600000),f=>f.tick(-1),f=>f.data.paused=true,f=>f.release()]){
  const f=fixture();
  f.ask('show baseline for mistake 1');
  change(f);
  assert.doesNotMatch(f.ask('show baseline dates'),/chasing entries|Avoided —/);
 }
});
