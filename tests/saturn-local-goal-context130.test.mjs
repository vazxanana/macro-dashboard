import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-coach.js';

function fixture(){
 const d=Date.UTC(2026,11,17)/86400000;
 let time=new Date(2026,11,17,12).getTime();
 const data={items:[
  {kind:'goal',id:1,text:'journal three days a week',at:d,kept:[],days:[]},
  {kind:'goal',id:2,text:'study two days a week',at:d-2,kept:[d],days:[]},
  {kind:'goal',id:3,text:'walk four days a week',at:d-2,kept:[d-1],days:[d-1,d]}
 ]};
 const coach=C.create({u:'coach',now:()=>time,store:()=>({
  getItem:()=>JSON.stringify(data),setItem:()=>assert.fail('risk analysis is read only')
 })});
 return {d,data,tick:ms=>time+=ms,ask:q=>{coach.heard(q);return coach.turn(q)?.text||'';}};
}
test('weekly risk separates incomplete evidence and zero slack from impossible targets',()=>{
 const {ask}=fixture();
 ask('plan weekly goals without Friday');
 const r=ask('which goals are most at risk?');
 assert.match(r,/Need past or conflicting reports checked.*Goal 3/);
 assert.match(r,/Need every remaining open day.*Goal 1/);
 assert.match(r,/Have spare days.*Goal 2/);
 const why=ask('why that one?');
 assert.match(why,/Goal 3 .*walk/);
 assert.match(why,/Earlier unreported dates — 15 Dec. Conflicting dates — 16 Dec/);
 assert.match(why,/Reported misses — 17 Dec/);
 assert.match(ask('also skip Saturday'),/short by 1/);
 assert.match(ask("what's at risk?"),/Cannot reach.*Goal 3/);
});
test('restoring today does not double-count reported days and the scenario stays intact',()=>{
 const {ask}=fixture();
 ask('plan weekly goals without today and Friday');
 const r=ask('which day should I free up?');
 assert.match(r,/Most helpful date — 18 Dec/);
 assert.match(r,/Back in reach on open days alone — Goal 1/);
 assert.match(r,/One day closer but still short on open days — Goal 3/);
 assert.match(ask('why goal 2?'),/Open dates — 19 Dec, 20 Dec/);
 assert.match(ask('make Friday available again'),/Unavailable in this example — 17 Dec\./);
});
test('tied options and ambiguous references do not invent a winner',()=>{
 const {ask,data}=fixture();
 data.items[2]={...data.items[0],id:3,text:'walk three days a week'};
 ask('plan my weekly goals without Friday and Saturday');
 assert.match(ask('what is at risk?'),/Cannot reach.*Goal 1, Goal 3/);
 assert.match(ask('why that one?'),/Which goal/);
 assert.match(ask('which one day should I restore?'),/Equally helpful options — 18 Dec, 19 Dec/);
});
test('follow-ups after a plan retain the selected goal and reject stale comparisons',()=>{
 const {ask,data,d,tick}=fixture();
 ask('rank my weekly goals');
 ask('plan goal 1');
 assert.match(ask('how did you work that out?'),/Goal 1 .*journal/);
 assert.match(ask('what about goal 2?'),/Goal 2 .*study/);
 data.items[1].days.push(d-1);
 assert.match(ask('why that one?'),/reports changed/);
 ask('rank weekly goals by risk');
 tick(600000);
 assert.doesNotMatch(ask('why that one?'),/Open dates/);
});
