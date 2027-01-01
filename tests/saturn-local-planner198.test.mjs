import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function setup(box=false){
 const now=1800000000000;
 const state={market:'xau',frame:'1h',activeChart:1,layout:2,ready:true};
 const bars=Array.from({length:110},(_,i)=>({time:now/1000-(120-i)*3600,open:100,high:102+i/100,low:99,close:101}));
 const writes=[],saved=[];
 const env={now:()=>now,chartState:()=>state,deskCan:k=>k!=='rows',
  drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,bars:()=>bars}),
  desk:async a=>{
   if(a.do==='saved')return saved;
   writes.push(a);
   if(a.do==='shapes'){
    const added=a.add.map(x=>JSON.stringify(x));saved.push(...added);
    return {added,kept:0};
   }
   return 'added';
  }};
 const ask=q=>P.turn(q,env).run();
 const items=[10,20,30,40].map(n=>({kind:'ma',type:'ema',n}));
 if(box)items[0]={kind:'range',n:8};
 assert.ok((await P.propose(env,{items})).ok);
 assert.ok((await ask('approve step by step')).ok);
 return {ask,writes,saved,env,state};
}
test('questions about resuming do not execute and cover only the requested range',async()=>{
 const {ask,writes,env}=await setup();
 assert.ok(P.ownsReview('where should we resume?',env,''));
 assert.match((await ask('where should we resume?')).text,/Completed.*EMA 10.*2\. EMA 20.*before action 3/s);
 assert.match((await ask('can you run steps two through three?')).text,/Preview only.*EMA 20.*EMA 30.*before action 4/s);
 assert.match((await ask('run step 2?!')).text,/Preview only/);
 assert.equal(writes.length,1);
});
test('does not repeat, bypass or reinterpret a reversed or contradictory range',async()=>{
 const {ask,writes}=await setup();
 assert.match((await ask('resume from step 1')).text,/completed.*won’t repeat/);
 assert.match((await ask('run step 3')).text,/bypass action 2/);
 for(const q of ['run step 2 to 1','run steps 2 through 7','run only action 2 through 3'])assert.equal((await ask(q)).ok,false);
 assert.equal(writes.length,1);
});
test('numbered continuation stops exactly once, repeated request is rejected',async()=>{
 const {ask,writes}=await setup();
 const q='resume from action two through action three';
 assert.match((await ask(q)).text,/Paused after action 3/);
 assert.equal((await ask(q)).ok,false);
 assert.deepEqual(writes.map(a=>a.list[0].n),[10,20,30]);
 assert.ok((await ask('run step four')).ok);
 assert.deepEqual(writes.map(a=>a.list[0].n),[10,20,30,40]);
});
test('resumption cannot approve a correction or restore the original setting',async()=>{
 const {ask,writes}=await setup();
 await ask('change step two to SMA 25');
 assert.equal((await ask('run step two')).ok,false);
 await ask('approve pending correction');
 assert.match((await ask('show safe resume point')).text,/SMA 25/);
 await ask('resume without repeating completed steps');
 assert.deepEqual(writes.map(a=>a.list[0]),[{t:'ema',n:10},{t:'sma',n:25}]);
});
test('skipped steps stay skipped when resuming all',async()=>{
 const {ask,writes}=await setup();
 await ask('skip this step and pause');
 assert.match((await ask('run action 2')).text,/skipped/);
 assert.ok((await ask('continue all without repeating completed work')).ok);
 assert.deepEqual(writes.map(a=>a.list[0].n),[10,30,40]);
});
test('missing, duplicate and malformed saved records stop before any further writes',async()=>{
 for(const mutate of [s=>s.pop(),s=>s.push(s[0]),s=>s.push(null)]){
  const {ask,saved,writes}=await setup(true);
  assert.ok(saved.length);
  mutate(saved);
  assert.equal((await ask('run step 2')).ok,false);
  assert.equal(writes.length,1);
 }
});
test('the exact continuation rechecks panel and interruption after reading drawings',async()=>{
 for(const interrupt of [true,false]){
  const {ask,env,writes,saved,state}=await setup(true);
  env.desk=async a=>{
   assert.equal(a.do,'saved');
   if(interrupt)P.interrupt(env);else state.activeChart=2;
   return saved;
  };
  assert.equal((await ask('run step 2')).ok,false);
  assert.equal(writes.length,1);
 }
});
test('a lost acknowledgement cannot be silently retried by the numbered path',async()=>{
 const {ask,env}=await setup();
 let attempts=0;
 env.desk=async()=>{attempts++;throw Error('no acknowledgement');};
 assert.equal((await ask('run action 2')).ok,false);
 const n=attempts;
 assert.match((await ask('run action 2')).text,/partial changes|Cleanup/);
 assert.equal(attempts,n);
});
