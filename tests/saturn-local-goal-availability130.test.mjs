import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-coach.js';

function fixture(date=17){
 const d=Date.UTC(2026,11,date)/86400000;
 let now=new Date(2026,11,date,12).getTime();
 const data={items:[
  {kind:'goal',id:1,text:'journal three days a week',at:d-10,kept:[d-1],days:[]},
  {kind:'goal',id:2,text:'study two days a week',at:d-10,kept:[d],days:[]},
  {kind:'goal',id:3,text:'walk four days a week',at:d,kept:[],days:[]}
 ]};
 const coach=C.create({u:'alex',now:()=>now,store:()=>({
  getItem:()=>JSON.stringify(data),setItem:()=>assert.fail('availability never changes memory')
 })});
 return {d,data,tick:n=>now+=n,ask(q){coach.heard(q);return coach.turn(q)?.text||'';}};
}
test('multiple exclusions change each deadline and produce a combined schedule',()=>{
 const {ask}=fixture();
 const r=ask('Plan my weekly goals without Friday and Sunday.');
 assert.match(r,/Unavailable in this example — 18 Dec, 20 Dec/);
 assert.match(r,/Goal 1 .*2 more needed, 2 open, 0 spare. Latest start 17 Dec/);
 assert.match(r,/Goal 2 .*1 more needed, 1 open, 0 spare. Latest start 19 Dec/);
 assert.match(r,/Goal 3 .*short by 2/);
 const combined=ask('show my schedule');
 assert.match(combined,/Thursday 17 Dec — Goal 1\./);
 assert.match(combined,/Saturday 19 Dec — Goal 1, Goal 2/);
 assert.doesNotMatch(combined,/Friday 18 Dec —|Sunday 20 Dec —/);
 assert.match(ask('plan goal 1'),/One possible schedule — 17 Dec, 19 Dec/);
});
test('add and restore exclusions, deduplicate aliases and keep existing reports',()=>{
 const {ask}=fixture();
 ask('Rank my weekly goals');
 assert.match(ask("what if I'm busy on Friday, tomorrow and Sunday?"),/18 Dec, 20 Dec\./);
 assert.match(ask('also skip today'),/17 Dec, 18 Dec, 20 Dec/);
 assert.match(ask('what needs doing today?'),/Today is excluded/);
 assert.match(ask('make Friday available again'),/17 Dec, 20 Dec/);
 assert.match(ask('why that order?'),/Confirmed — 17 Dec. Today is excluded/);
 assert.match(ask('clear unavailable days'),/Using all remaining days/);
});
test('missing reports cannot silently complete a goal and no exclusion rolls into another week',()=>{
 const {ask}=fixture();
 const r=ask('plan weekly goals without today and the weekend');
 assert.match(r,/Goal 1 .*needs 1 confirmed from unresolved reports/);
 assert.match(ask('plan goal 1'),/Check unresolved dates — 14 Dec, 15 Dec/);
 assert.match(ask('also skip Tuesday'),/Choose dates between today and Sunday/);
 const sunday=fixture(20);
 assert.match(sunday.ask('plan weekly goals without tomorrow'),/Choose dates between today and Sunday/);
 assert.match(sunday.ask('plan weekly goals without Friday or Saturday'),/Name each day separately/);
});
test('expired, changed, paused or interrupted scenarios cannot carry old exclusions',()=>{
 const {ask,tick,data,d}=fixture();
 const start=()=>ask('plan weekly goals without Friday');
 start();tick(3600000);assert.doesNotMatch(ask('show my schedule'),/Unavailable in this example/);
 start();ask('hello');assert.doesNotMatch(ask('also skip Monday'),/Unavailable in this example/);
 start();data.items[0].days.push(d-1);assert.match(ask('show my schedule'),/reports changed/);
 start();data.paused=true;assert.match(ask('plan goal 1'),/paused/);
});
