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

test('one linked edit updates both sides from the original pair and preserves direction and filter',async t=>{
  const p=await plan(t,[ma(10),ma(20),cross,ma(20,'sma')]);
  const before=p.reads();
  await p.say('what if we doubled all the EMAs',/EMA 10 → EMA 20.*EMA 20 → EMA 40.*upward EMA 20\/40 crosses with RSI 14 above 55.*Proposed settings only/s);
  assert.equal(p.reads(),before);
  await p.say('double the EMAs',/Plan ready.*EMA 20\/40.*SMA 20/s);
  await p.say('list calculations',/EMA 20.*EMA 40.*upward EMA 20\/40 crosses with RSI 14 above 55.*SMA 20/s);
  await p.say('undo',/EMA 10.*EMA 20.*EMA 10\/20/s);
});

test('period spacing follows distinct ranked periods without reordering calculations',async t=>{
  const p=await plan(t,[ma(40),ma(10),ma(30),ma(20),cross]);
  await p.say('space EMAs evenly from five to fifty',/EMA 40 → EMA 50.*EMA 10 → EMA 5.*EMA 30 → EMA 35.*EMA 5\/20/s);
  await p.say('convert my EMAs to WMAs',/upward WMA 5\/20 crosses with RSI 14 above 55/);
  await p.say('increase all moving averages by five candles',/WMA 50 → WMA 55.*WMA 10\/25/s);
  await p.say('decrease WMAs by 20 percent',/WMA 55 → WMA 44.*WMA 8\/20/s);
});

test('fractional, duplicate, out-of-range and unavailable replacements keep the current plan',async t=>{
  const p=await plan(t,[ma(9),ma(30),ma(30,'sma')]);
  await p.say('halve the EMAs',/4.5.*whole periods/);
  await p.say('switch EMAs to SMAs',/duplicate/);
  await p.say('multiply EMAs by 100',/2 to 1000/);
  await p.say('scale EMAs by 9',/No replacements made/);
  await p.say('keep current steps',/EMA 9.*EMA 30.*SMA 30/s);
});

test('a preview requested on another panel cannot alter the original',async t=>{
  const p=await plan(t,[ma(10),ma(30)]);
  const proposed=p.turn('double all my EMAs');
  p.state.activeChart=2;
  assert.match((await proposed.run()).text,/preview changed/i);
  p.state.activeChart=1;
  await p.say('list calculations',/EMA 10.*EMA 30/s);
});
