import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function fixture({fail=false,range=false,switchFrame=false}={}){
 let now=1800000000000;
 const state={activeChart:1,layout:2,ready:true,market:'xau',frame:'1h'};
 const bars=Array.from({length:110},(_,i)=>({time:now/1000-(120-i)*14400,open:100,high:102,low:99,close:101}));
 const missing=new Set(['rows']),writes=[];
 const env={now:()=>now,chartState:()=>state,candles:async()=>bars,
  drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,bars:()=>bars,replay:()=>!!state.replay}),
  deskCan:key=>!missing.has(key),desk:async action=>{
   writes.push(action.do);
   if(fail&&writes.length===1)throw Object.assign(Error('page busy'),{plain:true});
   if(action.do==='charts')state.frame=action.list[0].tf;
   if(action.do==='shapes')return {added:action.add.map(JSON.stringify),kept:0};
   return 'added';
  }};
 const ask=q=>P.turn(q,env).run();
 const items=[10,20,30].map(n=>({kind:'ma',type:'ema',n}));
 if(range)items.push({kind:'range',n:20});
 const preview=await P.propose(env,{items,...switchFrame&&{frame:'4h'}});
 assert.equal(preview.ok,true);
 const result=await ask('approve step by step');
 assert.equal(result.ok,!fail);
 assert.equal(writes.length,1);
 return {ask,writes,missing,state,bars,env,tick:minutes=>now+=minutes*60000};
}
test('questions about resuming cannot execute or extend the approval window',async()=>{
 const f=await fixture();
 f.tick(80);
 assert.match((await f.ask('Can you safely continue?')).text,/Panel 1.*next action 2 of 3[\s\S]*10 min remaining[\s\S]*next action is ready/);
 f.tick(10);
 assert.match((await f.ask('how long until this plan expires?')).text,/expired/);
 assert.equal((await f.ask('continue')).ok,false);
 assert.deepEqual(f.writes,['ind']);
});
test('distinguish missing panels, changed selection, unreadable data, replay and changed closes',async()=>{
 const f=await fixture();
 for(const [value,reason] of [
  [{ready:false},/loading/],[{ready:true,activeChart:2},/Panel 2/],
  [{activeChart:1,frame:'4h'},/original chart/],[{frame:'1h',replay:true},/Replay mode changed/]
 ]){
  Object.assign(f.state,value);
  assert.match((await f.ask('what is blocking the next step?')).text,reason);
  assert.equal((await f.ask('next step')).ok,false);
 }
 f.state.replay=false;
 f.bars[0].close=NaN;
 assert.match((await f.ask('check resume readiness')).text,/verify the closed candles/);
 f.bars[0].close=100;
 assert.match((await f.ask('resume')).text,/candles changed/);
 assert.deepEqual(f.writes,['ind']);
});
test('an unavailable later action blocks a range before any write but not an independent step',async()=>{
 const f=await fixture({range:true});
 f.missing.add('shapes');
 assert.match((await f.ask('are we ready to resume?')).text,/next action is ready[\s\S]*Action 4 needs drawing tools/);
 assert.equal((await f.ask('continue all')).ok,false);
 assert.equal((await f.ask('run next three steps')).ok,false);
 assert.deepEqual(f.writes,['ind']);
 assert.equal((await f.ask('next step')).ok,true);
 f.missing.delete('shapes');
 assert.equal((await f.ask('continue all')).ok,true);
 assert.deepEqual(f.writes,['ind','ind','ind','shapes']);
});
test('a previous failure and disconnected indicator control are independently explained',async()=>{
 const f=await fixture({fail:true});
 assert.match((await f.ask('can we retry now?')).text,/page busy[\s\S]*partial change/);
 f.missing.add('ind');
 assert.match((await f.ask('retry')).text,/needs indicators/);
 assert.deepEqual(f.writes,['ind']);
});
test('retrying an unsuccessful switch must not overwrite a different selected timeframe',async()=>{
 const f=await fixture({fail:true,switchFrame:true});
 f.state.frame='15m';
 assert.match((await f.ask('retry')).text,/switch already happened/);
 assert.deepEqual(f.writes,['charts']);
 f.state.frame='1h';
 assert.equal((await f.ask('retry')).ok,true);
 assert.deepEqual(f.writes,['charts','charts']);
});
