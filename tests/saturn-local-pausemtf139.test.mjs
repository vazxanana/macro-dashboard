import {test} from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

async function fixture(){
 let now=1800000000000;
 const st={activeChart:1,market:'xau',frame:'1h',ready:true},calls=[];
 const intervals={'1d':86400,'4h':14400,'1h':3600,'15m':900};
 function bars(k,f){
  calls.push(k+' '+f);
  const n=intervals[f];
  return Array.from({length:100},(_,i)=>({time:Math.floor(now/1000/n)*n-(100-i)*n,open:100,low:95,high:105,close:101}));
 }
 const env={now:()=>now,chartState:()=>({...st}),drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,fmt:String,
  bars:()=>bars(st.market,st.frame),replay:()=>!!st.replay}),candles:bars,engine:()=>({last:null}),
  desk:()=>assert.fail('unexpected write')};
 const queue=q=>M.turn(q,env),ask=q=>queue(q).run(),read=()=>M.pausedReview(env);
 assert.ok((await ask('analyse gold')).ok);
 calls.length=0;
 return {env,st,ask,read,queue,tick:n=>now+=n,calls};
}
test('explicit pause only, status is read-only and a resumed review retains the snapshot',async()=>{
 const {ask,queue,read,tick,calls}=await fixture();
 assert.equal(read(),null);
 assert.match((await ask('pause timeframe review?')).text,/open/);
 assert.equal(read(),null);
 tick(120000);
 assert.ok((await ask('pause timeframe review')).ok);
 const saved=read();
 assert.deepEqual(Object.keys(saved.token),[]);
 assert.equal(saved.remainingMs,1680000);
 assert.equal(queue('hello there'),null);
 assert.equal(queue('tell me a joke'),null);
 tick(5000);
 await ask('pause timeframe review');
 assert.equal(read().token,saved.token);
 assert.equal(read().remainingMs,1675000);
 const resumed=await ask('resume timeframe review');
 assert.match(resumed.text,/Recorded XAU reading.*Daily, H4, H1, M15.*Nothing refreshed or drawn/);
 assert.equal(read(),null);
 await ask('pause timeframe review');
 assert.notEqual(read().token,saved.token);
 assert.equal(read().remainingMs,1675000);
 assert.deepEqual(calls,[]);
});
test('resuming retains a focused question and has no action or fresh feed request',async()=>{
 const {ask,calls}=await fixture();
 await ask('what would invalidate it?');
 calls.length=0;
 await ask('pause timeframe review');
 const answer=await ask('resume timeframe review');
 assert.match(answer.text,/Only a candle close/);
 assert.deepEqual(calls,[]);
});
test('a queued resume cannot override discard or a new reading',async()=>{
 for(const cause of ['discard','new']){
  const {ask,queue,read}=await fixture();
  await ask('pause timeframe review');
  const stale=queue('resume timeframe review');
  await ask(cause==='discard'?'discard timeframe review':'analyse silver');
  assert.equal((await stale.run()).ok,false);
  assert.equal(read(),null);
  if(cause==='new'){
   await ask('pause timeframe review');
   assert.match((await ask('resume timeframe review')).text,/XAG/);
  }
 }
});
for(const cause of ['panel','market','frame','clock','expiry','replay','release','unavailable']){
 test('paused timeframe snapshot rejects '+cause,async()=>{
  const {ask,read,tick,st,env}=await fixture();
  await ask('pause timeframe review');
  if(cause==='panel')st.activeChart++;
  if(cause==='market')st.market='xag';
  if(cause==='frame')st.frame='15m';
  if(cause==='clock')tick(-1);
  if(cause==='expiry')tick(1800000);
  if(cause==='replay')st.replay=true;
  if(cause==='release')M.release(env);
  if(cause==='unavailable')st.ready=false;
  assert.equal(read(),null);
  const answer=await ask('resume timeframe review');
  assert.equal(answer.ok,false);
  assert.doesNotMatch(answer.text,/XAU/);
 });
}

test('paused progress counts intervals without recalculating',async()=>{
 const {ask,read,env,calls}=await fixture();
 await ask('pause timeframe review');
 const {token}=read(),n=calls.length;
 assert.equal(M.pausedProgress(env,{}),null);
 const text=M.pausedProgress(env,token);
 assert.match(text,/intervals?.*delayed or incomplete/);
 assert.doesNotMatch(text,/xau|gold|101/i);
 assert.equal(read().token,token);
 assert.equal(calls.length,n);
});
