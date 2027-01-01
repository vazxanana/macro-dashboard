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
test('isolate a repeated check without consuming earlier assumptions or moving the search',async()=>{
  const {ask,env,counts}=await fixture(bullish,bullish);
  await ask('what if rule one passed');
  await ask('find candle in my strategy');
  const before=counts();
  assert.equal(strategy.hasFollowup('what if repeated check one passed?',env),true);
  const review=await ask('what if repeated check one passed?');
  assert.match(review.text,/2 of 2 would change.*recorded not met.*If passed → met.*If failed → not met/s);
  assert.match(review.view.rows[0].head,/Match 1 .*rule 1/);
  assert.match((await ask('next affected match')).text,/Match 2 .*rule 2/);
  assert.equal((await ask('next affected match')).ok,false);
  assert.match((await ask('explain that impact')).text,/Match 2 .*rule 2/);
  assert.match((await ask('current source match')).text,/Source match 1 of 2/);
  assert.deepEqual(counts(),before);
});
test('differentiate an already failed requirement from a change to the actual status',async()=>{
  const {ask}=await fixture(bullish,bullish);
  await ask('find candle in my strategy');
  await ask('list repeated checks');
  assert.match((await ask('what if that repeated check failed everywhere?')).text,/0 of 2 would change/);
  assert.match((await ask('first unaffected match')).text,/Match 1 .*recorded not met/);
  assert.match((await ask('compare both outcomes for that check')).text,/2 of 2 would change/);
  assert.match((await ask('last sensitive passage')).text,/Match 2 .*rule 2/);
  assert.match((await ask('which repeated check matters most?')).text,/Largest effect .*2 comparable passages/);
});
test('missing observations do not become hypothetical passes and stale evidence is rejected',async()=>{
  const {ask,advance}=await fixture(averages,averages);
  await ask('find EMA in my strategy');
  assert.match((await ask('what if repeated check one passed?')).text,/0 of 2 would change.*No substitution for a missing reading/s);
  assert.match((await ask('last uncertain match')).text,/Match 2 .*Missing readings/s);
  assert.match((await ask('rank repeated checks by impact')).text,/No repeated check alone changes/);
  advance();
  assert.match((await ask('first uncertain match')).text,/recent check/);
});
test('preserve a valid selection across bad check numbers and reject changed documents',async()=>{
  const {ask,edit}=await fixture(bullish,bullish);
  await ask('find candle in my strategy');
  await ask('what if repeated check one passed?');
  assert.equal((await ask('what if repeated check two passed?')).ok,false);
  assert.match((await ask('current affected match')).text,/Match 1 .*rule 1/);
  edit();
  assert.match((await ask('first affected match')).text,/document changed/);
});
