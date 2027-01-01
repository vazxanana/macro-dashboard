import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

function fixture(){
  const avg=n=>({kind:'ma',type:'ema',n});
  const plans={
    'london open':{items:[avg(9),avg(21),{kind:'zone',side:'demand',frame:'4h'}]},
    'us close':{market:'eurusd',frame:'15m',items:[avg(9),avg(55),{kind:'day',dayOf:null},{kind:'range',n:10}]}
  };
  const st={market:'xau',frame:'1h',activeChart:1},writes=[];
  let now=100000;
  const env={chartState:()=>({...st}),load:()=>({planner:{plans}}),now:()=>now,
    save:v=>writes.push(v),candles:()=>writes.push('candles'),desk:x=>writes.push(x)};
  const ask=q=>P.turn(q,env).run();
  return {plans,st,writes,env,ask,tick:n=>now+=n};
}
const request='compare my saved plans london open and us close';

test('an unnamed comparison works only when there are exactly two choices',async()=>{
  const {plans,ask}=fixture();
  assert.match((await ask('compare my saved plans')).text,/EMA 21 → EMA 55/);
  plans.third=plans['us close'];
  assert.match((await ask('compare my saved plans')).text,/Choose two different names.*third/);
});

test('read the two definitions, matched parts and chart implications without loading either',async()=>{
  const {plans,ask,writes,st}=fixture(),before=JSON.stringify(plans);
  const r=await ask(request);
  assert.match(r.text,/Same part settings — EMA 9/);
  assert.match(r.text,/EMA 21 → EMA 55/);
  assert.match(r.text,/4h demand zone \(500 candle lookback\)/);
  assert.match(r.text,/EURUSD 15m.*switch market and interval/);
  assert.match((await ask('show the second plan')).text,/4\. box around the last 10/);
  assert.match((await ask('which plan has fewer parts?')).text,/london open has fewer/);
  assert.match((await ask("what's only in the first?")).text,/EMA 21/);
  st.market='eurusd';st.frame='15m';
  assert.match((await ask('would they change the chart?')).text,/us close.*No market or interval switch/);
  assert.deepEqual(writes,[]);assert.equal(JSON.stringify(plans),before);
});
test('a plan description gives day boundaries and separate source intervals',async()=>{
  const {plans,ask}=fixture();
  plans['us close'].dayOf='ny';
  const a=await ask('what is in my saved us close plan?');
  assert.match(a.text,/New York close/);
  const b=await ask('describe saved plan london open');
  assert.match(b.text,/Uses the active market and interval.*Also reads 4h/);
});
test('ambiguous names and multiple unmatched averages cannot create invented pairings',async()=>{
  const {plans,ask}=fixture();
  plans['a and b']=plans.a=plans['london open'];
  plans.c=plans['b and c']=plans['us close'];
  assert.equal((await ask('compare plans a and b and c')).ok,false);
  assert.equal((await ask('compare plans a and a')).ok,false);
  plans.c.items[0].n=8;
  const r=await ask('compare plans a vs c');
  assert.doesNotMatch(r.text,/Changed settings/);
  assert.match(r.text,/Only in a — EMA 9, EMA 21/);
});
test('changed entries, stale follow-ups and queued comparisons cannot revive old context',async()=>{
  const {plans,env,ask,tick}=fixture();
  await ask(request);plans['us close'].items[0].n=13;
  assert.equal((await ask('what do they share?')).ok,false);
  await ask(request);tick(120000);
  assert.equal((await ask('show the first plan')).ok,false);
  const queued=P.turn(request,env);P.drop(env);
  assert.equal((await queued.run()).ok,false);
  await ask(request);
  const pending=P.turn('show the second plan',env);P.release(env);
  assert.equal((await pending.run()).ok,false);
});
