import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

const ma=(n,type='ema')=>({kind:'ma',type,n});
const cross={kind:'signal',type:'ema',a:10,b:20,dir:'up',rsi:{n:14,op:'above',v:55}};
async function plan(t,items){
  const now=1800000000000,writes=[];
  const bars=Array.from({length:180},(_,i)=>({time:now/1000-(180-i)*3600,open:99,high:101,low:98,close:100}));
  const state={activeChart:1,market:'xau',frame:'1h',layout:2,ready:true};
  let reads=0;
  const env={now:()=>now,chartState:()=>state,
    drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,bars:()=>{reads++;return bars;}}),
    deskCan:()=>false,desk:async a=>writes.push(a),candles:async()=>{reads++;return bars;}};
  let last=(await P.propose(env,{items})).text;
  t.after(()=>assert.deepEqual(writes,[]));
  return {reads:()=>reads,state,turn:q=>P.turn(q,env),async say(q,re){
    if(q!=='undo')assert.ok(P.ownsReview(q,env,last),q);
    P.routeReview(q,env,last);
    last=(await P.turn(q,env).run()).text;
    assert.match(last,re,q);
  }};
}
const second={kind:'signal',type:'sma',a:20,b:40,dir:'down'};
test('correct the second signal by voice without counting ordinary averages as signals',async t=>{
  const p=await plan(t,[ma(10),cross,second]);
  await p.say('actually, change the second signal to WMA nine and twenty one downward with RSI fourteen below forty',/Plan ready/);
  await p.say('list calculations',/EMA 10 .*upward EMA 10\/20 crosses with RSI 14 above 55.*downward WMA 9\/21 crosses with RSI 14 below 40/s);
  await p.say('undo',/3\. Downward SMA 20\/40/);
});
test('fix only the named crossover and preserve independent periods and filters',async t=>{
  const p=await plan(t,[ma(10),ma(20),cross,second]);
  await p.say('sorry, I meant 8/21 for the EMA signal',/Plan ready/);
  await p.say('switch the first signal to HMA keeping the same periods',/Plan ready/);
  await p.say('list calculations',/EMA 10 .*EMA 20 .*upward HMA 8\/21 crosses with RSI 14 above 55.*SMA 20\/40/s);
});
test('relative preview edits use each original period and abort the entire change on a collision',async t=>{
  const p=await plan(t,[cross,second]),n=p.reads();
  await p.say('what if we changed both signals slow up by five',/EMA 10\/25.*SMA 20\/45.*Proposed settings/s);
  assert.equal(p.reads(),n);
  await p.say('set both signals to fast up by ten',/fast below slow/);
  await p.say('keep current steps',/EMA 10\/20.*SMA 20\/40/s);
  await p.say('set the last crossover slow down by five',/Plan ready/);
  await p.say('list calculations',/EMA 10\/20.*SMA 20\/35/s);
});
test('avoid changing the wrong signal when a request is incomplete or misheard',async t=>{
  const p=await plan(t,[cross,second]);
  await p.say('set third signal fast to 4',/I found 2/);
  await p.say('set EMA signal slow by 5',/up or down/);
  await p.say('change first crossover to fast 12 and slow 12',/fast below slow/);
  await p.say('change first signal to 9/21 and delete my plan',/Try/);
  await p.say('keep current steps',/EMA 10\/20.*SMA 20\/40/s);
});
