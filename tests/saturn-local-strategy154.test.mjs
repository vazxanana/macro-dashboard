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

test('show a separate removal for each assumption and the observed reason without editing history',async()=>{
  const {ask,counts}=await fixture(),start=counts();
  await ask('what if rules one and two passed?');
  const summary=await ask('which assumptions matter?');
  assert.match(summary.text,/1\. Rule 1 .*met → not met.*2\. Rule 2 .*met → unknown/s);
  assert.match((await ask('explain assumption two')).text,/pass from assumption 2 → unknown from observed check.*Recorded evidence/s);
  assert.match((await ask('undo scenario edit')).text,/Back to the actual check/);
  assert.match((await ask('redo scenario edit')).text,/long · 2 of 2/);
  assert.deepEqual(counts(),start);
});
test('find redundant overrides and reveal their joint effect',async()=>{
  const {ask}=await fixture();
  await ask('what if rule one passed');
  await ask('and if rule one passed');
  assert.match((await ask('show overridden assumptions')).text,/Assumption 1 is fully overridden.*assumption 2/);
  assert.match((await ask('what if I dropped assumption two?')).text,/pass from assumption 2 → pass from assumption 1/);
  assert.match((await ask('what changes without assumptions one and two?')).text,/Only removing both changes this rule.*fail from observed check/s);
  assert.match((await ask('list scenario assumptions')).text,/2\. Rule 1 — pass/);
});
test('partial overrides expose a remaining blocker without treating a condition change as a rule flip',async()=>{
  const {ask}=await fixture('Buy when the close is above the 20 EMA and the 50 EMA.');
  await ask('what if rule one passed');
  await ask('and if condition two in rule one failed');
  assert.match((await ask('which assumptions were overridden?')).text,/partly overridden.*assumption 2 for condition 2/);
  assert.match((await ask('which assumptions matter?')).text,/condition changed, rule still not met/);
  assert.match((await ask('preview scenario without assumption one')).text,/condition 1 unknown, condition 2 fail/);
});
test('refuse duplicate, missing, expired or edited references',async()=>{
  const {ask,edit}=await fixture();
  await ask('what if rule one passed');
  assert.equal((await ask('what changes without assumptions 1 and 1?')).ok,false);
  assert.equal((await ask('explain assumption nine')).ok,false);
  edit();
  assert.equal((await ask('which assumptions matter?')).ok,false);
  const p=await fixture();
  await p.ask('what if rule one passed');
  p.advance();
  assert.equal(strategy.hasFollowup('which assumptions matter?',p.env),false);
});
