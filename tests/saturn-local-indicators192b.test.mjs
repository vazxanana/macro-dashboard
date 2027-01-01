import test from 'node:test';
import assert from 'node:assert/strict';
import I from '../assets/saturn-indicators.js';
import MS from '../assets/ms-script.js';

async function selected(t){
  const old=globalThis.MS_SCRIPT;
  t.after(()=>{globalThis.MS_SCRIPT=old;});
  globalThis.MS_SCRIPT=MS;
  const start=1700000000,writes=[],state={market:'xau',frame:'1m',activeChart:1};
  let now=(start+6000)*1000;
  const rows=Array.from({length:105},(_,i)=>({time:start+i*60,open:100+i,close:100+i,high:101+i,low:99+i,volume:i===101?300:500}));
  const env={now:()=>now,chartState:()=>state,deskCan:()=>true,desk:async a=>writes.push(a),
    drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,sec:()=>60,replay:()=>false,raw:()=>rows})};
  const ask=async q=>{
    const turn=I.turn(q,env);
    assert.ok(turn,q);
    return turn.run();
  };
  await ask('make an indicator that marks rsi above 30 and price below the 50 ema and volume above 400');
  now+=180000;
  await ask('what changed since the indicator preview?');
  await ask('compare dropping rule one versus rule two');
  assert.equal((await ask('preview scenario B')).ok,true);
  return {ask,writes,rows,env,expire:()=>now+=120000};
}

test('review the shortened draft by original number and inspect incremental changes before applying',async t=>{
  const {ask,writes,env}=await selected(t);
  assert.equal(I.ownsComparison('which original rules are left?',env),true);
  assert.match((await ask('review selected rules')).text,/Original rule 1 → active rule 1.*Original rule 2 → omitted.*Original rule 3 → active rule 2.*0 retained, 2 added/s);
  assert.match((await ask('also drop rule three?')).text,/Saved matches 2 → 3.*hypothetical/s);
  assert.match((await ask('which rules are active?')).text,/Original rule 3 → active rule 2/);
  assert.match((await ask('also drop original rule three')).text,/Without rules 2, 3.*Verified the same 3/s);
  assert.deepEqual(writes,[]);
  assert.equal((await ask('approve')).ok,true);
  assert.match(writes[0].code,/ta\.rsi/);
  assert.doesNotMatch(writes[0].code,/ta\.ema|volume/);
});
test('restore individual rules and recover scenario context through undo and redo',async t=>{
  const {ask,writes}=await selected(t);
  await ask('also omit rule three');
  await ask('restore original rule two');
  assert.match((await ask('review selected rules')).text,/Original rule 2 → active rule 2.*Original rule 3 → omitted/s);
  await ask('undo');
  assert.match((await ask('review selected rules')).text,/Original rule 2 → omitted.*Original rule 3 → omitted/s);
  await ask('redo');
  assert.match((await ask('review selected rules')).text,/Original rule 2 → active rule 2/);
  await ask('restore all original rules');
  assert.match((await ask('review selected rules')).text,/Original rule 3 → active rule 3.*0 added, 0 lost/s);
  assert.deepEqual(writes,[]);
});
test('switch the rule combination without restoring omitted conditions',async t=>{
  const {ask,writes}=await selected(t);
  assert.match((await ask('what if we allow any remaining rules')).text,/Saved matches 2 → 3.*hypothetical/s);
  await ask('allow any selected rules');
  assert.match((await ask('review selected rules')).text,/any retained rule sufficient.*Original rule 2 → omitted/s);
  assert.match((await ask('require all remaining rules')).text,/Saved matches 3 → 2/);
  assert.deepEqual(writes,[]);
});
test('an invalid removal blocks approval and cannot be bypassed by a refresh',async t=>{
  const {ask,writes}=await selected(t);
  await ask('also drop rule three');
  assert.equal((await ask('require all remaining rules')).ok,false);
  assert.match((await ask('also drop rule one')).text,/At least one rule must remain/);
  assert.equal((await ask('refresh selected rules')).ok,false);
  assert.equal((await ask('approve')).ok,false);
  assert.deepEqual(writes,[]);
});
test('a changed candle blocks approval until separately reviewed',async t=>{
  const {ask,writes,rows,expire}=await selected(t);
  rows[8].high++;
  assert.equal((await ask('check my scenario before approval')).ok,false);
  assert.equal((await ask('approve')).ok,false);
  expire();
  await ask('refresh selected rules?');
  assert.equal((await ask('approve')).ok,false);
  assert.match((await ask('refresh selected rules')).text,/Fresh formula preview/);
  assert.deepEqual(writes,[]);
});
