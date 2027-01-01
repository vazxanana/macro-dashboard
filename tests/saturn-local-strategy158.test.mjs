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
test('preview distinct assumptions without changing sources and explicitly adopt with undo',async()=>{
  const {ask,counts}=await fixture(),before=counts();
  await ask('what if rule one passed');
  await ask('pin this scenario');
  await ask('what if rule two passed');
  assert.match((await ask('combine scenarios')).text,/0 conflicts, 0 unresolved.*pinned assumption 1 pass.*working assumption 1 pass/s);
  assert.match((await ask('adopt the combined scenario?')).text,/Question only/);
  assert.doesNotMatch((await ask('list scenario assumptions')).text,/Rule 1/);
  assert.match((await ask('adopt the combined scenario')).text,/Rule 1.*assumed yes.*Rule 2.*assumed yes/s);
  await ask('undo scenario edit');
  assert.match((await ask('list scenario assumptions')).text,/1\. Rule 2/);
  assert.match((await ask('show pinned scenario')).text,/1\. Rule 1/);
  assert.deepEqual(counts(),before);
});
test('conflicting inputs require resolution, show actual evidence, and allow a return to unknown',async()=>{
  const {ask}=await fixture();
  await ask('what if rule two passed');
  await ask('pin this scenario');
  await ask('what if rule two failed');
  assert.match((await ask('combine scenarios')).text,/1 conflict, 1 unresolved.*combined pending/s);
  assert.equal((await ask('adopt the combined scenario')).ok,false);
  assert.match((await ask('explain conflict one')).text,/Rule 2.*Recorded evidence.*extracted line 3/s);
  await ask('use observed for conflict one?');
  assert.match((await ask('show scenario conflicts')).text,/1 unresolved/);
  assert.match((await ask('use observed for conflict one')).text,/observed unknown.*combined unknown/s);
  await ask('undo conflict choice');
  assert.match((await ask('show scenario conflicts')).text,/1 unresolved/);
  await ask('use observed for conflict one');
  assert.match((await ask('adopt the combined scenario')).text,/Back to the actual check/);
  assert.match((await ask('undo scenario edit')).text,/assumed no/);
});
test('split multi-condition overrides by effective source and never guess pending edits',async()=>{
  const {ask}=await fixture('Buy when the close is above the 20 EMA and the 50 EMA.');
  await ask('what if rule one passed');
  await ask('pin this scenario');
  await ask('what if condition two of rule one failed');
  assert.match((await ask('combine scenarios')).text,/condition 1.*pinned assumption 1 pass.*Conflict 1.*condition 2/s);
  await ask('use working for conflict one');
  await ask('what if rule one failed');
  assert.match((await ask('adopt the combined scenario')).text,/pending scenario edit/);
  await ask('cancel scenario edit');
  assert.match((await ask('adopt the combined scenario')).text,/condition 1.*assumed yes.*condition 2.*assumed no/s);
});
test('discard drafts and invalidate them on assumption, snapshot or source changes',async()=>{
  for(const reason of ['discard','working','pinned','expiry','source']){
    const p=await fixture();
    await p.ask('what if rule one passed');
    await p.ask('pin this scenario');
    await p.ask('what if rule one failed');
    await p.ask('combine scenarios');
    await p.ask('use pinned for conflict one');
    if(reason==='discard')await p.ask('discard combined scenario');
    if(reason==='working')await p.ask('and if rule two passed');
    if(reason==='pinned')await p.ask('replace the pinned scenario');
    if(reason==='expiry')p.advance();
    if(reason==='source')p.edit();
    assert.notEqual((await p.ask('adopt the combined scenario'))?.ok,true,reason);
  }
});
