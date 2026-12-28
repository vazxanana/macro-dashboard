import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {talk35} from './helpers/talk.mjs';
import {historyPage} from './helpers/setupHistory55.mjs';

async function session(t){
 const p=historyPage(),answers=[];
 const f=await talk35(false,{speechChart:()=>p.state,receipt:async q=>{
  const plan=tasks.planContext(q,p.env)||tasks.plan(q);
  assert.ok(plan,q);
  const reply=await tasks.run(plan,p.env);answers.push(reply.text);return reply;
 }});
 t.after(()=>f.live.dispose());
 return {...f,answers,layers:p.layers};
}
test('What happened then uses the selected retest and horizon without an extra 1300 ms',async t=>{
 const f=await session(t);
 await f.voice('Compare both retests over the last twenty bars after one candle');
 await f.voice('Show only supply');
 assert.match(await f.voice('Older retest'),/supply retest 17 completed/i);
 const response=await f.voice('What happened then.');
 assert.equal(f.scheduled.has(1300),false);
 assert.match(response,/after 1 candle.*supply/i);
 assert.deepEqual(f.layers,[]);
});
test('A bare follow-up goes through immediately even without punctuation',async t=>{
 const f=await session(t);
 await f.voice('Show the previous demand retest');
 assert.match(await f.voice('what happened then'),/after 5 candles.*higher/i);
 assert.equal(f.scheduled.has(1300),false);
});
test('A trailing pause or chart action still requests a continuation',async t=>{
 const fresh=await session(t);
 assert.equal(await fresh.voice('What happened then'),'');
 assert.equal(fresh.scheduled.has(1300),true);
 assert.deepEqual(fresh.asked,[]);
 for(const phrase of ['What happened then,','What happened then…','Show the previous retest then','What happened then and']){
  const f=await session(t);
  await f.voice('Show the previous demand retest');
  assert.equal(await f.voice(phrase),'');
  assert.equal(f.scheduled.has(1300),true);
  assert.equal(f.asked.length,1);
 }
});
test('Undo and redo reach the history correction without touching the chart',async t=>{
 const f=await session(t);
 for(const [command,size] of [['compare both retests',100],['I meant the last twenty candles',20],['undo that change',100],['redo that change',20]]){
  await f.voice(command);
  assert.equal(f.asked.at(-1),command);
  assert.match(f.answers.at(-1),new RegExp(size+' completed candles','i'));
 }
 assert.deepEqual(f.layers,[]);
});
