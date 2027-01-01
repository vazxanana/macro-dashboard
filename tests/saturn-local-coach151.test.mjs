import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

const dates=(...days)=>days.map(n=>Date.UTC(2026,11,n)/86400000);
function fixture(){
 let clock=new Date(2026,11,29,12).getTime();
 const a={id:7,kind:'mistake',text:'rush my checklist',at:dates(1)[0],days:dates(15,17,19,21,28),kept:dates(16,18,20,22)};
 const b={id:9,kind:'mistake',text:'skip my journal',works:'set a timer',at:dates(1)[0],days:dates(16,18,21,23,29),kept:dates(17,19,20,22)};
 const record={items:[a,b]};
 const c=Coach.create({u:'local',store:()=>({getItem:()=>JSON.stringify(record),setItem:()=>assert.fail('read only')}),now:()=>clock});
 const ask=q=>{c.heard(q);return (c.practiceFollowup(q)||c.turn(q))?.text||'';};
 return {a,b,record,c,ask,expire:()=>clock+=600000};
}
const start='does mistake two follow mistake one?';
test('recompute directional outcomes using only the source date and immediate next day',()=>{
 const {c,ask}=fixture();
 assert.ok(c.ownsPractice(start));
 assert.match(ask(start),/rush my checklist.*skip my journal.*2 of 4.*2 of 4.*equally often.*do not establish cause/s);
 assert.match(ask('show sequence dates'),/15 Dec slip → 16 Dec slip.*17 Dec slip → 18 Dec slip/s);
 assert.match(ask('show sequence exceptions'),/19 Dec slip → 20 Dec avoided/);
 assert.match(ask('what about the reverse?'),/skip my journal.*rush my checklist.*2 of 3/s);
 assert.match(ask('show sequence dates'),/16 Dec slip → 17 Dec slip/);
});
test('ordinary mistake comparison leads into dated navigation and an evidence-based exercise',()=>{
 const {ask}=fixture();
 ask('compare mistakes 1 and 2');
 assert.match(ask('does the second follow the first?'),/2 of 4/);
 assert.match(ask('first sequence'),/Sequence 1 of 2/);
 assert.match(ask('next sequence'),/Sequence 2 of 2/);
 assert.match(ask('next sequence'),/kept your position/);
 assert.match(ask('how can I break that sequence?'),/Sequence 2.*Contrast 19 Dec.*set a timer.*No report was added/s);
 assert.match(ask('previous sequence'),/Sequence 1 of 2/);
});
test('no bridging missing reports, conflicting entries, pre-tracking days or today',()=>{
 const {a,b,ask}=fixture();
 a.at=dates(16)[0];
 b.kept.push(...dates(18));
 b.kept=b.kept.filter(t=>t!==dates(20)[0]);
 assert.match(ask(start),/Too few clear pairs/);
 assert.match(ask('show sequence gaps'),/15 Dec before tracking.*18 Dec conflict.*20 Dec missing/s);
 assert.doesNotMatch(ask('show sequence gaps'),/29 Dec/);
 assert.match(ask('first sequence'),/No clear sequence/);
 assert.match(ask('does mistake 1 follow mistake 1?'),/two different/);
});
test('withhold private reports when the selection changes or its context expires',()=>{
 for(const action of ['edit','pause','expire','release']){
  const {a,ask,record,c,expire}=fixture();
  ask(start);
  if(action==='edit')a.days.pop();
  if(action==='pause')record.paused=true;
  if(action==='expire')expire();
  if(action==='release')c.release();
  assert.doesNotMatch(ask('show sequence dates'),/rush my checklist|15 Dec slip/);
 }
});
