import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-coach.js';

function fixture(date=17){
 const d=Date.UTC(2026,11,date)/86400000;
 let now=new Date(2026,11,date,12).getTime();
 const data={items:[]};
 function add(text,kept=[],days=[],at=d-30,kind='goal'){
  const goal={id:data.items.length+1,kind,text,at,kept,days};
  data.items.push(goal);return goal;
 }
 const coach=C.create({u:'alex',now:()=>now,store:()=>({
  getItem:()=>JSON.stringify(data),setItem:()=>assert.fail('ranking must be read only')
 })});
 return {d,data,add,tick:n=>now+=n,ask(q){coach.heard(q);return coach.turn(q)?.text||'';}};
}
test('spare days reflect each goal separately, with tied priorities and stable saved numbers',()=>{
 const {d,add,ask}=fixture();
 add('journal five days a week',[d-1,d-1,d+1]);
 add('read notes',[],[],d-4,'habit');
 add('stretch four days a week',[d]);
 add('walk two days a week');
 add('practice one day a week',[d-2]);
 add('study twice weekly');
 const reply=ask('which goal has the least spare days?');
 assert.match(reply,/Tied for fewest spare days — Goal 1, Goal 3/);
 assert.match(reply,/4 more needed, 4 open, 0 spare. Latest start 17 Dec/);
 assert.match(reply,/3 more needed, 3 open, 0 spare. Latest start 18 Dec/);
 assert.match(reply,/Already met — Goal 5/);
 assert.match(reply,/goal numbers 6/);
 const today=ask('what needs doing today?');
 assert.match(today,/open days — Goal 1\./);
 assert.match(today,/wait until tomorrow — Goal 4/);
 assert.match(today,/already reported today and still reachable — Goal 3/i);
 assert.match(ask('plan the top goal'),/Tied — Goal 1, Goal 3/);
 assert.match(ask('plan goal 3'),/Every open day/);
 assert.match(ask('can i skip today?'),/already has a report/);
});
test('separate uncertain history from unreachable goals and show original dates',()=>{
 const {d,add,ask}=fixture();
 add('journal six days a week',[d-1],[d-1,d-2]);
 add('walk seven days a week',[],[],d);
 add('read two days a week');
 const reply=ask('rank my weekly goals');
 assert.match(reply,/Fewest spare days — Goal 3/);
 assert.match(reply,/Goal 1 .*needs 2 confirmed from unresolved reports/);
 assert.match(reply,/Goal 2 .*short by 3/);
 assert.match(ask('which reports need checking?'),/without reports 14 Dec\. Conflicting dates 16 Dec/);
 assert.match(ask('plan the top goal'),/One possible schedule/);
});
test('Sunday has at most one remaining opening per target',()=>{
 const {d,add,ask}=fixture(20);
 add('journal two days a week',[d-1]);
 add('walk one day a week',[],[d],d);
 const reply=ask('prioritise my weekly goals');
 assert.match(reply,/1 more needed, 1 open, 0 spare. Latest start 20 Dec/);
 assert.match(reply,/short by 1/);
 assert.match(ask('why that order?'),/Confirmed — 19 Dec/);
});
test('paused, changed, expired or interrupted comparisons cannot disclose stale ranking evidence',()=>{
 const {d,add,ask,data,tick}=fixture();
 const goal=add('journal four days a week',[d-1]);
 ask('rank my weekly goals');goal.days.push(d);
 assert.match(ask('why that order?'),/reports changed/);
 ask('rank my weekly goals');tick(3600000);
 assert.doesNotMatch(ask('why that order?'),/journal/);
 ask('rank my weekly goals');ask('what time is it?');
 assert.doesNotMatch(ask('why that order?'),/journal/);
 ask('rank my weekly goals');data.paused=true;
 assert.match(ask('show unresolved reports'),/paused/);
});
