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

test('compare two branches and drill into saved sources without refreshing or changing the working assumptions',async()=>{
  const {ask,counts}=await fixture(),start=counts();
  await ask('what if rule one passed?');
  assert.match((await ask('pin this scenario')).text,/pinned for this check only/);
  await ask('what if rule two passed?');
  assert.match((await ask('compare scenarios')).text,/Rule status changes — 2.*met → not met.*unknown → met/s);
  assert.match((await ask('first changed scenario rule')).text,/Rule 1.*extracted line 2.*bullish.*pass from pinned assumption 1 → fail from observed check/s);
  assert.match((await ask('compare pinned scenario with actual results')).text,/observed check.*Rule status changes — 1/s);
  assert.match((await ask('next changed scenario rule')).text,/Rule 2.*unknown from observed check → pass from working assumption 1/s);
  assert.equal((await ask('next changed scenario rule')).ok,false);
  assert.match((await ask('current scenario rule')).text,/Rule 2/);
  assert.match((await ask('list scenario assumptions')).text,/1\. Rule 2/);
  assert.deepEqual(counts(),start);
});
test('restore and undo a pinned scenario independently of the approved rules',async()=>{
  const {ask,counts}=await fixture(),start=counts();
  await ask('what if rule one passed');
  await ask('pin scenario');
  await ask('what if rule two passed');
  assert.equal((await ask('pin this scenario')).ok,false);
  assert.match((await ask('restore the pinned scenario?')).text,/Nothing changed/);
  assert.match((await ask('list scenario assumptions')).text,/Rule 2/);
  await ask('restore the pinned scenario');
  assert.match((await ask('list scenario assumptions')).text,/Rule 1/);
  await ask('undo scenario edit');
  assert.match((await ask('list scenario assumptions')).text,/Rule 2/);
  await ask('replace the pinned scenario');
  assert.match((await ask('show pinned scenario')).text,/Rule 2/);
  await ask('unpin the scenario');
  assert.equal((await ask('compare scenarios')).ok,false);
  assert.deepEqual(counts(),start);
});
test('distinguish evidence-only changes and keep pending condition questions through comparisons',async()=>{
  const {ask}=await fixture();
  await ask('what if rule one failed');
  await ask('pin this scenario');
  await ask('show actual results');
  assert.match((await ask('compare scenarios')).text,/same values, different evidence/);
  const p=await fixture('Buy when the close is above the 20 EMA and the 50 EMA.');
  await p.ask('what if rule one passed');
  await p.ask('pin this scenario');
  await p.ask('what if rule one failed');
  assert.equal((await p.ask('restore the pinned scenario')).ok,false);
  await p.ask('compare scenarios');
  assert.match((await p.ask('condition two')).text,/condition 2.*assumed no/s);
});
test('expire pins after source changes, fresh checks or the original conversation timeout',async()=>{
  for(const change of ['edited','fresh','expired']){
    const p=await fixture();
    await p.ask('what if rule one passed');
    await p.ask('pin this scenario');
    if(change==='edited'){
      p.edit();
      assert.equal((await p.ask('compare scenarios')).ok,false);
    }else{
      if(change==='fresh')await p.ask('check my strategy');
      else p.advance();
      assert.equal(strategy.hasFollowup('compare scenarios',p.env),false);
    }
  }
});
