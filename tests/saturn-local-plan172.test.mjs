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
 const items=[{kind:'ma',type:'ema',n:10},{kind:'ma',type:'sma',n:20},{kind:'ma',type:'ema',n:30}];
 let last=(await P.propose(env,{items})).text;
 t.after(()=>assert.deepEqual(writes,[]));
 return async(q,re)=>{
  assert.equal(P.ownsReview(q,env,last),true,q);
  P.routeReview(q,env,last);
  last=(await P.turn(q,env).run()).text;
  assert.match(last,re,q);
 };
}
test('a tentative transfer leaves the original lengths available for a later exchange',async t=>{
 const say=await fixture(t);
 await say('Could you copy just the period from step one to step two?',/SMA 20 → SMA 10.*Preview unchanged/);
 await say('swap periods between steps one and two',/SMA 10.*EMA 20|EMA 20.*SMA 10/s);
 await say('preview copy method from step one to step two',/SMA 10 → EMA 10/);
});
test('ordinal correction changes one property and preserves untouched steps',async t=>{
 const say=await fixture(t);
 await say('Actually, give the second step the same method as the first step',/EMA 20.*EMA 30/s);
 await say('copy period from step one to step two',/duplicate/);
 await say('preview swap periods between steps one and two',/EMA 20 → EMA 10.*EMA 10 → EMA 20/s);
});
test('invalid sources and incompatible fields preserve the preview',async t=>{
 const say=await fixture(t);
 await say('copy timeframe from step 1 to step 2?',/independent drawing intervals/);
 await say('swap methods between steps 2 and 2?',/different displayed/);
 await say('copy length from step 4 to step 1?',/different displayed/);
 await say('swap methods between steps 1 and 2?',/SMA 20 → EMA 20.*EMA 10 → SMA 10/);
});
