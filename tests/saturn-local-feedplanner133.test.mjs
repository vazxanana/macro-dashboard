import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';
const now=1800000000;
const row=i=>({time:now-(100-i)*86400,open:99,high:101,low:98,close:100});
const bars=Array.from({length:90},(_,i)=>row(i));
const ma=(frame,n)=>({kind:'ma',type:'ema',frame,n});
function fixture(){
 const state={activeChart:1,market:'xau',frame:'1h',layout:2,ready:true};
 const waiting=[],writes=[];
 const env={now:()=>now*1000,chartState:()=>state,drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,bars:()=>bars}),
   deskCan:()=>false,desk:async a=>writes.push(a),
   candles:(market,frame,n)=>new Promise((resolve,reject)=>waiting.push({frame,n,resolve,reject}))};
 return {env,state,waiting,writes,plan:items=>P.propose(env,{items})};
}
const ask=(f,q)=>P.turn(q,f.env).run();
async function partial(){
 const f=fixture(),pending=f.plan([ma('4h',50),ma('1h',20)]);
 f.waiting[0].reject(Error('offline'));
 await pending;
 return f;
}
test('readiness uses preview numbering and does not repeat failed reads',async()=>{
 const f=await partial();
 assert.match((await ask(f,'which steps can you do?')).text,/1 ready, 1 blocked[\s\S]*1\. EMA 20[\s\S]*EMA 50/);
 assert.equal(f.waiting.length,1);
 f.state.activeChart=2;
 assert.match((await ask(f,'what is blocked')).text,/chart changed/i);
 assert.deepEqual(f.writes,[]);
});
test('retry shows recovered steps and waits for approval',async()=>{
 const f=await partial();
 f.env.candles=async()=>bars;
 assert.match((await ask(f,'retry the blocked steps')).text,/now ready.*EMA 50/);
 assert.deepEqual(f.writes,[]);
});
test('a ready-only preview can be undone',async()=>{
 const f=await partial();
 f.env.candles=async()=>bars;
 assert.match((await ask(f,'preview only the ready steps')).text,/left out.*EMA 50/);
 assert.match((await ask(f,'undo')).text,/EMA 50/);
 assert.deepEqual(f.writes,[]);
});
test('a stalled feed cannot hold ready work hostage or start queued reads after expiry',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const f=fixture();
 const pending=f.plan(['1h','4h','1d','15m','5m','1m'].map(frame=>ma(frame,20)));
 t.mock.timers.tick(8000);
 assert.match((await pending).text,/EMA 20[\s\S]*timed out/);
 assert.equal(f.waiting.length,4);
 assert.deepEqual(f.writes,[]);
});
for(const action of ['drop','release'])test(action+' ends a hanging read without waiting for its feed',async()=>{
 const f=fixture();
 const pending=f.plan([ma('4h',20)]);
 P[action](f.env);
 assert.equal((await pending).ok,false);
 f.waiting[0].resolve(bars);
 assert.deepEqual(f.writes,[]);
});
test('late empty desk results do not launch a fallback after timeout',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const f=fixture();
 let finish;
 f.env.deskCan=()=>true;
 f.env.desk=()=>new Promise(resolve=>{finish=resolve;});
 const pending=f.plan([ma('4h',20)]);
 t.mock.timers.tick(8000);
 assert.match((await pending).text,/timed out/);
 finish([]);
 await Promise.resolve();
 assert.equal(f.waiting.length,0);
 assert.match((await ask(f,'skip blocked steps')).text,/no steps are ready/i);
});
