import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function fixture(fail=false){
  let now=Date.UTC(2026,11,22,12);
  const st={market:'xau',frame:'1h',activeChart:1,layout:2,ready:true},writes=[];
  const candles=Array.from({length:120},(_,i)=>({time:now/1000-3600*(120-i),open:100+i,high:102+i,low:99+i,close:101+i}));
  const env={chartState:()=>({...st}),now:()=>now,load:()=>({}),save:()=>{},
    drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,replay:()=>false,sec:()=>3600,bars:()=>candles,fmt:v=>v.toFixed(2)}),
    deskCan:k=>k==='ind',candles:async()=>candles,
    desk:async a=>{
      writes.push(a);
      if(a.do==='ind'&&a.list[0].n===20&&fail){fail=false;throw Error('do not echo private adapter text');}
      return a.list?.[0]?.n===9?'already on chart':'added';
    }};
  const ask=q=>P.turn(q,env).run();
  await P.propose(env,{items:[9,20,50].map(n=>({kind:'ma',type:'ema',n}))});
  const reply=await ask('approve');
  return {ask,env,st,writes,reply,tick:n=>now+=n};
}
test('execution receipt distinguishes newly added versus already present without running any actions',async()=>{
  const p=await fixture();
  assert.equal(p.reply.ok,true,p.reply.text);
  const n=p.writes.length;
  assert.equal(P.ownsReview('show my plan receipt',p.env),true);
  assert.match((await p.ask('show my plan receipt')).text,/1\. EMA 9 — reused.*2\. EMA 20 — added.*3\. EMA 50 — added/s);
  assert.doesNotMatch((await p.ask('show reused actions on the receipt')).text,/EMA 20/);
  await p.ask('explain receipt action two');
  const stale=P.turn('next receipt action',p.env);
  assert.match((await p.ask('previous receipt action')).text,/EMA 9/);
  assert.equal((await stale.run()).ok,false);
  assert.equal((await p.ask('previous receipt action')).ok,false);
  assert.match((await p.ask('was that already there?')).text,/reused/);
  assert.equal(p.writes.length,n);
});
test('retry counts survive completion without exposing desk error text',async()=>{
  const p=await fixture(true);
  assert.equal(p.reply.ok,false);
  assert.equal((await p.ask('continue all')).ok,true);
  const result=await p.ask('show retried actions on the receipt');
  assert.match(result.text,/2\. EMA 20.*Stopped 1 time before completion/);
  assert.doesNotMatch(result.text,/private adapter|EMA 50/);
});
test('a skipped failed action is not a successful retry',async()=>{
  const p=await fixture(true);
  await p.ask('skip that step and continue');
  assert.match((await p.ask('show skipped steps on the receipt')).text,/EMA 20 — skipped.*before being skipped/);
  assert.match((await p.ask('list retried steps in the receipt')).text,/No matching actions/);
});
test('receipt review does not extend expiry, switch panels or survive release',async()=>{
  const p=await fixture();
  p.st.activeChart=2;
  assert.equal((await p.ask('show the execution receipt')).ok,false);
  p.st.activeChart=1;
  p.tick(119000);
  assert.equal((await p.ask('show the execution receipt')).ok,true);
  p.tick(1000);
  assert.match((await p.ask('show the execution receipt')).text,/expired/);
  P.release(p.env);
  assert.equal(P.ownsReview('show the execution receipt',p.env),false);
});
