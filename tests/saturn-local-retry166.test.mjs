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
test('preserve the selection on questions, including full-width punctuation and direct parsing',async()=>{
 const {ask,calls,run}=await interrupted();
 await ask('retry step three');
 for(const q of [approve+'?',approve+'？','cancel that choice?','discard interrupted chart batch?','retry the rest?']){
  await ask(q);
  assert.equal(calls.length,2);
 }
 await run(tasks.plan(approve+'?'));
 assert.equal(calls.length,2);
 assert.match((await ask('review my recovery choice')).text,/Execution order • 3\./);
 await ask(approve);
 assert.deepEqual(calls,['xau15m','ema','rsi']);
});
test('preview and adopt dependencies without replaying completed actions',async()=>{
 const {ask,calls,plan,run}=await interrupted();
 await ask('retry step three');
 const old=plan(approve);
 assert.match((await ask('what if we add step five to the retry?')).text,/What-if only.*Added to retry • 2, 4, 5/s);
 assert.match((await ask('review my recovery choice')).text,/Execution order • 3\./);
 assert.match((await ask('add step five')).text,/Execution order • 2, 3, 4, 5/);
 assert.match((await ask('show retry dependencies')).text,/copied action from step 2/);
 assert.match((await run(old)).text,/earlier recovery choice/);
 assert.equal(calls.length,2);
});
test('protect prerequisites, remove dependent steps explicitly and restore the original choice',async()=>{
 const {ask,calls}=await interrupted();
 await ask('retry steps three and seven');
 assert.match((await ask('drop step two')).text,/Still required • 2/);
 assert.match((await ask('drop step two and dependents')).text,/Execution order • 3\./);
 assert.match((await ask('undo recovery edit')).text,/Execution order • 2, 3, 4, 5, 6, 7/);
 assert.match((await ask('redo recovery edit')).text,/Execution order • 3\./);
 assert.match((await ask('replace step three with step four')).text,/Execution order • 4\./);
 assert.match((await ask('compare recovery choices')).text,/Added to retry • 4/);
 assert.match((await ask('restore original retry')).text,/Execution order • 2, 3, 4, 5, 6, 7/);
 assert.equal(calls.length,2);
});
test('strict selection, locked steps, deferred steps and original timeout survive edits',async()=>{
 const {ask,calls,expire}=await interrupted();
 await ask('retry steps three and five');
 for(const q of ['keep only step five','add step one','add step eight','remove step seven']){
  assert.equal((await ask(q)).ok,false,q);
 }
 assert.match((await ask('keep only step three')).text,/Execution order • 3\./);
 expire();
 assert.match((await ask('undo recovery edit')).text,/Recovery closed/);
 assert.equal(calls.length,2);
});
