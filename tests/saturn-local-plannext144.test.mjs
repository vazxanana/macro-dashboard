import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

const retry='recheck the alternative timeframe';
async function inspect(){
  const bars=(count,sec)=>Array.from({length:count},(_,i)=>({time:i*sec,open:100,high:110,low:90,close:100}));
  const s={now:400*3600e3,count:35,reads:0,allowed:true};
  const env={now:()=>s.now,chartState:()=>({market:'xau',frame:'1h',activeChart:1,layout:1,ready:true}),
    drawingChart:()=>({market:()=>'xau',interval:()=>'1h',bars:()=>bars(100,3600)}),
    load:()=>({}),save:()=>assert.fail('write'),deskCan:()=>false,desk:()=>assert.fail('draw'),
    plannerLearningAllowed:()=>true,goalAccess:()=>s.allowed,
    chartGoals:()=>[{market:'xau',frame:'4h',readiness:{state:'ready'}}],
    candles:async()=>{s.reads++;return bars(s.count,14400);}};
  const ask=q=>P.turn(q,env).run();
  await P.propose(env,{items:[20,50,150].map(n=>({kind:'ma',type:'ema',n}))});
  await ask('does this preview match my goals?');
  const answer=await ask('check that timeframe');
  assert.match(answer.text,/Original step 2.*newly blocked/);
  return Object.assign(s,{env,ask,answer});
}
test('saved alternative filters keep original preview numbers and never request candles',async()=>{
  const s=await inspect(),reads=s.reads;
  assert.equal(P.routeReview('which steps are newly blocked?',s.env,s.answer.text),true);
  const blocked=await s.ask('which steps are newly blocked?');
  assert.match(blocked.text,/Original step 2.*EMA 50 needs 50/);
  assert.doesNotMatch(blocked.text,/EMA 150/);
  assert.match((await s.ask('show still blocked steps')).text,/Previously blocked.*EMA 150/);
  assert.match((await s.ask('compare step one with the alternative timeframe')).text,/Original step 1.*Average value/s);
  assert.equal((await s.ask('show step 3 on the other interval')).ok,false);
  assert.match((await s.ask('show newly available steps')).text,/No newly available chart parts/);
  assert.equal(s.reads,reads);
});
test('refresh distinguishes recovery from a rollback without changing the original plan',async()=>{
  const s=await inspect();
  s.count=75;
  const fresh=await s.ask(retry);
  assert.match(fresh.text,/later closed candle.*EMA 50 needs 50.*→ available/s);
  s.count=30;
  assert.match((await s.ask(retry)).text,/older than the saved check/);
  assert.match((await s.ask('show still available steps')).text,/Original step 2/);
  assert.match((await s.ask('show the plan')).text,/XAU 1h/);
});
test('the saved comparison cannot outlive its original permissions or timer',async()=>{
  for(const expire of [s=>s.now+=120000,s=>s.allowed=false]){
    const s=await inspect(),reads=s.reads;
    expire(s);
    const reply=await s.ask(retry);
    assert.equal(reply.ok,false);
    assert.doesNotMatch(reply.text,/EMA|XAU/);
    assert.equal(s.reads,reads);
  }
});
