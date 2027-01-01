import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

async function fixture(focus){
 let now=1800000000000;
 const st={activeChart:1,market:'xau',frame:'1h',ready:true},calls=[],missing=new Set();
 const intervals={'1d':86400,'4h':14400,'1h':3600,'15m':900};
 function bars(k,f){
  calls.push(k+' '+f);
  if(missing.has(f))return [];
  const n=intervals[f];
  return Array.from({length:100},(_,i)=>({time:Math.floor(now/1000/n)*n-(100-i)*n,open:100,low:95,high:105,close:101}));
 }
 const env={now:()=>now,chartState:()=>({...st}),drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,
  fmt:String,bars:()=>bars(st.market,st.frame),replay:()=>false}),candles:bars,engine:()=>({last:null}),
  desk:()=>assert.fail('unexpected write')};
 const queue=q=>M.turn(q,env),ask=q=>queue(q).run();
 assert.ok((await ask('analyse gold')).ok);
 if(focus)assert.ok((await ask(focus)).ok);
 await ask('pause timeframe review');
 now+=900000;
 calls.length=0;
 assert.match((await ask('resume timeframe review')).text,/Nothing refreshed/);
 assert.deepEqual(calls,[]);
 return {env,st,ask,queue,tick:n=>now+=n,calls,missing};
}
test('explicit comparison rechecks every input once and preserves the recorded pair',async()=>{
 const {ask,calls}=await fixture();
 const answer=await ask('what changed since then?');
 assert.match(answer.text,/Closed-candle recheck.*M15 \(1 newer closed candle visible\)/s);
 assert.deepEqual(calls.sort(),['xau 15m','xau 1d','xau 1h','xau 4h']);
 calls.length=0;
 assert.match((await ask('repeat the comparison')).text,/From the same comparison.*M15 \(1 newer/s);
 assert.deepEqual(calls,[]);
});
test('preserve invalidation focus and distinguish an explicit all-frames request',async()=>{
 const first=await fixture('what would invalidate it?');
 assert.match((await first.ask('compare that with now')).text,/invalidation.*Only a candle close/s);
 const second=await fixture('what would invalidate it?');
 assert.match((await second.ask('what changed across all timeframes since then?')).text,/M15 · all\./);
});
test('missing selected feed cannot replace baseline and a retry sees the original gap',async()=>{
 const {ask,missing}=await fixture();
 missing.add('15m');
 const failed=await ask('what changed on M15 since then?');
 assert.equal(failed.ok,false);
 assert.match(failed.text,/kept the earlier snapshot/);
 missing.clear();
 assert.match((await ask('what changed on M15 since then?')).text,/1 newer closed candle visible/);
});
test('unknown intervals do not start a request',async()=>{
 const {ask,calls}=await fixture();
 assert.equal((await ask('what changed on M5 since then?')).ok,false);
 assert.deepEqual(calls,[]);
});
for(const cause of ['panel','age','turn','release','clock'])test('queued comparison checks '+cause+' before reading',async()=>{
 const {queue,st,tick,env,calls}=await fixture();
 const task=queue('what changed while I was away?');
 if(cause==='panel')st.activeChart++;
 if(cause==='age')tick(900000);
 if(cause==='turn')queue('show feed status');
 if(cause==='release')M.release(env);
 if(cause==='clock')tick(-900001);
 assert.equal((await task.run()).ok,false);
 assert.deepEqual(calls,[]);
});
test('a changed panel during an asynchronous read suppresses its result',async()=>{
 const {env,st,ask}=await fixture();
 const bars=env.candles;
 env.candles=async(...args)=>{st.activeChart=2;return bars(...args);};
 const result=await ask('what changed since then?');
 assert.equal(result.ok,false);
 assert.doesNotMatch(result.text,/XAU|newer closed candle/);
});
