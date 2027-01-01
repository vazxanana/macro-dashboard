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
test('prioritize the smallest useful history and count shared bars only once',async()=>{
 const p=await fixture(),before=p.counts();
 const a=await p.ask('which strategy history should I load first with up to 1 extra candle?');
 assert.match(a.text,/1 of 1.*1 of 2 history-only.*Outside this budget • rules 3.*History alone cannot settle • rules 1/s);
 assert.match(a.text,/Rule 2 · line 3/);
 assert.deepEqual(a.view.actions,[]);
 const b=await p.ask('what if we have 19 more closed candles?');
 assert.match(b.text,/19 of 19.*2 of 2 history-only.*rules 2, 3/s);
 assert.deepEqual(p.counts(),before);
});
test('maintain directional scope and distinguish failed rules from insufficient history',async()=>{
 const p=await fixture();
 await p.ask('show warmup priorities for long entries with 0 candles');
 const a=await p.ask('show blocked rules');
 assert.equal(a.view.rows.length,1);
 assert.match(a.text,/Rule 1 · line 2 — already failed/);
 assert.equal((await p.ask('show selected rules')).view.rows.length,0);
 assert.match((await p.ask('remove the history limit')).text,/1 of 1 history-only/);
 assert.equal((await p.ask('show selected rules')).view.rows.length,1);
 assert.equal((await p.ask('show history plan for short')).ok,false);
});
test('history plans do not reuse revised documents or expired readings',async()=>{
 const p=await fixture();
 await p.ask('show strategy history plan');
 p.edit();assert.equal((await p.ask('try 20 bars')).ok,false);
 const other=await fixture();other.advance();
 assert.ok(!(await other.ask('show warmup priorities for exits'))?.ok);
});
