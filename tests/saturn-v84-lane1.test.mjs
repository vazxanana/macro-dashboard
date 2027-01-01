import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function interrupted(drift=false){
  const calls=[],state={market:'xau',frame:'1h',ready:true},studies=[];
  let now=1000,fail=true;
  const env={now:()=>now,load:()=>({}),alerts:()=>[],onDesk:()=>true,
    chartState:()=>state,snap:()=>({s:JSON.stringify({ind:studies}),lines:[]}),
    chart(market,frame){calls.push(market+frame);Object.assign(state,{market,frame});return 'Opened';},
    desk(step){calls.push(step.do);if(fail){fail=false;if(drift)state.market='xag';throw Error('offline');}
      for(const {t,n} of step.list)studies.push({t,p:{n}});return 'Added';}};
  const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
  const run=steps=>tasks.run(steps,env),ask=q=>run(plan(q));
  for(const q of ['plan a chart sequence, open gold fifteen minutes then add EMA twenty then open silver one hour then repeat step two then open gold four hours','fit chart plan into four actions']){
    const r=await ask(q);assert.ok(r.ok,r.text);
  }
  const stopped=await ask('apply chart plan batch');
  assert.match(stopped.text,/1 of 4 approved actions confirmed/);
  assert.deepEqual(calls,['xau15m','ind']);
  return {ask,plan,run,calls,state,expire:()=>now+=120000};
}
test('interruption keeps the confirmed prefix',async()=>{
  const {ask}=await interrupted();
  assert.match((await ask('show chart batch progress')).text,/Completed preview steps 1/);
});
test('natural questions explain the dependency and separate unapproved work',async()=>{
  const {ask,calls}=await interrupted();
  assert.match((await ask('What did you finish?')).text,/1\. Open/);
  const report=await ask("What's left?");
  assert.match(report.text,/Independent approved steps • 3/);
  assert.match(report.text,/Blocked approved steps • 4/);
  assert.match(report.text,/Deferred steps • 5/);
  assert.match((await ask('Why was step four skipped?')).text,/copied action from 2/);
  assert.equal(calls.length,2);
});
test('skip preview removes dependent copies and keeps deferred work for separate approval',async()=>{
  const {ask,calls}=await interrupted();
  const choice=await ask('Could you skip the failed step please?');
  assert.match(choice.text,/Excluded from this continuation • 2, 4/);
  assert.match(choice.text,/Still deferred • 5/);
  assert.equal(calls.length,2);
  // A question can illustrate a recovery without selecting it for approval.
  assert.equal((await ask('resume reviewed chart batch')).ok,false);
  assert.equal(calls.length,2);
  assert.match((await ask('skip the failed step')).text,/Excluded from this continuation • 2, 4/);
  const done=await ask('resume reviewed chart batch');
  assert.ok(done.ok,done.text);
  assert.deepEqual(calls,['xau15m','ind','xag1h']);
  assert.match((await ask('show remaining chart plan work')).text,/4h/);
});
test('retry through a spoken boundary never replays successes or runs beyond it',async()=>{
  const {ask,calls}=await interrupted();
  for(const n of ['one','five','nonsense'])assert.equal((await ask('retry through step '+n)).ok,false);
  const preview=await ask('Retry through step three.');
  assert.match(preview.text,/Still deferred • 4, 5/);
  assert.equal(calls.length,2);
  const done=await ask('resume that reviewed batch');
  assert.ok(done.ok,done.text);
  assert.deepEqual(calls,['xau15m','ind','ind','xag1h']);
});
test('one-step retry requires explicit approval and leaves later actions pending',async()=>{
  const {ask,calls}=await interrupted();
  assert.equal((await ask('resume that reviewed batch')).ok,false);
  const preview=await ask('try that step again');
  assert.match(preview.text,/Still deferred • 3, 4, 5/);
  assert.match((await ask('show that choice again')).text,/Still deferred • 3, 4, 5/);
  assert.equal(calls.length,2);
  const done=await ask('resume reviewed chart batch');
  assert.ok(done.ok,done.text);
  assert.deepEqual(calls,['xau15m','ind','ind']);
});
test('a delayed contextual approval cannot approve a replacement choice',async()=>{
  const {ask,calls,plan,run}=await interrupted();
  await ask('retry the rest');
  const stale=plan('resume that reviewed batch');
  await ask('let me choose again');
  await ask('skip that step');
  assert.match((await run(stale)).text,/earlier recovery choice/);
  assert.equal(calls.length,2);
});
test('changing selection without changing the indicator snapshot invalidates recovery',async()=>{
  const {ask,calls,state}=await interrupted();
  await ask('retry the remaining steps');
  state.market='xag';
  assert.match((await ask('resume reviewed chart batch')).text,/Recovery closed/);
  assert.equal(calls.length,2);
});
test('expired recovery closes and natural questions stop matching',async()=>{
  const {ask,calls,plan,expire}=await interrupted();
  expire();
  assert.match((await ask('what are my options')).text,/Recovery closed/);
  assert.notEqual(plan('retry just that step')?.[0]?.do,'batchRecovery');
  assert.equal(calls.length,2);
});
test('natural remaining-work question follows successful partial recovery',async()=>{
  const {ask,calls}=await interrupted();
  await ask('retry just that step');
  await ask('resume reviewed chart batch');
  const r=await ask("What's left?");
  assert.match(r.text,/2 completed and locked, 3 remaining/);
  assert.match(r.text,/4h/);
  assert.equal(calls.length,3);
});
test('a failed action that also changed selection never arms a retry',async()=>{
  const {ask,calls,plan}=await interrupted(true);
  assert.notEqual(plan('retry just that step')?.[0]?.do,'batchRecovery');
  assert.equal((await ask('preview retry failed batch step')).ok,false);
  assert.equal(calls.length,2);
});
