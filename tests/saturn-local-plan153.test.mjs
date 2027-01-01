import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

const review='which steps can run now?',apply='apply ready-first order';
async function paused(fail=false){
 let now=1800000000000;
 const state={activeChart:1,layout:2,ready:true,market:'xau',frame:'1h'};
 const bars=Array.from({length:110},(_,i)=>({time:now/1000-(120-i)*3600,open:100,high:102,low:99,close:101}));
 const missing=new Set(['rows']),writes=[];
 const env={now:()=>now,chartState:()=>state,
  drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,bars:()=>bars}),
  deskCan:key=>!missing.has(key),desk:async a=>{
   writes.push(a.do==='ind'?a.list[0].n:a.do);
   if(fail)throw Object.assign(Error('page busy'),{plain:true});
   if(a.do==='shapes')return {added:a.add.map(JSON.stringify),kept:0};
   return 'added';
  }};
 const ask=q=>P.turn(q,env).run();
 const ema=n=>({kind:'ma',type:'ema',n});
 const preview=await P.propose(env,{items:[ema(10),ema(20),{kind:'range',n:20},ema(30),ema(40)]});
 assert.equal(preview.ok,true);
 assert.equal((await ask('approve step by step')).ok,!fail);
 missing.add('shapes');
 return {ask,writes,missing,state,env,tick:minutes=>now+=minutes*60000};
}
test('report all controls and stop point, then move only after a separate order request',async()=>{
 const f=await paused();
 const reply=await f.ask(review);
 assert.match(reply.text,/2\. EMA 20 — Controls ready[\s\S]*3\..*Needs drawing tools[\s\S]*4\. EMA 30 — Controls ready, waiting/);
 assert.match(reply.text,/continue through action 2[\s\S]*2, 4, 5, 3/);
 assert.match((await f.ask(apply)).text,/continue through action 4/);
 assert.deepEqual(f.writes,[10]);
 assert.match((await f.ask('undo reorder')).text,/4\. Waiting — EMA 30/);
 assert.deepEqual(f.writes,[10]);
});
test('run the reviewed prefix, then reconnect and finish the remaining drawing',async()=>{
 const f=await paused();
 await f.ask(review);
 await f.ask(apply);
 await f.ask('continue through action 4');
 assert.deepEqual(f.writes,[10,20,30,40]);
 assert.equal((await f.ask('continue all')).ok,false);
 f.missing.delete('shapes');
 assert.match((await f.ask(review)).text,/All remaining controls are available/);
 await f.ask('continue all');
 assert.deepEqual(f.writes,[10,20,30,40,'shapes']);
});
test('reordering needs a fresh review and matching approval context',async()=>{
 for(const change of [f=>f.missing.clear(),f=>f.missing.add('ind'),f=>f.state.activeChart=2,
    f=>f.tick(90),f=>f.ask('show remaining steps'),f=>f.ask('put action 4 next')]){
   const f=await paused();
   assert.equal((await f.ask(apply)).ok,false);
   await f.ask(review);
   await change(f);
   assert.equal((await f.ask(apply)).ok,false);
   assert.deepEqual(f.writes,[10]);
 }
});
test('a failed write cannot be moved past or retried through a readiness question',async()=>{
 const f=await paused(true);
 assert.match((await f.ask('show missing controls')).text,/partial changes.*page busy/);
 assert.equal((await f.ask(apply)).ok,false);
 assert.deepEqual(f.writes,[10]);
});
test('a delayed acceptance cannot reuse a replaced review',async()=>{
 const f=await paused();
 await f.ask(review);
 const old=P.turn(apply,f.env);
 await f.ask('show remaining steps');
 assert.equal((await old.run()).ok,false);
 assert.deepEqual(f.writes,[10]);
});
