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

test('sole blocker counts and navigation use the saved candles only',async t=>{
  const {ask,writes}=await comparison(t);
  assert.match((await ask('Which condition failed most often?')).text,/3 near misses.*Most often unmet.*sole blocker on 3/s);
  assert.match((await ask('how often did rule one fail?')).text,/unmet on 0 of 3/);
  assert.match((await ask('show the first near miss for rule two')).text,/Candle 1 of 3.*no match/s);
  assert.match((await ask('next such candle')).text,/Candle 2 of 3/);
  assert.equal((await ask('first near miss for rule one')).ok,false);
  assert.match((await ask('which rules failed?')).text,/Candle 2 of 3/);
  assert.match((await ask('next one like that')).text,/Candle 3 of 3/);
  assert.equal((await ask('next near miss')).ok,false);
  assert.deepEqual(writes,[]);
});

test('an unmet alternative on a matching candle is never a near miss',async t=>{
  const {ask}=await comparison(t,signal.replace('and price','or price'));
  assert.match((await ask('show missed conditions')).text,/unmet alternative.*unmet on 3 of 3/s);
  assert.match((await ask('first near miss')).text,/multiple mandatory conditions/);
  assert.match((await ask('show the last candle where condition 2 failed')).text,/Candle 3 of 3.*· match\..*not met/s);
  assert.match((await ask('previous failure')).text,/Candle 2 of 3/);
  assert.match((await ask('show the first failure of rule two')).text,/Candle 1 of 3/);
});

test('invalid rule numbers, expiry and a changed calculator block searches',async t=>{
  const {ask,expire}=await comparison(t);
  assert.equal((await ask('how often did rule 0 fail')).ok,false);
  assert.equal((await ask('first failure of rule 3')).ok,false);
  assert.equal((await ask('next such candle')).ok,false);
  await ask('show missed conditions');
  globalThis.MS_SCRIPT={...MS};
  assert.match((await ask('first near miss')).text,/could not verify/);
  globalThis.MS_SCRIPT=MS;
  expire();
  assert.match((await ask('first near miss')).text,/expired/);
});

test('a plot alone has no missed conditions',async t=>{
  const {ask}=await comparison(t,'make an indicator of SMA 20 and EMA 40');
  assert.match((await ask('show missed conditions')).text,/no signal rule/);
});
