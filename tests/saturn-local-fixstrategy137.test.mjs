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

test('combine assumptions in one request and undo or redo the group together',async()=>{
  const {ask,counts}=await fixture(),baseline=counts();
  assert.match((await ask('what if rules one and two both passed?')).text,/long · 2 of 2/);
  assert.match((await ask('undo scenario edit')).text,/Back to the actual check/);
  assert.match((await ask('redo scenario edit')).text,/long · 2 of 2/);
  assert.deepEqual(counts(),baseline);
});

test('correct multiple outcomes in place and preserve unrelated assumptions',async()=>{
  const {ask}=await fixture();
  await ask('what if rule one failed, rule two passed and rule three passed');
  await ask('actually, I meant rule two failed and rule one passed');
  assert.match((await ask('list scenario assumptions')).text,/1\. Rule 1 — pass.*2\. Rule 2 — fail.*3\. Rule 3 — pass/s);
  assert.match((await ask('undo my last scenario correction')).text,/Rule 1, condition 1 .*assumed no/s);
  await ask('remove assumption two');
  assert.doesNotMatch((await ask('show scenario assumptions')).text,/Rule 2/);
  assert.equal((await ask('redo scenario change')).ok,false);
});

test('one bad or overlapping clause invalidates the entire proposal',async()=>{
  const {env,ask}=await fixture();
  await ask('what if rule 2 passed');
  assert.equal((await ask('and if rule 1 passed and rule 99 failed')).ok,false);
  assert.equal((await ask('what if rule 1 passed and condition 1 in rule 1 failed')).ok,false);
  assert.doesNotMatch((await ask('show scenario assumptions')).text,/Rule 1/);
  assert.equal(strategy.hasFollowup('what if rule 1 passed and execute the plan',env),false);
});

test('a duplicate target requires an explicit assumption number',async()=>{
  const {ask}=await fixture();
  await ask('what if rule one passed');
  await ask('and if rule one failed');
  assert.match((await ask('I meant rule one passed')).text,/Choose the exact assumption/);
  assert.equal((await ask('change assumption 9 to rule 2 passed')).ok,false);
  await ask('replace assumption two with rule two passed');
  assert.match((await ask('show scenario')).text,/long · 2 of 2/);
  await ask('change assumption one to failed');
  assert.match((await ask('show scenario')).text,/long · 1 of 2/);
});

const compound='Buy when the close is above the 20 EMA and the 50 EMA.';
test('clarifying a condition resumes the full request without losing the other rule',async()=>{
  const {ask,env}=await fixture(compound);
  assert.match((await ask('what if rule 2 passed and rule 1 failed')).text,/Which condition/);
  assert.equal(strategy.hasFollowup('show scenario',env),false);
  assert.match((await ask('which conditions again?')).text,/Rule 1/);
  assert.equal((await ask('condition nine')).ok,false);
  assert.match((await ask('condition two')).text,/Rule 1, condition 2 .*assumed no.*Rule 2, condition 1 .*assumed yes/s);
  assert.match((await ask('undo scenario edit')).text,/Back to the actual check/);
});

test('cancelling, changing topic or reaching expiry retires the clarification',async()=>{
  const {ask,env,advance}=await fixture(compound);
  for(const action of ['cancel scenario edit','explain rule 2','expire']){
    await ask('what if rule one failed');
    assert.equal(strategy.hasFollowup('condition one',env),true);
    if(action==='expire')advance();else await ask(action);
    assert.equal(strategy.hasFollowup('condition one',env),false);
  }
});

test('clear discards history and an edited source prevents redo',async()=>{
  const {ask,env,edit}=await fixture();
  await ask('what if rules one and two passed');
  await ask('clear scenario');
  assert.equal(strategy.hasFollowup('undo scenario edit',env),false);
  await ask('what if rule one passed');
  await ask('undo scenario edit');
  edit();
  assert.equal((await ask('redo scenario edit')).ok,false);
});
