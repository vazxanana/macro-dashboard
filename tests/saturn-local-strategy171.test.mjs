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
test('bound the entry checklist using saved evidence and trace the source lines',async()=>{
 const p=await fixture(),before=p.counts();
 const a=await p.ask('could missing data change the result for long entries?');
 assert.match(a.text,/0 of 2.*At most 1.*Already failed • 1.*Data alone could settle • 2.*Rule 1 · line 2.*Rule 2 · line 3/s);
 assert.equal(a.view.rows.length,2);
 assert.match(a.view.rows[0].quote,/bullish/);
 assert.deepEqual(a.view.actions,[]);
 assert.deepEqual(p.counts(),before);
});
test('a hypothetical pass cannot mask an observed failure or alter exit evidence',async()=>{
 const p=await fixture();
 await p.ask('what if rule one passed');
 assert.match((await p.ask('how many rules could still pass?')).text,/0 of 3.*At most 2.*Hypothetical changes are excluded/s);
 const exits=await p.ask('show evidence bounds for exits');
 assert.match(exits.text,/0 of 1.*Rule 3 · line 4/s);
 assert.equal(exits.view.rows.length,1);
 assert.equal((await p.ask('which rules are blocked anyway for short?')).ok,false);
});
test('reject a revised source or expired observation',async()=>{
 const p=await fixture();
 p.edit();
 assert.equal((await p.ask('which rules could more data settle?')).ok,false);
 const other=await fixture();
 other.advance();assert.ok(!(await other.ask('show strategy evidence bounds'))?.ok);
});
