import {test} from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function fixture(goal='avoid chasing entries'){
 const data=new Map(),store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)});
 const c=Coach.create({u:'member',store,now:()=>Date.UTC(2026,1,11,16)});
 const ask=q=>{c.heard(q);return c.turn(q)?.text;};
 ask('add goal '+goal);
 const read=()=>JSON.parse(data.get('aureum.saturn.coach.v1:member')).items;
 return {ask,read};
}
test('hypotheticals, future intent, reports of others and questions never change either log',()=>{
 for(const q of ['I wondered if I chased today','I broke my rule if I chased today','If I chase today what should I do?',
  'I chased today?','I did it again?','I almost chased today','I plan to chase today','I will chase today',
  'I was going to chase today','I saw Mark chase today','I noticed my friend chased today','I saw someone chase today',
  'I heard they chased again today','I chased today lol','I chased today but I did not chase']){
  const p=fixture();const before=p.read();p.ask(q);
  assert.deepEqual(p.read(),before,q);
 }
});
test('explicit successes count toward matching goals and never as slips',()=>{
 for(const [goal,report] of [
  ['wait for confirmation','I waited for confirmation today'],
  ['wait for confirmation','Today I waited for confirmation'],
  ['wait for confirmation','I just waited for confirmation'],
  ['wait for confirmation','I waited for confirmation today on gold'],
  ['wait for confirmation','I was patient today'],
  ['journal trades','I journaled today'],
  ['follow my plan','I followed my plan today'],
  ['avoid chasing entries','I did not chase today']
 ]){
  const p=fixture(goal);p.ask(report);
  const [item]=p.read();assert.equal(item.days.length,0,report);assert.equal(item.kept.length,1,report);
 }
});
test('a direct confirmation report cannot log success against an unrelated recent goal',()=>{
 const p=fixture('wait for confirmation');p.ask('add goal Journal trades');
 p.ask('I waited for confirmation today');
 assert.deepEqual(p.read().map(r=>r.kept.length),[1,0]);
});
test('a real slip is counted once and speculation cannot change it',()=>{
 for(const [goal,q] of [['avoid chasing entries','I chased again today'],['wait for confirmation',"I didn't wait for confirmation today"],
  ['avoid overtrading','Today I overtraded'],['do not move my stop','I moved my stop again today'],
  ['journal trades','I skipped journaling today'],['wait for confirmation','I broke my rule today']]){
  const p=fixture(goal);p.ask(q);p.ask(q);p.ask('I waited for confirmation today?');
  const [item]=p.read();assert.equal(item.days.length,1,q);assert.equal(item.kept.length,0,q);
 }
});
