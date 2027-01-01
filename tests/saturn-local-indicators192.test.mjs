import test from 'node:test';
import assert from 'node:assert/strict';
import I from '../assets/saturn-indicators.js';
import MS from '../assets/ms-script.js';

async function sample(t,{missing=[],hits=[102,103,106,107],direction='above'}={}){
  const old=globalThis.MS_SCRIPT;
  globalThis.MS_SCRIPT=MS;
  const start=1700000000,writes=[],state={market:'xau',frame:'1m',activeChart:1};
  t.after(()=>{globalThis.MS_SCRIPT=old;assert.deepEqual(writes,[]);});
  let now=(start+6000)*1000;
  const rows=Array.from({length:111},(_,i)=>({time:start+i*60,open:100+i,close:100+i,high:101+i,low:99+i,
    volume:hits.includes(i)?500:300})).filter((_,i)=>!missing.includes(i));
  const env={now:()=>now,chartState:()=>state,deskCan:()=>true,desk:async a=>writes.push(a),
    drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,sec:()=>60,replay:()=>false,raw:()=>rows})};
  const ask=async q=>{
    const turn=I.turn(q,env);
    assert.ok(turn,q);
    return turn.run();
  };
  await ask('make an indicator that marks price '+direction+' the 20 ema and volume above 400');
  now+=600000;
  await ask('what changed since the indicator preview?');
  await ask('compare dropping rule one versus rule two');
  rows.length=0;
  return {ask,env};
}

test('explain overlap, missed rules and original matches in a frozen sample',async t=>{
  const {ask,env}=await sample(t);
  assert.equal(I.ownsComparison('Why did the scenarios disagree?',env),true);
  const result=await ask('why did the scenarios disagree?');
  assert.match(result.text,/Agreed on 4 of 10 closes.*both matched 4, neither matched 0.*A only 0, B only 6/s);
  assert.match(result.text,/B only · 3 runs.*Original matched 0 of 6.*Unmet in A · rule 2 .*6\/6/s);
  assert.match((await ask('which scenario is more reliable?')).text,/No independent sample, exits or costs/);
  assert.equal((await ask('approve')).ok,false);
});

test('run boundaries reflect the adjacent closed candles, preserving failed navigation',async t=>{
  const {ask}=await sample(t);
  const first=await ask('trace the longest disagreement run');
  assert.match(first.text,/candles 1 to 2.*tied.*sample boundary.*B only.*End · B only → both · rule 2 passed/s);
  assert.equal((await ask('previous disagreement run')).ok,false);
  assert.match((await ask('what happened after that disagreement?')).text,/candles 1 to 2/);
  assert.match((await ask('next disagreement run')).text,/candles 5 to 6.*Start · both → B only · rule 2 stopped passing/s);
  assert.match((await ask('next disagreement')).text,/Candle 6/);
  assert.match((await ask('last scenario B only run')).text,/candles 9 to 10.*End · sample boundary/s);
  assert.equal((await ask('first A only run')).ok,false);
});

test('split at missing candles and avoid naming a cause across a gap',async t=>{
  const {ask}=await sample(t,{missing:[101],hits:[]});
  assert.match((await ask('first disagreement run')).text,/End · data gap. The transition is unknown/);
  assert.match((await ask('next disagreement run')).text,/Start · data gap. The transition is unknown/);
});

test('agreement from shared silence carries no inference of equivalence',async t=>{
  const {ask}=await sample(t,{direction:'below',hits:[]});
  assert.match((await ask('how often did both scenarios agree?')).text,/neither matched 10.*entirely from silence.*do not establish equivalent formulas/s);
  assert.equal((await ask('first disagreement run')).ok,false);
});
