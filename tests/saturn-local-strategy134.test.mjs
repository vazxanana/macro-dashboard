import {test} from 'node:test';
import assert from 'node:assert/strict';
import strategy from '../assets/saturn-strategy.js';

async function fixture(first='Buy when the candle closes bullish.'){
  let text='Gold, 1h.\n- '+first+'\n- Buy when the close is above the previous candle high.\n- Exit longs when price closes below the 20 EMA.';
  let saved={},reads=0,writes=0,now=Date.UTC(2026,11,30,12);
  const api=async b=>b.action==='companionList'?{files:[{id:'f',name:'plan.md',indexed:true}]}:{id:'f',text};
  const env={now:()=>now,load:()=>structuredClone(saved),save:v=>{writes++;saved=structuredClone(v);},
    chartState:()=>({market:'xau',frame:'1h',ready:true}),candles:()=>{reads++;return [
      {time:now/1000-3600,open:10,close:9,low:8,high:11}
    ];}};
  const ask=q=>strategy.turn(q,env,api)?.run();
  await ask('read my strategy');
  await ask('approve the rules');
  const actual=await ask('check my strategy');
  const counts=()=>[reads,writes];
  return {env,ask,actual,counts,advance:()=>now+=300000,edit:()=>text+='\n- Buy on an inside bar.'};
}

test('scenario keeps the actual report intact, separates exits and does not refetch candles or persist',async()=>{
  const {ask,actual,counts}=await fixture(),before=counts();
  assert.match(actual.text,/Rule 1 .*NOT MET/);
  const first=await ask('What if rule one passed?');
  assert.match(first.text,/observed no, assumed yes/);
  assert.match(first.text,/Rule 2 .*UNKNOWN/);
  assert.match(first.text,/long · 1 of 2/);
  const second=await ask('and if rule 2 passes too');
  assert.match(second.text,/observed unknown, assumed yes/);
  assert.match(second.text,/long · 2 of 2/);
  assert.match(second.text,/Rule 3 \(exit\) — UNKNOWN/);
  assert.match((await ask('undo last assumption')).text,/long · 1 of 2/);
  assert.match((await ask('show actual results')).text,/Rule 1 .*NOT MET/);
  assert.deepEqual(counts(),before);
});

test('replace a hypothesis and reject invalid labels without disturbing existing assumptions',async()=>{
  const {ask}=await fixture();
  await ask('what if rule one passed?');
  assert.match((await ask('what if rule 1 failed instead')).text,/observed no, assumed no/);
  assert.equal((await ask('what if rule 42 passed')).ok,false);
  assert.equal((await ask('what if condition two in rule one passed')).ok,false);
  assert.match((await ask('show the scenario')).text,/observed no, assumed no/);
  assert.match((await ask('undo last assumption')).text,/Back to the actual check/);
});

test('a compound rule can have one overridden condition without hiding gaps in the other',async()=>{
  const {ask}=await fixture('Buy when the close is above the 20 EMA and the 50 EMA.');
  assert.match((await ask('what if rule one failed')).text,/Which condition/);
  assert.match((await ask('what if condition one of rule one passed')).text,/Rule 1 .*UNKNOWN/);
  assert.match((await ask('and if condition 2 in rule 1 passes')).text,/Rule 1 .*— MET/);
});

test('rechecking, losing focus or expiry invalidates assumptions',async()=>{
  const {env,ask,advance}=await fixture();
  const active=()=>strategy.hasFollowup('show scenario',env);
  await ask('what if rule one passed');
  assert.equal(active(),true);
  assert.equal(strategy.hasFollowup('what if rule 1 passed and apply my strategy',env),false);
  await ask('check again');
  assert.equal(active(),false);
  await ask('what if rule 1 passed');
  advance();
  assert.equal(active(),false);
  await ask('check my strategy');
  await ask('what if rule one passed');
  strategy.release(env);
  assert.equal(active(),false);
});

test('a changed source invalidates scenario review',async()=>{
  const {ask,edit}=await fixture();
  await ask('what if rule 1 passed');
  edit();
  assert.equal((await ask('review the scenario')).ok,false);
});
