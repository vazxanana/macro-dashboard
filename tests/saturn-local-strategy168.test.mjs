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
test('drop jointly redundant assumptions while explaining the single-removal effect',async()=>{
 const p=await fixture(bullish,bullish),before=p.counts();
 await p.ask('what if rule one passed');
 await p.ask('and if rule one failed');
 assert.match((await p.ask('simplify my scenario')).text,/2 → 0.*Remove together • 1, 2/s);
 assert.match((await p.ask('why drop assumption two?')).text,/Removing it alone.*changes/);
 assert.match((await p.ask('use the simplified scenario？')).text,/preview/);
 assert.match((await p.ask('use the simplified scenario')).text,/Back to the actual check/);
 await p.ask('undo scenario edit');
 assert.match((await p.ask('list scenario assumptions')).text,/2\. Rule 1/);
 assert.deepEqual(p.counts(),before);
});
test('restrict simplification to one rule and retain original labels for explanation',async()=>{
 const p=await fixture(bullish,bullish);
 await p.ask('what if rules one and two both passed');
 await p.ask('and if rule one passed');
 await p.ask('and if rule two passed');
 assert.match((await p.ask('simplify this scenario for rule one')).text,/Keep original numbers • 2, 3, 4/);
 assert.match((await p.ask('why keep assumption three')).text,/Kept.*Removing it/);
 await p.ask('use the simplified scenario');
 assert.match((await p.ask('list scenario assumptions')).text,/1\. Rule 2.*2\. Rule 1.*3\. Rule 2/s);
});
test('prefer one whole-rule assignment to separate overrides without changing observation gaps',async()=>{
 const p=await fixture(averages,bullish);
 await p.ask('what if rule one passed');
 await p.ask('and if condition one in rule one passed');
 await p.ask('and if condition two in rule one passed');
 assert.match((await p.ask('which assumptions can we drop together?')).text,/3 → 1.*Keep original numbers • 1\./s);
 await p.ask('discard the simplified scenario');
 assert.equal((await p.ask('use the simplified scenario')).ok,false);
});
test('reject stale previews after a correction or changed source',async()=>{
 const p=await fixture(bullish,bullish);
 await p.ask('what if rule one passed');
 await p.ask('simplify my scenario');
 await p.ask('and if rule two passed');
 assert.equal((await p.ask('keep the shorter scenario')).ok,false);
 await p.ask('simplify my scenario');
 p.edit();
 assert.equal((await p.ask('use the simplified scenario')).ok,false);
});
