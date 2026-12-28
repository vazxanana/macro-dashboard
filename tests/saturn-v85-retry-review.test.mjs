import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const approve='resume reviewed chart batch';
const cancel='cancel chart batch recovery choice';
const setup='plan a chart sequence, open gold fifteen minutes then add EMA twenty then add RSI fourteen then open silver one hour then repeat step two then open gold four hours then repeat step five then open silver fifteen minutes';

function chart(){
  const calls=[],state={market:'xau',frame:'1h',ready:true,activeChart:1,layout:1},studies=[];
  let fail=true,failSilver=false;
  const env={now:()=>1000,load:()=>({}),alerts:()=>[],onDesk:()=>true,
    chartState:()=>state,snap:()=>({s:JSON.stringify({ind:studies}),lines:[]}),
    chart(market,frame){calls.push(market+frame);Object.assign(state,{market,frame});return 'Opened';},
    desk(step){
      const item=step.list[0];calls.push(item.t);
      if(fail){fail=false;throw Error('offline');}
      if(failSilver&&state.market==='xag'){failSilver=false;throw Error('interrupted');}
      if(!studies.some(x=>x.t===item.t))studies.push({t:item.t,p:{n:item.n}});
      return 'Added';
    }};
  const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
  const run=steps=>tasks.run(steps,env),ask=q=>run(plan(q));
  async function stop(){
    for(const q of [setup,'fit chart plan into seven actions']){
      const r=await ask(q);assert.ok(r.ok,r.text);
    }
    assert.match((await ask('apply chart plan batch')).text,/1 of 7 approved actions confirmed/);
    assert.deepEqual(calls,['xau15m','ema']);
  }
  return {ask,plan,run,calls,state,studies,stop,interruptSilver:()=>failSilver=true};
}

test('approval planned before any interruption cannot approve a later retry',async()=>{
  const p=chart(),stale=p.plan(approve);
  await p.stop();
  await p.ask('retry step three');
  assert.match((await p.run(stale)).text,/earlier recovery choice/);
  assert.equal(p.calls.length,2);
  assert.ok((await p.ask(approve)).ok);
  assert.deepEqual(p.calls,['xau15m','ema','rsi']);
});

for(const q of [cancel,'discard interrupted chart batch'])test('delayed '+q+' leaves replacement choice intact',async()=>{
  const p=chart();await p.stop();
  await p.ask('retry step two');
  const stale=p.plan(q);
  await p.ask(cancel);
  await p.ask('retry step three');
  assert.match((await p.run(stale)).text,/earlier recovery choice/);
  assert.ok((await p.ask(approve)).ok);
  assert.deepEqual(p.calls,['xau15m','ema','rsi']);
});

for(const q of ['retry steps two and five','preview retry remaining chart batch'])test('a late '+q+' cannot re-arm a cancelled selection',async()=>{
  const p=chart();await p.stop();
  await p.ask('retry step three');await p.ask(cancel);
  const stale=p.plan(q);
  await p.ask('retry step four');await p.ask(cancel);
  assert.match((await p.run(stale)).text,/earlier recovery choice/);
  assert.equal((await p.ask(approve)).ok,false);
  assert.equal(p.calls.length,2);
});

test('one-step inspection includes locked and deferred numbers without changing approval',async()=>{
  const p=chart();await p.stop();
  await p.ask('retry step three');
  assert.match((await p.ask('explain chart batch step one')).text,/1\. Open.*confirmed/);
  assert.match((await p.ask('explain chart batch step eight')).text,/8\. Open.*deferred/);
  assert.ok((await p.ask(approve)).ok);
  assert.deepEqual(p.calls,['xau15m','ema','rsi']);
});

test('second interruption rejects old operations while keeping original numbers for the remaining chain',async()=>{
  const p=chart();await p.stop();p.interruptSilver();
  await p.ask('retry steps five and seven');
  const old=p.plan('discard interrupted chart batch');
  assert.match((await p.ask(approve)).text,/Original preview step 5/);
  assert.match((await p.run(old)).text,/earlier recovery choice/);
  assert.equal((await p.ask('retry step four')).ok,false);
  assert.match((await p.ask('retry step seven')).text,/Execution order • 5, 6, 7/);
  assert.ok((await p.ask(approve)).ok);
  assert.deepEqual(p.calls,['xau15m','ema','ema','xag1h','ema','ema','xau4h','ema']);
});

for(const change of ['activeChart','layout','indicators'])test('a change in '+change+' invalidates subset approval',async()=>{
  const p=chart();await p.stop();
  await p.ask('retry step seven');
  if(change==='indicators')p.studies.push({t:'ema',p:{n:7}});
  else p.state[change]=2;
  assert.match((await p.ask(approve)).text,/Recovery closed/);
  assert.equal((await p.ask(approve)).ok,false);
  assert.equal(p.calls.length,2);
});
