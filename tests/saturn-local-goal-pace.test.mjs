import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-coach.js';

function fixture(date=17,target=3){
 const d=Date.UTC(2026,11,date)/86400000;
 const goal={kind:'goal',id:1,text:'journal '+target+' days a week',at:d-30,kept:[d-1],days:[]};
 const data={items:[goal]};
 const coach=C.create({u:'alex',now:()=>new Date(2026,11,date,12).getTime(),store:()=>({
  getItem:()=>JSON.stringify(data),setItem:()=>assert.fail('schedule must stay hypothetical')
 })});
 return {d,goal,data,ask(q){coach.heard(q);return coach.turn(q)?.text||'';}};
}

test('Thursday plan exposes slack, earliest finish and latest start without logging today',()=>{
 const {ask}=fixture();
 const r=ask('Can I still reach goal 1 this week?');
 assert.match(r,/Today is still open.*\nYou can leave 2 open days/);
 assert.match(r,/Earliest possible finish — Friday 18 Dec.*Latest possible start — Saturday 19 Dec/);
 assert.match(ask('what if I miss tomorrow?'),/One possible schedule — Thursday 17 Dec, Saturday 19 Dec/);
 assert.match(ask('can I take Saturday off?'),/One possible schedule — Thursday 17 Dec, Friday 18 Dec/);
 assert.match(ask('show weekly evidence'),/Unreported — .*17 Dec/);
});

test('open days exclude reported days, past gaps and unresolved conflicts',()=>{
 const {d,goal,ask}=fixture(17,5);
 goal.days=[d,d-1];
 assert.match(ask('when can I finish goal 1?'),/only 3 open days remain.*\n.*2 confirmed days from unresolved reports — 14 Dec, 15 Dec, 16 Dec/);
 assert.match(ask('can I skip today?'),/already has a report/);
 assert.match(ask('what if I skip Tuesday?'),/outside/);
 goal.at=d;
 assert.match(ask('can I still catch up?'),/Choose a saved coaching goal by number/);
 assert.match(ask('when can I finish goal 1?'),/fall short by 2/);
 assert.match(ask('can I still catch up?'),/fall short by 2/);
});

test('Sunday is the final opportunity and yesterday cannot be moved into the next week',()=>{
 const {d,goal,ask}=fixture(20,2);
 assert.match(ask('can I still meet goal 1?'),/need them all.*\n.*Sunday 20 Dec/);
 assert.match(ask('can I skip tomorrow?'),/outside/);
 goal.kept.push(d);
 assert.match(ask('how many days can I miss?'),/already met/);
 ask('what about last week?');
 assert.match(ask('can I still catch up?'),/week is over/);
 assert.match(ask('plan the rest of this week'),/already met/);
});

test('schedule follow-ups cannot survive an unrelated question or a pause',()=>{
 const {ask,data}=fixture();
 ask('review goal 1 this week');
 ask('what time is it?');
 assert.doesNotMatch(ask('can I skip Sunday?'),/possible schedule/);
 ask('review goal 1 this week');
 data.paused=true;
 assert.match(ask('when do I need to start?'),/paused/);
});
