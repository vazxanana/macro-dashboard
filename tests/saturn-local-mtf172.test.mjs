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
test('explain chart drift without exposing the original reading and return before the original deadline',async()=>{
 const {ask,st,read,tick,calls,queue}=await fixture();
 await ask('pause timeframe review');
 const original=read();
 st.activeChart=2;st.market='xag';st.frame='4h';
 assert.equal(read(),null);
 assert.equal(queue('hello there'),null);
 const blocked=await ask('resume timeframe review');
 assert.equal(blocked.ok,false);
 assert.match(blocked.text,/panel 1.*original market.*original chart interval/);
 assert.doesNotMatch(blocked.text,/XAU|gold|101/i);
 tick(60000);Object.assign(st,{activeChart:1,market:'xau',frame:'1h'});
 assert.equal(read().token,original.token);
 assert.equal(read().remainingMs,original.remainingMs-60000);
 assert.match((await ask('can i resume my timeframe review?')).text,/Still paused/);
 assert.match((await ask('resume timeframe review')).text,/Recorded XAU/);
 assert.deepEqual(calls,[]);
});
test('review a single recorded interval without losing the pause or the other intervals',async()=>{
 const {ask,read,calls}=await fixture();
 await ask('pause timeframe review');
 const token=read().token;
 assert.match((await ask('which intervals did I pause?')).text,/Daily.*H4.*M15/s);
 assert.match((await ask('preview timeframe review for H4')).text,/Still paused/);
 assert.match((await ask('resume timeframe review on H1?')).text,/Still paused/);
 assert.match((await ask('preview timeframe review for weekly')).text,/Choose a recorded interval/);
 assert.equal(read().token,token);
 assert.match((await ask('resume timeframe review for 15 minutes')).text,/Showing M15 only/);
 assert.equal(read(),null);
 await ask('pause timeframe review');
 assert.match((await ask('which intervals did i pause')).text,/Daily.*H4.*M15/s);
 assert.deepEqual(calls,[]);
});
test('loading, replay and expiry are separate blockers',async()=>{
 const {ask,read,st,tick}=await fixture();
 await ask('pause timeframe review');
 st.ready=false;
 assert.match((await ask("why can't i resume timeframe review?")).text,/finish loading/);
 st.ready=true;st.replay=true;
 assert.match((await ask('can i resume timeframe review')).text,/leave replay/);
 tick(1800000);
 assert.match((await ask('resume timeframe review')).text,/expired/);
 st.replay=false;assert.equal(read(),null);
});
test('discard after switching panel invalidates queued focused requests',async()=>{
 const {ask,queue,st,read}=await fixture();
 await ask('pause timeframe review');
 const queued=queue('resume timeframe review on H4');
 st.activeChart=2;
 assert.match((await ask('discard timeframe review')).text,/Discarded/);
 st.activeChart=1;assert.equal(read(),null);
 assert.equal((await queued.run()).ok,false);
});
