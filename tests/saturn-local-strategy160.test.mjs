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
test('compare global hits despite the status filter and keep the search position',async()=>{
  const {env,ask,counts}=await fixture(),before=counts();
  await ask('find candle in my strategy');
  await ask('first failed source match');
  assert.equal(strategy.hasFollowup('compare this match with the next one',env),true);
  const pair=await ask('compare this match with the next match');
  assert.equal(pair.view.rows.length,2);
  assert.match(pair.view.rows[0].quote,/bullish/);
  assert.match(pair.view.rows[1].quote,/previous candle high/);
  assert.match(pair.text,/0 shared check labels.*2 unmatched check labels/s);
  assert.match((await ask('compare their actual results')).text,/match 1 · NOT MET.*match 2 · UNKNOWN/s);
  assert.match((await ask('swap them')).text,/Source matches 2 and 1/);
  assert.match((await ask('open the right passage in context')).text,/Right · match 1/);
  assert.match((await ask('current source match')).text,/Source match 1 of 2.*failed/s);
  assert.deepEqual(counts(),before);
});
test('compare shared checks with additional requirements and distinguish opposite sides',async()=>{
  const {ask}=await fixture('Buy when the close is above the 20 EMA and the 50 EMA.','Buy when the close is above the 20 EMA.');
  await ask('find EMA in my strategy');
  await ask('compare source matches one and two');
  assert.match((await ask('what do they share?')).text,/1 shared check label.*20 EMA/s);
  assert.match((await ask('show the differences')).text,/Left only.*50 EMA/s);
  assert.match((await ask('keep the first match and try match three')).text,/Source matches 1 and 3.*different sides or entry and exit/s);
  assert.equal((await ask('compare source matches one and one')).ok,false);
  assert.match((await ask('repeat the source comparison')).text,/Source matches 1 and 3/);
});
test('cite contradicting checks and keep actual results distinct from a hypothetical',async()=>{
  const {ask,advance}=await fixture(undefined,'Buy when the candle closes bearish.');
  await ask('what if rule one passed');
  await ask('find candle in my strategy');
  await ask('compare strategy matches one and two');
  assert.match((await ask('can they both pass together?')).text,/above and below its open/);
  assert.match((await ask('did they both pass?')).text,/hypothetical changes excluded.*NOT MET.*match 2 · MET/s);
  advance();
  assert.match((await ask('compare their actual results')).text,/recent check/);
  assert.match((await ask('show the differences')).text,/2 unmatched check labels/);
});
test('new searches drop pair context and a changed document cannot return either quote',async()=>{
  const {env,ask,edit}=await fixture();
  await ask('find candle in my strategy');
  await ask('compare source matches one and two');
  await ask('find gold in my strategy');
  assert.equal(strategy.hasFollowup('swap them',env),false);
  assert.match((await ask('compare source matches one and two')).text,/only one match/);
  await ask('find candle in my strategy');
  await ask('compare source matches one and two');
  edit();
  assert.match((await ask('show the differences')).text,/document changed/);
});
