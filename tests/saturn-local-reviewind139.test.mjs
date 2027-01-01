import test from 'node:test';
import assert from 'node:assert/strict';
import I from '../assets/saturn-indicators.js';

const pause='pause the indicator comparison',resume='resume the indicator comparison';
async function fixture(){
 let now=5000;
 const chart={market:'NAS100',frame:'1h',activeChart:1};
 const env={now:()=>now,chartState:()=>({...chart}),deskCan:()=>true,desk:()=>assert.fail('unexpected desk operation')};
 const queue=q=>I.turn(q,env),ask=q=>queue(q).run(),read=()=>I.pausedReview(env);
 await ask('make an indicator of EMA 20 and SMA 50');
 await ask('make plot 1 34');
 await ask('make plot 1 20');
 await ask('show me');
 return {env,ask,queue,read,chart,tick:ms=>now+=ms};
}

test('only an explicit pause exposes a token, with no preview or chart data',async()=>{
 const {ask,queue,read,tick,env}=await fixture();
 assert.equal(I.pausedReview({}),null);
 assert.equal(read(),null);
 await ask(pause+'?');
 assert.equal(read(),null);
 await ask(pause);
 const first=read();
 assert.deepEqual(Object.keys(first).sort(),['remainingMs','token']);
 assert.equal(first.remainingMs,120000);
 assert.equal(Object.isFrozen(first.token),true);
 assert.deepEqual(Reflect.ownKeys(first.token),[]);
 assert.equal(I.pausedReview({...env}),null);
 tick(17000);
 assert.equal(queue('what time is it'),null);
 await ask(pause);
 assert.equal(read().token,first.token);
 assert.equal(read().remainingMs,103000);
 assert.equal((await ask(resume)).ok,true);
 assert.equal(read(),null);
 await ask(pause);
 assert.notEqual(read().token,first.token);
 assert.equal(read().remainingMs,103000);
});

test('checking a manual pair neither changes its order nor supersedes its queued resume',async()=>{
 const {ask,queue,read}=await fixture();
 await ask('compare versions 3 and 1');
 assert.equal(read(),null);
 await ask(pause);
 const before=read(),pending=queue(resume);
 assert.equal(read().token,before.token);
 assert.match((await pending.run()).text,/Version 3 .*Version 1/s);
 assert.equal(read(),null);
});

test('a recently compared pair expires with its older draft',async()=>{
 const {ask,tick,read}=await fixture();
 tick(15*60000-2000);
 await ask('compare versions 1 and 2');
 await ask(pause);
 assert.equal(read().remainingMs,2000);
 tick(2000);
 assert.equal(read(),null);
 assert.equal((await ask(resume)).ok,false);
});

test('a superseded pause never creates an entry',async()=>{
 const {ask,queue,read}=await fixture();
 const stale=queue(pause);
 await ask('compare versions 2 and 3');
 assert.equal((await stale.run()).ok,false);
 assert.equal(read(),null);
});

for(const cause of ['market','frame','panel','replay','expired','clock','discard','release','drop','replacement','unavailable']){
 test('hide the paused indicator comparison after '+cause,async()=>{
  const {env,ask,chart,tick,read}=await fixture();
  await ask(pause);
  assert.ok(read());
  if(cause==='market')chart.market='xau';
  if(cause==='frame')chart.frame='4h';
  if(cause==='panel')chart.activeChart=2;
  if(cause==='replay')env.drawingChart=()=>({replay:()=>true,bars:()=>[{time:500}]});
  if(cause==='expired')tick(120000);
  if(cause==='clock')tick(-1);
  if(cause==='discard')await ask('discard the indicator comparison');
  if(cause==='release')I.release(env);
  if(cause==='drop')I.drop(env);
  if(cause==='replacement')await ask('make an indicator of EMA 21 and SMA 55');
  if(cause==='unavailable')env.chartState=()=>{throw Error('page changing');};
  assert.equal(read(),null);
 });
}

test('paused indicator progress shares only comparison positions',async()=>{
 const {ask,read,env,chart}=await fixture();
 await ask(pause);
 const {token}=read();
 assert.equal(I.pausedProgress(env,{}),null);
 const progress=I.pausedProgress(env,token);
 assert.match(progress,/Versions \d+ and \d+/);
 assert.doesNotMatch(progress,/NAS100|EMA|SMA/);
 assert.equal(read().token,token);
 chart.activeChart=2;
 assert.equal(I.pausedProgress(env,token),null);
});
