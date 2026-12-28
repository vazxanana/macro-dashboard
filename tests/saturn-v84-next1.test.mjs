import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function interrupted(second=false){
  const calls=[],state={market:'xau',frame:'1h',ready:true},studies=[];
  let now=1000,fail=true;
  const env={now:()=>now,load:()=>({}),alerts:()=>[],onDesk:()=>true,
    chartState:()=>state,snap:()=>({s:JSON.stringify({ind:studies}),lines:[]}),
    chart(market,frame){calls.push(market+frame);Object.assign(state,{market,frame});return 'Opened';},
    desk(step){
      const item=step.list[0];calls.push(item.t);
      if(fail){fail=false;throw Error('offline');}
      if(second&&state.market==='xag'){second=false;throw Error('again');}
      if(!studies.some(x=>x.t===item.t))studies.push({t:item.t,p:{n:item.n}});
      return 'Added';
    }};
  const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
  const run=steps=>tasks.run(steps,env),ask=q=>run(plan(q));
  const setup='plan a chart sequence, open gold fifteen minutes then add EMA twenty then add RSI fourteen then open silver one hour then repeat step two then open gold four hours then repeat step five then open silver fifteen minutes';
  for(const q of [setup,'fit chart plan into seven actions']){
    const r=await ask(q);assert.ok(r.ok,r.text);
  }
  assert.match((await ask('apply chart plan batch')).text,/1 of 7 approved actions confirmed/);
  assert.deepEqual(calls,['xau15m','ema']);
  return {ask,plan,run,calls,state,expire:()=>now+=120000};
}
const approve='resume reviewed chart batch';
test('transitive prerequisites are added once in plan order and clearly identified',async()=>{
  const {ask,calls}=await interrupted();
  const r=await ask('Retry steps seven and five.');
  assert.match(r.text,/Requested • 5, 7. Required additions • 2, 4, 6/);
  assert.match(r.text,/Step 7 uses copied action from original step 5/);
  assert.match(r.text,/Step 2 uses active chart from original step 1 • confirmed, no replay/);
  assert.match(r.text,/Excluded from this continuation • 3/);
  assert.match(r.text,/Still deferred • 8/);
  assert.equal(calls.length,2);
  const done=await ask(approve);assert.ok(done.ok,done.text);
  assert.deepEqual(calls,['xau15m','ema','ema','xag1h','ema','xau4h','ema']);
  assert.match((await ask("what's left")).text,/15m/);
  assert.equal((await ask(approve)).ok,false);
  assert.equal(calls.length,7);
});
test('only refuses implicit dependencies and does not arm approval',async()=>{
  const {ask,calls}=await interrupted();
  const r=await ask('retry only step five');
  assert.equal(r.ok,false);assert.match(r.text,/miss prerequisites • 2, 4/);
  assert.equal((await ask(approve)).ok,false);
  assert.equal(calls.length,2);
});
test('overlapping ranges and duplicate numbers cannot trigger duplicate actions',async()=>{
  const {ask,calls}=await interrupted();
  assert.match((await ask('retry steps four through six, five and two')).text,/Execution order • 2, 4, 5, 6/);
  const r=await ask(approve);assert.ok(r.ok,r.text);
  assert.deepEqual(calls,['xau15m','ema','ema','xag1h','ema','xau4h']);
});
test('independent selection avoids the failed action and explains downstream exclusions',async()=>{
  const {ask,calls}=await interrupted();
  const r=await ask('retry only steps three and four');
  assert.match(r.text,/Exclude 5 • needs copied action from omitted step 2/);
  assert.match(r.text,/Exclude 7 • needs copied action from omitted step 5/);
  assert.match(r.text,/Still deferred • 6, 8/);
  assert.ok((await ask(approve)).ok);
  assert.deepEqual(calls,['xau15m','ema','rsi','xag1h']);
});
test('inspection does not arm or replace a selection',async()=>{
  const {ask,calls}=await interrupted();
  assert.match((await ask('explain recovery steps five and seven')).text,/Inspection only/);
  assert.equal((await ask(approve)).ok,false);
  await ask('retry step three');
  await ask('explain recovery steps four and five');
  assert.equal((await ask('retry step four')).ok,false);
  await ask(approve);
  assert.deepEqual(calls,['xau15m','ema','rsi']);
});
test('invalid, already confirmed and out-of-budget numbers reject the whole request',async()=>{
  const {ask,calls}=await interrupted();
  for(const q of ['retry steps two and one','retry steps two and eight','retry steps five through two','retry steps two and bogus','retry steps 2, 99']){
    const r=await ask(q);assert.equal(r.ok,false,q+' '+r.text);
  }
  assert.equal((await ask(approve)).ok,false);assert.equal(calls.length,2);
});
test('a second failure retains original numbers and cannot replay either confirmed prefix',async()=>{
  const {ask,calls}=await interrupted(true);
  await ask('retry steps five and seven');
  const stop=await ask(approve);
  assert.match(stop.text,/Original preview step 5/);
  assert.equal((await ask('retry steps two and five')).ok,false);
  const next=await ask('retry step seven');
  assert.match(next.text,/Execution order • 5, 6, 7/);
  const done=await ask(approve);assert.ok(done.ok,done.text);
  assert.deepEqual(calls,['xau15m','ema','ema','xag1h','ema','ema','xau4h','ema']);
});
test('cancel and expiry revoke subset approval',async()=>{
  const {ask,calls,expire}=await interrupted();
  await ask('retry steps 3 and 4');await ask('cancel that choice');
  assert.equal((await ask(approve)).ok,false);
  await ask('retry step 4');expire();
  assert.match((await ask(approve)).text,/Recovery closed/);
  assert.equal(calls.length,2);
});
test('a delayed explicit approval cannot run a newly selected subset',async()=>{
  const {ask,plan,run,calls}=await interrupted();
  await ask('retry steps 3 and 4');
  const stale=plan(approve);
  await ask('let me choose again');
  await ask('retry step 2');
  assert.match((await run(stale)).text,/earlier recovery choice/);
  assert.equal(calls.length,2);
  assert.ok((await ask(approve)).ok);
  assert.deepEqual(calls,['xau15m','ema','ema']);
});
