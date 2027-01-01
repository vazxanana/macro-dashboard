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

test('an explanation preserves the navigation cursor and corrects a false assumption',async t=>{
  const {ask,writes}=await comparison(t);
  await ask('first near miss for rule two');
  assert.match((await ask('Why did you skip candle three?')).text,/Included in the search for near misses for condition 2.*Candle 3 of 3/s);
  assert.match((await ask('next such candle')).text,/Candle 2 of 3/);
  assert.match((await ask('why was that included')).text,/Included.*Candle 2 of 3/s);
  assert.deepEqual(writes,[]);
});

test('an empty result can be explained and corrected without losing the preceding search',async t=>{
  const {ask}=await comparison(t);
  await ask('first failure of rule two');
  assert.equal((await ask('i meant rule one')).ok,false);
  assert.match((await ask('why was candle 2 excluded')).text,/Excluded from the search for failures of condition 1. Condition 1 passed/);
  assert.match((await ask('no, i meant rule two')).text,/Selected failure of condition 2 1 of 3/);
  assert.match((await ask('only show near misses')).text,/Selected near miss for condition 2/);
  assert.match((await ask('show all failures of that rule')).text,/Selected failure of condition 2/);
});

test('OR rules can match while a searched condition fails, and narrowing is refused',async t=>{
  const {ask,expire}=await comparison(t,signal.replace('and price','or price'));
  assert.match((await ask('why was candle 1 excluded')).text,/Search first/);
  await ask('first failure of rule 2');
  assert.match((await ask('is candle one in the results')).text,/Included.*· match\./s);
  assert.match((await ask('only show near misses')).text,/multiple mandatory/);
  assert.equal((await ask('why was candle 4 excluded')).ok,false);
  expire();
  assert.match((await ask('i meant rule one')).text,/expired/);
});
