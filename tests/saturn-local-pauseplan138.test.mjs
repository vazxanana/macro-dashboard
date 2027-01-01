import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function fixture(){
 let now=36e7,reads=0;
 const st={market:'xau',frame:'1h',activeChart:1,layout:2,ready:true};
 const bars=Array.from({length:100},(_,i)=>({time:i*3600,open:100,high:110,low:90,close:100}));
 const env={now:()=>now,chartState:()=>({...st}),deskCan:()=>false,
  drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,bars:()=>bars}),
  load:()=>({}),save:()=>assert.fail('unexpected save'),desk:async()=>assert.fail('unexpected chart operation'),
  candles:async()=>{reads++;return [];}};
 const queue=q=>P.turn(q,env),ask=q=>queue(q).run();
 await P.propose(env,{items:[20,50].map(n=>({kind:'ma',type:'ema',n}))});
 await ask('change step one to EMA 25');
 await ask('change step one to EMA 30');
 await ask('show me');
 await ask('previous change');
 return {ask,queue,st,env,tick:ms=>now+=ms,reads:()=>reads};
}
test('resume the selected edit after another reader took the conversation',async()=>{
 const {ask,env,reads}=await fixture();
 const count=reads();
 assert.match((await ask('pause plan review')).text,/120 seconds/);
 P.release(env);
 assert.equal(P.routeReview('resume plan review',env,'elsewhere'),true);
 const result=await ask('resume plan review');
 assert.match(result.text,/Preview 1 to 2.*EMA 20.*EMA 25/s);
 assert.match((await ask('next change')).text,/Preview 2 to 3/);
 assert.equal(reads(),count);
});
test('a single side returns to the same version and never grants implicit approval',async()=>{
 const {ask,env}=await fixture();
 await ask('show the earlier version');
 await ask('pause the plan comparison');
 assert.equal((await ask('yes')).ok,false);
 P.release(env);
 assert.match((await ask('resume the plan comparison')).text,/Version 1.*EMA 20/s);
 assert.equal((await ask('apply that')).ok,false);
 assert.match((await ask('show step one')).text,/EMA 30/);
});
test('checking the time or pausing again cannot renew the original window',async()=>{
 const {ask,tick}=await fixture();
 await ask('pause plan review');
 tick(119000);
 assert.match((await ask('how long is left on my plan review?')).text,/1 seconds?/);
 await ask('pause plan review');
 tick(1000);
 assert.equal((await ask('resume plan review')).ok,false);
});
test('discard releases only the review and invalidates a queued resume',async()=>{
 const {ask,queue}=await fixture();
 await ask('pause plan review');
 const resume=queue('resume plan review');
 assert.match((await ask('discard plan review')).text,/plan itself is unchanged/);
 assert.equal((await resume.run()).ok,false);
 assert.equal((await ask('resume plan review')).ok,false);
 assert.match((await ask('cancel plan')).text,/Dropped the plan/);
});
for(const change of ['panel','market','frame','clock','reset','new draft']){
 test('no stale comparison after '+change,async()=>{
  const {ask,env,st,tick}=await fixture();
  await ask('pause plan review');
  if(change==='panel')st.activeChart=2;
  if(change==='market')st.market='xag';
  if(change==='frame')st.frame='15m';
  if(change==='clock')tick(-1);
  if(change==='reset')P.drop(env);
  if(change==='new draft')await P.propose(env,{items:[{kind:'ma',type:'ema',n:10}]});
  const result=await ask('resume plan review');
  assert.equal(result.ok,false);
  assert.doesNotMatch(result.text,/EMA 20|EMA 25/);
 });
}
