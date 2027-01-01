import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function fixture({periods=[20,50],learning=true,local=true}={}){
  const chart={market:'xau',frame:'1h',activeChart:1,layout:2,ready:true};
  const writes=[],reads=[];
  const bars=Array.from({length:100},(_,i)=>({time:i*3600,open:100,high:110,low:90,close:100}));
  const env={now:()=>36e7,chartState:()=>({...chart}),deskCan:()=>false,
    drawingChart:()=>({market:()=>chart.market,interval:()=>chart.frame,bars:()=>bars}),
    load:()=>({planner:{learn:local}}),plannerLearningAllowed:()=>learning,
    save:x=>writes.push(x),desk:async x=>{writes.push(x);return [];},
    candles:async(...args)=>{reads.push(args);return [];}};
  await P.propose(env,{items:periods.map(n=>({kind:'ma',type:'ema',n}))});
  const queue=q=>P.turn(q,env),ask=q=>queue(q).run();
  const change=n=>ask('change step one to EMA '+n);
  return {ask,queue,change,chart,writes,reads};
}

test('only the second change prompts review and only the current history supplies evidence',async()=>{
  const {ask,change,reads,writes}=await fixture();
  assert.doesNotMatch((await change(25)).text,/changed twice/);
  assert.match((await change(30)).text,/Moving averages changed twice/);
  assert.doesNotMatch((await change(35)).text,/changed twice/);
  const count=reads.length;
  const answer=await ask('show repeated plan edits');
  assert.match(answer.text,/changed 3 times.*EMA 20 → EMA 25.*EMA 25 → EMA 30.*EMA 30 → EMA 35/s);
  assert.match(answer.text,/compare versions 3 and 4/);
  assert.doesNotMatch(answer.text,/EMA 50/);
  assert.equal(reads.length,count);
  assert.deepEqual(writes,[]);
  assert.match((await ask('show step one')).text,/EMA 35/);
});
test('a return to the starting setting is reported without inferring a permanent preference',async()=>{
  const {ask,change}=await fixture();
  await change(25);
  await change(20);
  assert.match((await ask('what do I keep changing?')).text,/Back to the starting settings/);
});
test('undo excludes redo entries and branching never revives an abandoned edit',async()=>{
  const {ask,change}=await fixture();
  await change(25);
  await change(30);
  await ask('undo');
  assert.match((await ask('what do I keep changing?')).text,/No setting group changed twice/);
  await change(35);
  const answer=await ask('explain preview edit patterns');
  assert.match(answer.text,/EMA 25 → EMA 35/);
  assert.doesNotMatch(answer.text,/EMA 30/);
});
test('one compound change is one transition, and preview refresh is not an edit',async()=>{
  const {ask}=await fixture();
  await ask('change step one to EMA 25 and change step two to EMA 60');
  await ask('repeat the preview');
  assert.match((await ask('what have I changed most in this plan?')).text,/No setting group changed twice/);
});
test('blocked parts take priority over comparing earlier settings',async()=>{
  const {ask,change}=await fixture({periods:[20,150]});
  await change(25);
  await change(30);
  assert.match((await ask('what should I check first in my preview?')).text,/Review 1 blocked step first/);
});
test('either learning switch silences automatic hints',async()=>{
  for(const settings of [{learning:false},{local:false}]){
    const {change}=await fixture(settings);
    await change(25);
    assert.doesNotMatch((await change(30)).text,/changed twice/);
  }
});
test('a stale queued review or a panel switch withholds the history',async()=>{
  const {ask,queue,change,chart}=await fixture();
  await change(25);
  await change(30);
  const pending=queue('what do I keep changing?');
  await ask('show step two');
  assert.equal((await pending.run()).ok,false);
  chart.activeChart=2;
  assert.equal((await ask('what do I keep changing?')).ok,false);
});
