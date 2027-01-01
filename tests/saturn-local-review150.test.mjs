import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

const dates=(...days)=>days.map(x=>Date.UTC(2026,11,x)/86400000);
function fixture(){
 let clock=new Date(2026,11,29,12).getTime();
 const goal={id:5,kind:'goal',text:'daily checklist',at:dates(1)[0],kept:dates(1,8,21,27,29),days:dates(14,20,28)};
 const mistake={id:9,kind:'mistake',text:'skip checks',at:dates(1)[0],kept:dates(1,14,20,29),days:dates(8,21,27,28)};
 const record={items:[goal,mistake]};
 const c=Coach.create({u:'local',store:()=>({getItem:()=>JSON.stringify(record),setItem:()=>assert.fail('read only')}),now:()=>clock});
 const ask=q=>{c.heard(q);return (c.practiceFollowup(q)||c.turn(q))?.text||'';};
 return {ask,c,record,goal,mistake,tick:()=>clock+=600000};
}
const start='compare mistake two with goal one by weekday';
test('review four stable weekday slots and compare goal and mistake outcomes separately',()=>{
 const {ask}=fixture();
 ask(start);ask('check-in for pair 1');
 assert.match(ask('what did I actually log?'),/Report 1 · 6 Dec missing.*Report 4 · 27 Dec slip.*2 of 4/s);
 assert.match(ask('compare my latest report with earlier ones'),/Latest complete.*27 Dec.*met on 0 of 1 earlier.*avoided on 1 of 1 earlier/s);
 assert.match(ask('previous report'),/Report 3 · 20 Dec avoided/);
 assert.match(ask('what happened after that report?'),/21 Dec slip .*goal met/);
 assert.match(ask('next check-in step'),/If you slip/);
});
test('exclude today even on the matching weekday, flag conflicts and retain the latest complete comparison',()=>{
 const {ask,goal,mistake}=fixture();
 goal.days.push(...dates(22));goal.kept.push(...dates(22));mistake.kept.push(...dates(22));
 ask(start);ask('check-in for pair 2');
 const history=ask('show previous attempts');
 assert.doesNotMatch(history,/29 Dec/);
 assert.match(history,/Report 4 · 22 Dec avoided .*goal conflict/);
 assert.match(ask('how did my latest attempt compare?'),/Latest complete.*8 Dec.*more recent weekday.*22 Dec/s);
 assert.match(ask('show incomplete reports'),/15 Dec missing.*22 Dec avoided/s);
 assert.match(ask('show report 4'),/Excluded from the comparison/);
 assert.match(ask('next report'),/kept your position/);
 assert.match(ask('what happened after that report?'),/23 Dec missing/);
});
test('an open following day is never scored and plan adherence cannot be inferred',()=>{
 const {ask,mistake}=fixture();
 mistake.days=dates(8,27,28);
 mistake.kept.push(...dates(21));
 ask(start);ask('check-in for pair 1');
 assert.match(ask('did the plan work?'),/can’t verify.*28 Dec.*Nothing recorded/s);
 assert.match(ask('what happened the next day?'),/following day is still open/);
});
test('review evidence expires on edits, pause, release, close or stale turns',()=>{
 for(const mode of ['edit','pause','release','close','expire']){
  const {ask,c,goal,record,tick}=fixture();
  ask(start);ask('check-in for pair 1');ask('what did i log');
  if(mode==='edit')goal.days.push(...dates(6));
  if(mode==='pause')record.paused=true;
  if(mode==='release')c.release();
  if(mode==='close')ask('close the check-in');
  if(mode==='expire')tick();
  assert.doesNotMatch(ask('show report 4'),/daily checklist|27 Dec/);
 }
});
