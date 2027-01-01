import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';
const ma=n=>({kind:'ma',type:'ema',n});
async function fixture(items=[ma(20),ma(50)]){
 let now=100*3600e3,reads=0;
 const writes=[];
 const state={market:'xau',frame:'1h',activeChart:1,layout:2,ready:true};
 const bar=i=>({time:i*3600,open:100,high:110,low:90,close:100});
 const bars=Array.from({length:100},(_,i)=>bar(i));
 const env={now:()=>now,chartState:()=>({...state}),deskCan:()=>false,
  drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,bars:()=>{reads++;return bars;}}),
  desk:async action=>{writes.push(action);return [];},candles:async()=>[]};
 await P.propose(env,{items});
 const ask=q=>P.turn(q,env).run();
 const inspect=async q=>{
  const n=reads,reply=await ask(q);
  assert.equal(reads,n);assert.deepEqual(writes,[]);return reply;
 };
 return {env,ask,inspect,bars,state,advance:()=>{bars.push({...bar(bars.length),high:132,close:121});now+=3600e3;}};
}
test('a refreshed reading explains the changed close and EMA without creating a version',async()=>{
 const f=await fixture();
 f.advance();
 await f.ask('show the preview');
 const result=await f.inspect('what changed since last time?');
 assert.match(result.text,/Last completed candle.*UTC[\s\S]*Last close — 100 → 121[\s\S]*EMA 20 — 100 → 102/);
 assert.doesNotMatch((await f.inspect('show plan history')).text,/2 \(current\)/);
 await f.ask('show the preview');
 assert.match((await f.inspect('what changed since the last refresh?')).text,/No recorded evidence changed/);
});
test('compare one old drawing against the same drawing after a reorder',async()=>{
 const f=await fixture([{kind:'range',n:10},ma(20)]);
 f.advance();
 await f.ask('swap step 1 with step 2');
 const out=await f.inspect('compare step one between versions one and two');
 assert.match(out.text,/box high 110 → 132/);
 assert.doesNotMatch(out.text,/EMA/);
 assert.match((await f.inspect('compare versions two and one')).text,/box high 132 → 110/);
 assert.equal((await f.inspect('compare step 3 between versions 1 and 2')).ok,false);
});
test('a replacement never inherits its predecessor’s measurement',async()=>{
 const f=await fixture();
 await f.ask('replace step 2 with EMA 34');
 assert.match((await f.inspect('compare step 2 between versions 1 and 2')).text,/EMA 50 is absent/);
 assert.match((await f.inspect('what changed?')).text,/EMA 50 → EMA 34/);
});
test('a blocked reading can become ready without losing its earlier reason',async()=>{
 const f=await fixture([ma(20),ma(101)]);
 f.advance();
 await f.ask('retry blocked steps');
 assert.match((await f.inspect('what changed since last time?')).text,/EMA 101 needs 101 closed candles.*→ ready/);
});
test('do not compare prices on different panels or after a stale request',async()=>{
 const f=await fixture();
 f.state.activeChart=2;f.advance();
 await f.ask('show the preview');
 const out=await f.inspect('what changed since the last preview?');
 assert.match(out.text,/kept the price readings separate/);
 assert.doesNotMatch(out.text,/100 → 121/);
 const pending=P.turn('what changed since the last preview?',f.env);
 await f.ask('replace step 2 with EMA 34');
 assert.equal((await pending.run()).ok,false);
});
