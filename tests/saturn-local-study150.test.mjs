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
const compare='compare dropping rule one versus rule two';
test('version-specific matches and independent condition evidence',async t=>{
  const {ask,writes,env}=await comparison(t);
  assert.equal(I.ownsComparison(compare,env),true);
  assert.match((await ask(compare)).text,/Both 0.*Neither 0.*A only 0.*B only 3.*1, 2, 3/s);
  assert.match((await ask('explain the first disagreement')).text,/Candle 1.*A .*no match.*B .*match.*passed \(ignored in A\).*not met \(ignored in B\)/s);
  assert.equal((await ask('previous disagreement')).ok,false);
  assert.match((await ask('next differing candle')).text,/Candle 2/);
  assert.match((await ask('compare both scenarios on candle three')).text,/Candle 3/);
  assert.deepEqual(writes,[]);
});
test('compare previous distinct alternatives even when the sample agrees',async t=>{
  const {ask}=await comparison(t);
  await ask('what if we allowed any condition instead?');
  assert.match((await ask('compare the last two rule changes')).text,/Without rule 2.*Allowing any condition.*Both 3.*coincide in this sample only/s);
  assert.equal((await ask('first disagreement')).ok,false);
  assert.match((await ask('show the second scenario')).text,/Allowing any condition.*hypothetical/);
});
test('explicit scenario selection produces a separate preview without implicit approval',async t=>{
  const {ask,writes}=await comparison(t);
  await ask(compare);
  assert.equal((await ask('approve')).ok,false);
  assert.equal((await ask('preview that rule change')).ok,false);
  assert.match((await ask('preview scenario B?')).text,/hypothetical/);
  assert.match((await ask('preview scenario B')).text,/Verified the same 3 evaluated candles/);
  assert.deepEqual(writes,[]);
  assert.equal((await ask('approve')).ok,true);
  assert.match(writes[0].code,/ta\.rsi/);
  assert.doesNotMatch(writes[0].code,/ta\.ema/);
});
test('invalid comparison retires a selection and corrected history prevents promotion',async t=>{
  const {ask,rows,writes}=await comparison(t);
  await ask(compare);
  assert.equal((await ask('compare dropping rule one and rule one')).ok,false);
  assert.equal((await ask('preview scenario A')).ok,false);
  await ask(compare);
  rows[4].low--;
  assert.match((await ask('use scenario A')).text,/history or calculator changed/);
  assert.equal((await ask('approve')).ok,false);
  assert.deepEqual(writes,[]);
});
test('superseded and expired pair choices cannot replace the draft',async t=>{
  const {ask,env,expire,writes}=await comparison(t);
  await ask(compare);
  const queued=I.turn('preview scenario A',env);
  await ask('repeat the scenario comparison');
  assert.equal((await queued.run()).ok,false);
  expire();
  assert.equal((await ask('preview scenario B')).ok,false);
  assert.deepEqual(writes,[]);
});
