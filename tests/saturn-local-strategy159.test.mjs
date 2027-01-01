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
test('source search uses actual observations, separate unknowns and stable global numbering',async()=>{
  const {env,ask,counts}=await fixture(),before=counts();
  await ask('what if rule one passed');
  await ask('find candle in my strategy');
  assert.equal(strategy.hasFollowup('did that passage pass?',env),true);
  const checked=await ask('did that passage pass?');
  assert.match(checked.text,/Last actual check on XAU .*NOT MET/);
  assert.match(checked.view.rows[0].quote,/bullish/);
  assert.match((await ask('summarize source matches by status')).text,/1 failed, 1 unknown.*failed · source matches 1.*unknown · source matches 2/s);
  assert.match((await ask('next unknown source match')).text,/Source match 2 of 2.*UNKNOWN/s);
  assert.equal((await ask('next source match')).ok,false);
  assert.match((await ask('previous failed source match')).text,/Source match 1 of 2.*NOT MET/s);
  assert.deepEqual(counts(),before);
});
test('compare same source anchor over measured checks, require a second snapshot',async()=>{
  const {env,ask}=await fixture();
  await ask('search my playbook for candle');
  assert.match((await ask('which source matches changed?')).text,/two checks/);
  env.candles=()=>[{time:env.now()/1000-3600,open:9,close:10,low:8,high:11}];
  await ask('check again');
  assert.match((await ask('which source matches changed?')).text,/Match 1 · not met → met/);
  assert.match((await ask('first newly passing strategy match')).text,/Previous → latest · not met → met.*Previously no/s);
  assert.match((await ask('what changed for that match?')).text,/not met → met/);
  assert.match((await ask('last unchanged source match')).text,/unknown → unknown/);
});
test('do not report a measurement for text with no rule or read an old chart after a switch',async()=>{
  const {ask,env,advance}=await fixture();
  await ask('find gold in my strategy');
  assert.match((await ask('only unchecked source matches')).text,/Unchecked passage/);
  env.chartState=()=>({market:'xau',frame:'1m',ready:true});
  assert.match((await ask('did that match pass?')).text,/same chart/);
  await ask('all source matches');
  env.chartState=()=>({market:'xau',frame:'1h',ready:true});
  advance();
  assert.match((await ask('did that match pass?')).text,/recent check/);
  assert.equal((await ask('current source match')).ok,true);
});
test('inspection revalidates the library and rejects changes before displaying evidence',async()=>{
  const {ask,edit}=await fixture();
  await ask('find candle in my strategy');
  edit();
  assert.match((await ask('first failed source match')).text,/document changed/);
});
