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
  await ask("what if we ignored rule two?");
  return {ask,writes,env,state,rows,expire:()=>{now+=120000;}};
}
test('read back proposed formula, preview it and approve separately',async t=>{
  const {env,ask,writes}=await comparison(t);
  assert.equal(I.ownsComparison('preview that rule change',env),true);
  assert.match((await ask('show the proposed formula')).text,/Calculation window.*hypothetical/s);
  assert.match((await ask('preview that rule change?')).text,/hypothetical/);
  assert.equal((await ask('approve')).ok,false);
  assert.match((await ask('preview that rule change')).text,/Verified the same 3 evaluated candles.*Preview 2 of 2/s);
  assert.deepEqual(writes,[]);
  assert.equal((await ask('approve')).ok,true);
  assert.equal(writes.length,1);
  assert.match(writes[0].code,/ta\.rsi/);
  assert.doesNotMatch(writes[0].code,/ta\.ema/);
});
test('switch to any condition, undo the revision, recover the original formula',async t=>{
  const {ask,writes}=await comparison(t);
  await ask('what if we allowed any condition instead?');
  assert.match((await ask('preview that scenario')).text,/Allowing any condition/);
  assert.equal((await ask('undo')).ok,true);
  assert.deepEqual(writes,[]);
  await ask('approve');
  assert.match(writes[0].code,/ta\.ema/);
  assert.doesNotMatch(writes[0].code,/ or /);
});
test('revised evidence prevents selection and no implicit approval of the old indicator',async t=>{
  const {ask,writes,rows}=await comparison(t);
  rows[10].high++;
  assert.match((await ask('preview that rule change')).text,/history or calculator changed/);
  assert.equal((await ask('approve')).ok,false);
  assert.deepEqual(writes,[]);
  await ask('keep the original');
  await ask('approve');
  assert.match(writes[0].code,/ta\.ema/);
});
test('queued choices cannot override a newer question or an expired comparison',async t=>{
  const {ask,writes,env,expire}=await comparison(t);
  const queued=I.turn('preview that rule change',env);
  await ask('keep the original');
  assert.equal((await queued.run()).ok,false);
  await ask('what changed since the indicator preview?');
  await ask('what if we ignored rule one?');
  expire();
  assert.match((await ask('preview that rule change')).text,/expired/);
  assert.equal((await ask('approve')).ok,false);
  assert.deepEqual(writes,[]);
});
test('switching chart invalidates selection and unchanged logic does not add a version',async t=>{
  const {ask,state,writes}=await comparison(t);
  await ask('what if we required all conditions');
  assert.match((await ask('preview that rule change')).text,/already matches/);
  await ask('what if we ignored rule one?');
  state.activeChart=2;
  assert.match((await ask('preview that rule change')).text,/chart changed/);
  assert.deepEqual(writes,[]);
});
