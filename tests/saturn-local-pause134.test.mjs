import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function paused(){
 let now=1800000000000,fail=0;
 const state={activeChart:1,market:'xau',frame:'1h',layout:2,ready:true};
 const bars=Array.from({length:110},(_,i)=>({time:now/1000-(120-i)*3600,open:99,high:101,low:98,close:100}));
 const drawn=[];
 const env={now:()=>now,chartState:()=>state,drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,bars:()=>bars}),
  deskCan:()=>true,desk:async a=>{
   if(a.do!=='ind')throw Error('Unexpected '+a.do);
   const n=a.list[0].n;
   if(fail===n)throw Error('busy');
   drawn.push(n);
   return 'indicator added';
  }};
 const ask=q=>P.turn(q,env).run();
 await P.propose(env,{items:[10,20,30,40,50].map(n=>({kind:'ma',type:'ema',n}))});
 assert.equal((await ask('approve step by step')).ok,true);
 assert.deepEqual(drawn,[10]);
 return {ask,env,drawn,state,advance:ms=>now+=ms,fail:n=>fail=n};
}
test('reorder the pending queue, inspect evidence and restore without executing',async()=>{
 const {ask,drawn}=await paused();
 assert.match((await ask('put step five next')).text,/2\. Next.*EMA 50/);
 assert.match((await ask('explain the next step')).text,/EMA 50.*Next[\s\S]*closed candles/);
 assert.match((await ask('undo reorder')).text,/2\. Next.*EMA 20/);
 assert.deepEqual(drawn,[10]);
});
test('old action numbers become stale as soon as the order changes',async()=>{
 const {env,ask,drawn}=await paused();
 const detail=P.turn('explain action 2',env);
 await ask('swap actions 2 and 4');
 assert.equal((await detail.run()).ok,false);
 await ask('run the next two steps');
 assert.deepEqual(drawn,[10,40,30]);
 assert.equal((await ask('undo reorder')).ok,false);
 await ask('continue');
 assert.deepEqual(drawn,[10,40,30,20]);
});
test('relative moves preserve completed actions and range boundaries',async()=>{
 const {ask,drawn}=await paused();
 assert.equal((await ask('move step 1 after step 4')).ok,false);
 await ask('move action 2 after 4');
 await ask('move action 5 before 3');
 await ask('continue until before action 4');
 assert.deepEqual(drawn,[10,30,50]);
 await ask('continue through action 4');
 assert.deepEqual(drawn,[10,30,50,40]);
});
test('no partial execution for invalid ranges, switched panels or expired pauses',async()=>{
 const {ask,state,drawn,advance}=await paused();
 for(const q of ['continue through step 1','run the next 5 steps','run next zero actions','continue until before action 6']){
  assert.equal((await ask(q)).ok,false);
 }
 state.activeChart=2;
 assert.equal((await ask('put action 2 last')).ok,false);
 state.activeChart=1;advance(91*60000);
 assert.equal((await ask('run next two actions')).ok,false);
 assert.deepEqual(drawn,[10]);
});
test('after an interrupted range a retry runs just the failed action',async()=>{
 const {ask,drawn,fail}=await paused();
 fail(30);
 assert.equal((await ask('run next three steps')).ok,false);
 assert.equal((await ask('swap steps 3 and 4')).ok,false);
 fail(0);
 await ask('retry');
 assert.deepEqual(drawn,[10,20,30]);
});
test('see where a short run would stop before authorizing it',async()=>{
 const {ask,drawn}=await paused();
 assert.match((await ask('what happens if we run the next two steps?')).text,/EMA 20[\s\S]*EMA 30[\s\S]*pause before 4\. EMA 40/);
 assert.deepEqual(drawn,[10]);
 await ask('continue and stop before step four');
 assert.deepEqual(drawn,[10,20,30]);
});
