import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function plan(t){
 let now=1800000000000,reads=0;
 const writes=[],state={activeChart:1,market:'xau',frame:'1h',layout:1,ready:true};
 const bars=Array.from({length:180},(_,i)=>({time:now/1000-(180-i)*3600,open:100,high:101,low:99,close:100}));
 const env={now:()=>now,chartState:()=>state,deskCan:()=>false,desk:async a=>writes.push(a),
  drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,bars:()=>{reads++;return bars;}}),
  candles:async()=>{reads++;return bars;}};
 let last=(await P.propose(env,{items:[10,20].map(n=>({kind:'ma',type:'ema',n}))})).text;
 t.after(()=>assert.deepEqual(writes,[]));
 return {reads:()=>reads,advance:ms=>now+=ms,queue:q=>P.turn(q,env),async say(q,re){
  assert.ok(P.ownsReview(q,env,last),q);
  P.routeReview(q,env,last);
  last=(await P.turn(q,env).run()).text;
  assert.match(last,re,q);
 }};
}
test('compose edits against the chosen option and apply the revised settings only through preview',async t=>{
 const p=await plan(t),before=p.reads();
 await p.say('what if we doubled both EMAs?',/Calculation option 1/);
 await p.say('in option one change calculation two to EMA 55',/EMA 40 → EMA 55.*Revised option 1/s);
 await p.say('in that option change calculation one to EMA 11?',/Hypothetical only/);
 await p.say('show option one',/EMA 10 → EMA 20.*EMA 20 → EMA 55/s);
 assert.equal(p.reads(),before);
 await p.say('use that option',/Plan ready/);
 await p.say('list calculations',/EMA 20.*EMA 55/s);
});
test('fork an alternative and resolve that or other only from unambiguous focus',async t=>{
 const p=await plan(t);
 await p.say('change calculation two to EMA 42?',/Calculation option 1/);
 await p.say('copy option one and change calculation one to EMA 8',/Saved separately as option 2/);
 await p.say('compare options one and two',/Option 1.*EMA 42.*Option 2.*EMA 8/s);
 await p.say('use that option',/Which option/);
 await p.say('review option one',/EMA 42/);
 await p.say('show the other option',/Option 2.*EMA 8/s);
 await p.say('use the other option',/Plan ready/);
 await p.say('list calculations',/EMA 10.*EMA 42/s);
});
test('undo redo and reset change only the saved branch and retain its original timeout',async t=>{
 const p=await plan(t);
 await p.say('change calculation one to EMA 12?',/Calculation option 1/);
 await p.say('in option one change calculation two to EMA 44',/Revised option 1/);
 await p.say('undo edit to option one',/EMA 44 → EMA 20/);
 await p.say('redo edit to option one',/EMA 20 → EMA 44/);
 p.advance(119999);
 await p.say('reset option one',/EMA 44 → EMA 20/);
 p.advance(1);
 await p.say('use option one',/expired/);
});
test('late selections cannot substitute a revised option and duplicate edits leave it intact',async t=>{
 const p=await plan(t);
 await p.say('change calculation one to EMA 12?',/Calculation option 1/);
 const old=p.queue('use option one');
 await p.say('in option one change calculation two to EMA 25',/Revised option 1/);
 assert.match((await old.run()).text,/preview changed/i);
 await p.say('in option one change calculation two to EMA 12',/repeats another calculation/);
 await p.say('show option one',/EMA 25/);
});
