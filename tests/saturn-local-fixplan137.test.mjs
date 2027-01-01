import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function fixture(periods=[20,50]){
  let now=36e7;
  const writes=[];
  const chart={market:'xau',frame:'1h',activeChart:1,layout:2,ready:true};
  const bars=Array.from({length:100},(_,i)=>({time:i*3600,open:100,high:110,low:90,close:100}));
  const env={now:()=>now,chartState:()=>({...chart}),deskCan:()=>false,
    drawingChart:()=>({market:()=>chart.market,interval:()=>chart.frame,bars:()=>bars}),
    desk:async x=>{writes.push(x);return [];},candles:async()=>[]};
  await P.propose(env,{items:periods.map(n=>({kind:'ma',type:'ema',n}))});
  const queue=q=>P.turn(q,env);
  const ask=async q=>{
    const a=await queue(q).run();
    assert.deepEqual(writes,[]);
    return a;
  };
  return {ask,queue,chart,tick:ms=>now+=ms};
}
test('single step explanation anchors successive corrections in a preview',async()=>{
  const {ask}=await fixture();
  assert.match((await ask('explain step two')).text,/EMA 50/);
  assert.equal((await ask('actually make it EMA 34')).ok,true);
  assert.equal((await ask('sorry, I meant EMA 30')).ok,true);
  assert.match((await ask('show that step')).text,/Step 2 .*EMA 30/);
  assert.match((await ask('show the other step')).text,/Step 1 .*EMA 20/);
});
test('relative navigation skips blocked parts and stops at the last step',async()=>{
  const {ask}=await fixture([20,150,50]);
  await ask('show step one');
  assert.match((await ask('show the next step')).text,/Step 2 .*EMA 50/);
  assert.match((await ask('show the previous step')).text,/Step 1 .*EMA 20/);
  assert.equal((await ask('remove the previous step')).ok,false);
});
test('a spoken correction within one request targets the final step only',async()=>{
  const {ask}=await fixture();
  assert.equal((await ask('change step one, sorry, step two to EMA 34')).ok,true);
  assert.match((await ask('show step one')).text,/EMA 20/);
  assert.match((await ask('show step two')).text,/EMA 34/);
});
test('other is ambiguous when two alternatives remain',async()=>{
  const {ask}=await fixture([20,30,50]);
  await ask('explain step two');
  assert.match((await ask('remove the other step')).text,/Which other step.*EMA 20.*EMA 50/);
  assert.match((await ask('show step three')).text,/EMA 50/);
});
test('a group, an intervening request or expiry loses focus',async()=>{
  const {ask,tick}=await fixture();
  await ask('explain steps 1 and 2');
  assert.equal((await ask('remove that step')).ok,false);
  await ask('explain step one');
  await ask('show plan history');
  assert.equal((await ask('skip that step')).ok,false);
  await ask('show step one');
  tick(120000);
  assert.equal((await ask('change that step to EMA 34')).ok,false);
});
test('a queued edit cannot outlive its selection or cross panels',async()=>{
  const {ask,queue,chart,tick}=await fixture();
  await ask('show step one');
  const pending=queue('remove that step');
  tick(120000);
  assert.equal((await pending.run()).ok,false);
  await ask('show step two');
  const second=queue('replace that step with EMA 34');
  chart.activeChart=2;
  assert.equal((await second.run()).ok,false);
  chart.activeChart=1;
  assert.match((await ask('show step two')).text,/EMA 50/);
});
