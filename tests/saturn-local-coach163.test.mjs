import test from 'node:test';
import assert from 'node:assert/strict';
import coach from '../assets/saturn-coach.js';

function fixture(){
 const date=n=>Date.UTC(2026,11,n)/86400000;
 let clock=new Date(2026,11,30,12).getTime(),writes=0;
 const goal={kind:'goal',id:1,text:'journal six days a week',works:'open my notebook',at:date(1),
   kept:[7,9,10,11,12,13,15,16,21,28].map(date),days:[8,14,17,29].map(date)};
 const data={items:[goal]};
 const api=coach.create({u:'local',now:()=>clock,store:()=>({
   getItem:()=>JSON.stringify(data),setItem:(_,v)=>{writes++;data.told=JSON.parse(v).told;}
 })});
 const ask=q=>{
  assert.ok(api.ownsPractice(q),q);
  api.heard(q);
  const reply=api.practiceFollowup(q);
  assert.equal(reply?.private,true,q);
  return reply.text;
 };
 return {goal,api,ask,date,writes:()=>writes,tick:ms=>clock+=ms};
}
const open='compare my weekly pace for goal one';
test('use only early evidence to match, then classify later outcome and explain exclusions',()=>{
 const {ask,writes}=fixture();
 assert.match(ask(open),/Before Wednesday .*1 confirmed.*2 matching weeks.*7 Dec .*met.*14 Dec .*missed/s);
 assert.match(ask('show pace exclusions'),/30 Nov .*tracking began later.*21 Dec .*unclear early reports.*22 Dec/s);
 assert.match(ask('which days helped?'),/Wednesday .*2 confirmed.*Thursday .*1 confirmed, 1 missed.*Friday .*1 confirmed, 0 missed, 1 unclear/s);
 assert.equal(writes(),0);
});
test('map weekdays to open dates and preserve a filtered selection after reaching the boundary',()=>{
 const {ask,goal,date,writes}=fixture();
 goal.days.push(date(30));
 ask(open);
 assert.match(ask('first met matching week'),/7 Dec .*met/);
 assert.match(ask('next matching week'),/Selection unchanged/);
 const mapped=ask('map that week');
 assert.match(mapped,/Same weekday options .*31 Dec.*1 Jan.*1 more needed.*open my notebook.*No reports or reminders changed/s);
 assert.doesNotMatch(mapped,/Same weekday options .*30 Dec/);
 assert.equal(writes(),0);
});
test('timely reminder includes a read-only follow-up and respects the existing cooldown',()=>{
 const {api,ask,writes}=fixture();
 assert.match(api.suggest({session:{}}),/1 of 6 confirmed.*all 5 remaining days.*show similar weeks/s);
 assert.match(ask('show similar weeks'),/2 matching weeks/);
 assert.equal(api.suggest({session:{}}),'');
 assert.equal(writes(),1);
 const done=fixture();
 done.goal.text='journal one day a week';
 assert.equal(done.api.suggest({session:{}}),'');
});
test('never substitute missing evidence or preserve stale goal details',()=>{
 const {goal,date,ask}=fixture();
 goal.kept.push(date(29));
 assert.match(ask(open),/No reliable starting comparison.*Conflicting .*29 Dec/);
 goal.kept.pop();
 assert.match(ask('show pace exclusions'),/expired or the reports changed/);
 const f=fixture();
 f.ask(open);f.tick(120001);
 assert.match(f.ask('show similar weeks'),/expired/);
});
