import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const I=require('../assets/saturn-indicators.js');
const MS=require('../assets/ms-script.js');

async function saved(t,join='and'){
  const old=globalThis.MS_SCRIPT;
  t.after(()=>{globalThis.MS_SCRIPT=old;});
  globalThis.MS_SCRIPT=MS;
  const start=1700000000,writes=[],state={market:'xau',frame:'1m',activeChart:1};
  let now=(start+6000)*1000;
  const rows=Array.from({length:105},(_,i)=>({time:start+i*60,open:100+i,close:100+i,high:101+i,low:99+i,volume:i===101?300:500}));
  const env={now:()=>now,chartState:()=>state,deskCan:()=>true,desk:async a=>writes.push(a),
    drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,sec:()=>60,replay:()=>false,raw:()=>rows})};
  const ask=q=>I.turn(q,env).run();
  await ask('make an indicator that marks '+['price below the 50 ema','price below the 20 ema','volume above 400'].join(' '+join+' '));
  now+=180000;
  await ask('What changed since the indicator preview?');
  rows.length=0;
  return {ask,writes,expire:()=>{now+=120000;}};
}

test('rank exact sets, explain membership and visit their occurrences independently',async t=>{
  const {ask,writes}=await saved(t);
  assert.match((await ask('which rules failed together?')).text,/Combination 1 — conditions 1, 2 on 2 of 3.*Combination 2 — conditions 1, 2, 3 on 1 of 3/s);
  assert.match((await ask('explain failure combination one')).text,/Occurrence 1 of 2.*Candle 1 of 3/s);
  assert.match((await ask('why was candle two excluded?')).text,/Excluded.*Unmet conditions — 1, 2, 3/s);
  assert.match((await ask('next occurrence')).text,/Candle 3 of 3/);
  assert.match((await ask('next failure combination')).text,/Candle 2 of 3/);
  assert.match((await ask('show pattern times')).text,/1\. Candle 2/);
  assert.deepEqual(writes,[]);
});

test('pair totals distinguish extra failures and reject duplicate or unavailable rules',async t=>{
  const {ask,expire}=await saved(t);
  assert.match((await ask('how often did rules one and two fail together?')).text,/3 of 3 missed signals.*Just this pair on 2, additional failures on 1/s);
  assert.equal((await ask('did conditions 1 and 1 fail together?')).ok,false);
  assert.equal((await ask('did rules 1 and 4 fail together?')).ok,false);
  assert.match((await ask('next such candle')).text,/Candle 2 of 3/);
  expire();
  assert.match((await ask('last occurrence')).text,/expired/);
});

test('matching OR candles are excluded even when a pair of alternatives failed',async t=>{
  const {ask}=await saved(t,'or');
  assert.match((await ask('show joint failures')).text,/1 of 1 missed signals.*Matching candles are excluded/s);
  assert.match((await ask('when did rules 1 and 2 fail together?')).text,/Candle 2 of 3/);
  assert.match((await ask('why did you skip candle 1?')).text,/Excluded.*matched the indicator/s);
});
