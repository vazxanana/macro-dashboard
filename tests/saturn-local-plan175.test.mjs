import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function fixture(t){
 const now=1800000000000;
 const bars=Array.from({length:150},(_,i)=>({time:now/1000-(150-i)*3600,open:99,high:101,low:98,close:100}));
 const writes=[];
 const env={now:()=>now,chartState:()=>({activeChart:1,market:'xau',frame:'1h',layout:2,ready:true}),
   drawingChart:()=>({market:()=>'xau',interval:()=>'1h',bars:()=>bars}),
   deskCan:()=>false,desk:async a=>writes.push(a),candles:async()=>bars};
 const items=[{kind:'ma',type:'ema',n:10},{kind:'range',n:20},{kind:'range',n:30}];
 let last=(await P.propose(env,{items})).text;
 t.after(()=>assert.deepEqual(writes,[]));
 return async(q,re)=>{
  assert.equal(P.ownsReview(q,env,last),true,q);
  P.routeReview(q,env,last);
  last=(await P.turn(q,env).run()).text;
  assert.match(last,re,q);
 };
}
test('shift a range while preserving width, then resize and restore the latest endpoint',async t=>{
 const say=await fixture(t);
 await say('shift the box in step two back by five candles',/20 candles ending 5 closed bars back/);
 await say('resize the box in the second step to 15 candles',/15 candles ending 5 closed bars back/);
 await say('reset box step 2 to the latest closed bar',/box around the last 15 candles/);
});
test('adjust each edge independently, preserving an unrelated drawing',async t=>{
 const say=await fixture(t);
 await say('trim the right edge of the box in step 2 by three bars',/17 candles ending 3 closed bars back/);
 await say('extend the left edge of box step 2 by five candles',/22 candles ending 3 closed bars back/);
 await say('move the newer edge of box step 2 two bars later',/24 candles ending 1 closed bar back/);
 await say('preview trim box step 3 by five bars',/last 30 candles.*last 25 candles.*Preview unchanged/);
});
test('reject off-chart endpoints, collapsed ranges and duplicates in previews',async t=>{
 const say=await fixture(t);
 await say('extend the right edge of box step two by one candle?',/last closed candle/);
 await say('trim box step 2 by 19 bars?',/at least two/);
 await say('resize box step 2 to 30 candles?',/duplicate/);
 await say('move box step 2 200 bars earlier?',/needs 220/);
 await say('trim box step one by 5 bars?',/displayed candle box/);
 await say('what if we shift box step 2 three bars back',/last 20 candles.*ending 3 closed bars back.*Preview unchanged/);
});
