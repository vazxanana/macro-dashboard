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
test('scope the comparison to recorded entry rules and keep the filter across questions',async()=>{
 const p=await fixture();
 assert.match((await p.ask('compare evidence bounds')).text,/two recent checks/);
 await p.ask('check again');
 const counts=p.counts();
 const a=await p.ask('compare evidence bounds for long entries');
 assert.match(a.text,/Fully met — 0 → 0.*Possible maximum — 1 → 1/s);
 assert.equal(a.view.rows.length,2);
 const b=await p.ask('show only stayed blocked');
 assert.match(b.text,/long.*Rule 1 · line 2.*failed → failed/s);
 assert.equal(b.view.rows.length,1);
 assert.equal((await p.ask('show all compared rules')).view.rows.length,2);
 assert.deepEqual(p.counts(),counts);
});
test('new observations settle a missing check without changing a historical failure',async()=>{
 const p=await fixture(),t=p.env.now()/1000;
 p.env.candles=()=>[2,1].map(i=>({time:t-i*3600,open:10,close:9,low:8,high:11}));
 await p.ask('check again');
 const a=await p.ask('which rules gained data for entries?');
 assert.match(a.text,/Rule 2 · line 3.*missing data → failed.*newly measurable conditions 1/s);
 assert.equal(a.view.rows.length,1);
 assert.match((await p.ask('show only lost data')).text,/No rules match/);
});
test('reject changed source and expired comparisons',async()=>{
 const p=await fixture();await p.ask('check again');p.edit();
 assert.equal((await p.ask('compare evidence bounds')).ok,false);
 const q=await fixture();await q.ask('check again');q.advance();
 assert.equal(await q.ask('compare evidence bounds'),undefined);
});
