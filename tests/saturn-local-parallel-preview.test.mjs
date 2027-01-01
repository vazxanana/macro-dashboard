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
test('overlap distinct reads, coalesce identical requests and preserve preview order',async()=>{
 const f=fixture();
 const result=f.plan([ma('4h',20),ma('1d',30),ma('4h',50)]);
 assert.deepEqual(f.waiting.map(x=>x.frame),['4h','1d']);
 f.waiting[1].resolve(bars);
 f.waiting[0].resolve(bars);
 assert.match((await result).text,/EMA 20[\s\S]*EMA 30[\s\S]*EMA 50/);
 assert.deepEqual(f.writes,[]);
});
test('a failing secondary feed leaves independent steps available for review',async()=>{
 const f=fixture();
 const pending=f.plan([ma('1h',20),ma('4h',50)]);
 f.waiting[0].reject(new Error('unavailable'));
 const result=await pending;
 assert.match(result.text,/EMA 20/);
 assert.match(result.text,/feed did not respond/);
 assert.deepEqual(f.writes,[]);
});
test('identical timestamps do not inflate history and share one longer read',async()=>{
 const f=fixture();
 const pending=f.plan([ma('4h',20),ma('4h',50)]);
 f.waiting[0].resolve(Array(90).fill(row(1)));
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(f.waiting.map(x=>x.n),[1200,3000]);
 f.waiting[1].resolve(bars);
 assert.equal((await pending).ok,true);
});
test('conflicting candles block the affected study',async()=>{
 const f=fixture(),pending=f.plan([ma('4h',20)]);
 f.waiting[0].resolve([...bars,{...row(2),close:99}]);
 assert.match((await pending).text,/conflicting candles/);
 assert.deepEqual(f.writes,[]);
});
for(const mode of ['switch','reset','replay'])test('late data cannot restore a preview after '+mode,async()=>{
 const f=fixture();
 let cut=90;
 if(mode==='replay')f.env.drawingChart=()=>({market:()=> 'xau',interval:()=> '1h',replay:()=>true,bars:()=>bars.slice(0,cut)});
 const pending=f.plan([ma('4h',20)]);
 if(mode==='switch')f.state.activeChart=2;
 if(mode==='reset')P.drop(f.env);
 if(mode==='replay')cut--;
 f.waiting[0].resolve(bars);
 assert.equal((await pending).ok,false);
 assert.deepEqual(f.writes,[]);
});
test('only four concurrent history requests start and cancellation suppresses the queue',async()=>{
 const f=fixture();
 const pending=f.plan(['1d','4h','15m','30m','5m','1w'].map(t=>ma(t,20)));
 assert.equal(f.waiting.length,4);
 P.drop(f.env);
 for(const job of f.waiting)job.resolve(bars);
 assert.equal((await pending).ok,false);
 assert.equal(f.waiting.length,4);
});
