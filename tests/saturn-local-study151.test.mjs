import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const I=require('../assets/saturn-indicators.js'),MS=require('../assets/ms-script.js');

async function pair(t,hits=[102,103,106,107],missing=[]){
  const old=globalThis.MS_SCRIPT;
  t.after(()=>{globalThis.MS_SCRIPT=old;});
  globalThis.MS_SCRIPT=MS;
  const start=1700000000,writes=[],state={market:'xau',frame:'1m',activeChart:1};
  let now=(start+6000)*1000;
  const rows=Array.from({length:111},(_,i)=>({time:start+i*60,open:100+i,close:100+i,high:101+i,low:99+i,
    volume:hits.includes(i)?500:300})).filter((_,i)=>!missing.includes(i));
  const env={now:()=>now,chartState:()=>state,deskCan:()=>true,desk:async a=>writes.push(a),
    drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,sec:()=>60,replay:()=>false,raw:()=>rows})};
  const ask=q=>I.turn(q,env).run();
  await ask('make an indicator that marks price above the 20 ema and volume above 400');
  now+=600000;
  await ask('what changed since the indicator preview?');
  await ask('compare dropping rule one versus rule two');
  rows.length=0;
  return {ask,writes,env};
}

test('timing uses the shared saved sample without selecting a rule revision',async t=>{
  const {ask,env,writes}=await pair(t);
  assert.equal(I.ownsComparison('compare scenario timing',env),true);
  assert.match((await ask('which scenario matched first?')).text,/A · 2 observed runs.*2 tied.*B · 1 observed run.*B first matched earlier in this sample by 2 candles.*longer uninterrupted run by 8 candles/s);
  assert.equal((await ask('approve')).ok,false);
  assert.deepEqual(writes,[]);
});
test('independent cursors keep the disagreement position and disclose tied runs',async t=>{
  const {ask}=await pair(t);
  await ask('first disagreement');
  assert.match((await ask('longest run in scenario A')).text,/run 1 of 2.*#3 to #4.*also matched 2 of these 2 candles.*2 tied/s);
  assert.match((await ask('scenario B run one')).text,/Sample begins here.*Still matching.*also matched 4 of these 10 candles/s);
  assert.equal((await ask('previous run in scenario A')).ok,false);
  assert.match((await ask('next run in scenario A')).text,/run 2 of 2.*#7 to #8/s);
  assert.match((await ask('next disagreement')).text,/Candle 2/);
});
test('an interruption splits contiguous hits and blocks a continuous lead claim',async t=>{
  const {ask}=await pair(t,[103,104],[101]);
  assert.match((await ask('compare scenario timing')).text,/B · 2 observed runs.*gap separates the first matches/s);
  assert.match((await ask('first run in scenario B')).text,/Interrupted by a gap/);
  assert.match((await ask('next run in scenario B')).text,/Starts after a gap/);
});
test('a scenario without signals has no implied lead or run',async t=>{
  const {ask}=await pair(t,[]);
  const answer=await ask('compare scenario runs');
  assert.match(answer.text,/A · no matches/);
  assert.doesNotMatch(answer.text,/matched earlier|longer uninterrupted/);
  assert.equal((await ask('longest run in scenario A')).ok,false);
});
