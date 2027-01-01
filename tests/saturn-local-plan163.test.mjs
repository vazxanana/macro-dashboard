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
test('a scoped change keeps the other signal and standalone RSI untouched and is one undo',async t=>{
 const p=await plan(t,[cross,second,{kind:'ind',type:'rsi',n:14}]);
 const count=p.reads();
 await p.say('what if we changed signal calculation one to downward with RSI twenty below forty',/downward EMA 10\/20 crosses with RSI 20 below 40.*Proposed settings only/s);
 assert.equal(p.reads(),count);
 await p.say('set signal calculation one to downward with RSI 20 below 40',/Plan ready/);
 await p.say('list calculations',/downward EMA 10\/20 crosses with RSI 20 below 40.*downward SMA 20\/40 crosses.*RSI 14/s);
 await p.say('undo',/1\. Upward EMA 10\/20 crosses with RSI 14 above 55/);
});
test('multi-signal changes apply atomically and allow targeted filter corrections',async t=>{
 const p=await plan(t,[cross,second]);
 await p.say('set both signals to RSI 10 above 50',/Plan ready/);
 await p.say('set EMA signals to RSI threshold 60',/RSI 10 above 60/);
 await p.say('change SMA crossover to both directions without RSI',/Plan ready/);
 await p.say('list calculations',/EMA 10\/20 crosses with RSI 10 above 60.*SMA 20\/40 crosses/s);
});
test('ambiguous or impossible changes and unavailable RSI history do not replace the preview',async t=>{
 const p=await plan(t,[cross,second]);
 await p.say('set signal to downward',/Which crossover/);
 await p.say('set both signals to RSI threshold 30',/has no RSI filter/);
 await p.say('set all signals to RSI above 100',/No value can be above/);
 await p.say('set EMA signal to RSI period 200',/No replacements made/);
 await p.say('keep current steps',/1\. Upward EMA 10\/20 crosses with RSI 14 above 55/);
});
test('hold duplicate rules, reject a late edit and allow direction reversal by family',async t=>{
 const p=await plan(t,[cross,{...cross,dir:'down'}]);
 await p.say('set both signals to downward',/duplicate/);
 const delayed=p.turn('set both signals to reverse');
 p.state.activeChart=2;
 assert.match((await delayed.run()).text,/preview changed/i);
 p.state.activeChart=1;
 await p.say('set all EMA signals to reverse',/Plan ready/);
});
