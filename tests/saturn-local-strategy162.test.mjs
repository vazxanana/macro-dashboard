import {test} from 'node:test';
import assert from 'node:assert/strict';
import strategy from '../assets/saturn-strategy.js';

async function fixture(first='Buy when the candle closes bullish.',second='Buy when the close is above the previous candle high.'){
  let text='Gold, 1h.\n- '+first+'\n- ' +second+'\n- Exit longs when price closes below the 20 EMA.';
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
const bullish='Buy when the candle closes bullish.';
const averages='Buy when the close is above the 20 EMA and the 50 EMA.';
test('rank repeated conditions across active search results without moving the filtered passage',async()=>{
  const {ask,counts,env}=await fixture(bullish,bullish),before=counts();
  await ask('find candle in my strategy');
  await ask('first failed source match');
  assert.equal(strategy.hasFollowup('which checks repeat across these matches?',env),true);
  const review=await ask('which checks repeat across these matches?');
  assert.match(review.text,/1 repeated check label.*bullish.*matches 1, 2/s);
  assert.equal(review.view.rows.length,2);
  assert.match((await ask('first occurrence of that check')).text,/Occurrence 1 of 2 .*source match 1/);
  assert.match((await ask('next occurrence of that check')).text,/source match 2/);
  assert.equal((await ask('next occurrence of that check')).ok,false);
  assert.match((await ask('current occurrence of that check')).text,/source match 2/);
  assert.match((await ask('current source match')).text,/Source match 1 of 2/);
  assert.deepEqual(counts(),before);
});
test('blocked matches derive from actual outcomes and repeated observations are disclosed',async()=>{
  const {ask}=await fixture(bullish,bullish);
  await ask('what if rule one passed');
  await ask('find candle in my strategy');
  const answer=await ask('which check blocked the most matches?');
  assert.match(answer.text,/Most affected passages .*2.*hypothetical changes excluded.*2 sole failures.*share the same candle/s);
  assert.match((await ask('did that repeated check pass?')).text,/Match 1 .*no .*Match 2 .*no /s);
});
test('walk distinct labels with missing warmup evidence and retain text browsing after expiry',async()=>{
  const {ask,advance,edit}=await fixture(averages,averages);
  await ask('find EMA in my strategy');
  assert.match((await ask('list repeated checks')).text,/2 repeated check labels/);
  assert.match((await ask('next repeated check')).text,/Repeated check 2/);
  assert.equal((await ask('next repeated check')).ok,false);
  assert.match((await ask('did that repeated check pass?')).text,/2 missing readings/);
  assert.match((await ask('show shared blockers')).text,/No repeated check recorded a failure/);
  advance();
  assert.match((await ask('did that repeated check pass?')).text,/recent check/);
  assert.match((await ask('show repeated check one')).text,/Repeated check 1/);
  edit();
  assert.match((await ask('show its sources')).text,/document changed/);
});
test('opposite decisions stay separate and starting another search drops the occurrence context',async()=>{
  const {ask,env}=await fixture(bullish,'Sell when the candle closes bullish.');
  await ask('find candle in my strategy');
  assert.match((await ask('show repeated conditions')).text,/No resolved check label repeats/);
  await ask('find EMA in my strategy');
  assert.equal(strategy.hasFollowup('next occurrence of that check',env),false);
});
