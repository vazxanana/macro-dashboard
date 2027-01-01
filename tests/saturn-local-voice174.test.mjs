import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import tasks from '../assets/pet-tasks.js';
import strategy from '../assets/saturn-strategy.js';
const hear=q=>voice.fix(q);
test('a spoken checklist keeps chart references separate and resolves ordinal followups',async()=>{
 let view,calls=0;
 const reader=tasks.sourceReader({clock:()=>1000,storage:()=>null,allowed:()=>true,paint:data=>view=data,
  chartStudies:()=>({ready:true,market:'xau',frame:'1h',indicators:['EMA 20']}),
  lookup:async()=>{calls++;return {references:[{file:'first',excerpt:'Momentum Gold H1 entry EMA 20. Silver H1 stop loss.',offset:0}]};}});
 reader.handle('search my notes for momentum');await new Promise(resolve=>setImmediate(resolve));
 const ask=q=>{assert.equal(reader.handle(hear(q)),true,q);return view;};
 assert.match(ask('Hey Saturn, um, walk me through my trade plan check list for the current chart').status,/stop loss — no local mention/);
 assert.match(ask('read me the fourth checklist topic outside this chart').status,/Outside mentions/);
 assert.match(ask('show me the evidence for exponential moving average twenty on this chart').status,/EMA 20/);
 assert.equal(calls,1);
});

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
test('plan history from a spoken candle budget and revise without another price request',async()=>{
 const p=await fixture(),before=p.counts();
 const a=await p.ask(hear('Which strategy history should I load first with only one more bar?'));
 assert.match(a.text,/1 of 1.*1 of 2 history-only/s);
 assert.match((await p.ask(hear('What if we have nineteen more closed candles instead?'))).text,/2 of 2 history-only/);
 assert.deepEqual(p.counts(),before);
});
test('keep scope, unsupported values, mixed actions and negations separate',()=>{
 assert.equal(hear('Which rules still need more data for my short entries?'),'which rules could more data settle for short entries');
 assert.equal(hear('Show my history plan for exits with zero bars'),'show strategy history plan for exits with 0 extra closed candles');
 assert.equal(hear('Read the set up check list for this chart'),'setup checklist for this chart');
 assert.equal(hear('Which sources cite twenty E M A on my chart?'),'which sources mention ema 20 on this chart');
 for(const q of ['Show my history plan with one or two candles','Read the trade plan checklist for this chart and execute','Do not show the entry checklist on this chart','Read the seventh topic elsewhere','Show my history plan with twenty candles and approve'])assert.equal(hear(q),q);
});
