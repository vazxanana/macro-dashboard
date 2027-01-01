import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function plan(t,items=[{kind:'zone',side:'both'},{kind:'ma',type:'ema',n:12}]){
 const now=1800000000000,writes=[],state={activeChart:1,market:'xau',frame:'1h',layout:1,ready:true};
 const bars=Array.from({length:180},(_,i)=>({time:now/1000-(180-i)*3600,open:100,high:101,low:99,close:100}));
 Object.assign(bars[150],{low:90,close:99});
 Object.assign(bars[151],{high:108,close:107});
 Object.assign(bars[165],{high:110,close:101});
 Object.assign(bars[166],{low:93,close:94});
 let reads=0;
 const env={now:()=>now,chartState:()=>state,deskCan:()=>false,desk:async a=>writes.push(a),
  drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,bars:()=>{reads++;return bars;}}),
  candles:async()=>{reads++;return bars;}};
 let last=(await P.propose(env,{items})).text;
 t.after(()=>assert.deepEqual(writes,[]));
 return {reads:()=>reads,async say(q,re){
  if(q!=='undo')assert.ok(P.ownsReview(q,env,last),q);
  P.routeReview(q,env,last);
  last=(await P.turn(q,env).run()).text;
  assert.match(last,re,q);
 }};
}
test('split a combined zone calculation and undo the two choices together',async t=>{
 const p=await plan(t);
 await p.say('set supply to nearest and demand to strongest',/Plan ready/);
 await p.say('list calculations',/strongest demand zone.*nearest supply zone.*EMA 12/s);
 await p.say('undo',/1\. Demand 90\.00 to 100\.00.*Supply 100\.00 to 110\.00/);
});
test('a scoped proposal preserves the original preview and reuses its data',async t=>{
 const p=await plan(t),reads=p.reads();
 await p.say('what if we changed demand to two nearest zones over the last eighty bars?',/2 nearest demand zones.*80 candle lookback.*Proposed settings/s);
 assert.equal(p.reads(),reads);
 await p.say('list calculations',/supply and demand zones/);
 await p.say('use the strongest supply',/Plan ready/);
 await p.say('list calculations',/demand zone.*strongest supply zone.*EMA 12/s);
});
test('reject a group if the chart has too few matching zones',async t=>{
 const p=await plan(t);
 await p.say('set supply to six strongest zones and demand to nearest',/No replacements made/);
 await p.say('keep current steps',/1\. Demand 90\.00 to 100\.00.*Supply 100\.00 to 110\.00/);
 await p.say('set demand to nearest and supply to seven fresh zones',/one to six/);
});
test('target one of several same-side calculations by its original number',async t=>{
 const p=await plan(t,[{kind:'zone',side:'demand'},{kind:'zone',side:'demand',pick:'nearest'}]);
 await p.say('set demand to strongest?',/Which demand/);
 await p.say('set demand in calculation two to strongest',/Plan ready/);
 await p.say('list calculations',/1 • demand zone.*2 • strongest demand zone/s);
});
