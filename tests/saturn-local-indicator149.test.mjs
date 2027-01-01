import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const I=require('../assets/saturn-indicators.js');
const MS=require('../assets/ms-script.js');
const signal='make an indicator that marks rsi above 30 and price below the 50 ema';

async function comparison(t,request=signal){
  const old=globalThis.MS_SCRIPT;
  t.after(()=>{globalThis.MS_SCRIPT=old;});
  globalThis.MS_SCRIPT=MS;
  const start=1700000000,writes=[],state={market:'xau',frame:'1m',activeChart:1};
  let now=(start+6000)*1000;
  const rows=Array.from({length:105},(_,i)=>({time:start+i*60,open:100+i,close:100+i,high:101+i,low:99+i,volume:500}));
  const env={now:()=>now,chartState:()=>state,deskCan:()=>true,desk:async a=>writes.push(a),
    drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,sec:()=>60,replay:()=>false,raw:()=>rows})};
  const ask=q=>I.turn(q,env).run();
  await ask(request);
  now+=180000;
  await ask('What changed since the indicator preview?');
  rows.length=0;
  return {ask,writes,expire:()=>{now+=120000;}};
}
test('rank isolated omissions, inspect added matches, and retain position after a failed move',async t=>{
  const {ask,writes}=await comparison(t);
  assert.match((await ask('show rule impact')).text,/omitting one rule at a time — 2.*0 added.*3 added/s);
  assert.match((await ask('what if we ignored rule two?')).text,/0 → 3 matches.*Candle numbers 1, 2, 3/s);
  assert.match((await ask('explain the first changed signal')).text,/candle 1.*no match → match.*not met \(ignored\)/s);
  assert.equal((await ask('previous changed candle')).ok,false);
  assert.match((await ask('next changed match')).text,/candle 2/);
  assert.match((await ask('would that candle still match?')).text,/candle 2.*no match → match/);
  assert.deepEqual(writes,[]);
});
test('alternative conditions can lose matches and the real indicator stays intact',async t=>{
  const {ask,writes}=await comparison(t,signal.replace('and price','or price'));
  assert.match((await ask('which condition matters most')).text,/time — 1.*3 lost/s);
  assert.match((await ask('how many signals without condition one')).text,/3 → 0 matches.*3 lost/s);
  assert.match((await ask('would candle three still match')).text,/match → no match.*passed \(ignored\)/s);
  assert.match((await ask('explain the last candle')).text,/· match\./);
  assert.match((await ask('what if we required both conditions')).text,/3 → 0 matches/);
  assert.deepEqual(writes,[]);
});
test('changing logic never reuses an earlier hypothetical after a failed request',async t=>{
  const {ask,expire}=await comparison(t);
  assert.match((await ask('what if we allowed any condition instead?')).text,/0 → 3 matches/);
  assert.match((await ask('what if we required all conditions')).text,/No candle changed/);
  assert.match((await ask('would candle one match then')).text,/no match → no match/);
  assert.equal((await ask('what if we dropped rule 99')).ok,false);
  assert.match((await ask('first affected signal')).text,/what-if question first/);
  expire();
  assert.match((await ask('show rule impact')).text,/expired/);
});
test('single condition signals have no omission scenario',async t=>{
  const {ask}=await comparison(t,'make an indicator that marks price above the 20 ema');
  assert.match((await ask('what if we skipped rule one')).text,/at least two conditions/);
});
