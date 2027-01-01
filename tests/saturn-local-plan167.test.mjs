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
 return {reads:()=>reads,advance:ms=>now+=ms,async say(q,re){
  assert.ok(P.ownsReview(q,env,last),q);
  P.routeReview(q,env,last);
  last=(await P.turn(q,env).run()).text;
  assert.match(last,re,q);
 }};
}
test('alternatives start from a common plan and comparison does not reload candles',async t=>{
 const p=await plan(t),before=p.reads();
 await p.say('what if we doubled both EMAs?',/Calculation option 1/);
 await p.say('what if we halved both EMAs?',/Calculation option 2/);
 await p.say('compare options two and one',/Option 2.*EMA 5.*Option 1.*EMA 40/s);
 await p.say('what changes for calculation two across the options?',/Calculation 2 • EMA 20.*Option 1 • EMA 40.*Option 2 • EMA 10/s);
 assert.equal(p.reads(),before);
 await p.say('use the previous alternative',/Plan ready/);
 await p.say('list calculations',/EMA 20.*EMA 40/s);
});
test('named edits deduplicate and a question does not change the plan',async t=>{
 const p=await plan(t);
 await p.say('what if we changed calculation one to EMA 12',/Calculation option 1/);
 await p.say('change calculation one to EMA 12？',/Already saved as calculation option 1/);
 await p.say('use calculation option one?',/No new data read/);
 await p.say('list calculations',/EMA 10.*EMA 20/s);
});
test('discard by ID without silently renumbering survivors',async t=>{
 const p=await plan(t);
 await p.say('double both EMAs?',/Calculation option 1/);
 await p.say('halve both EMAs?',/Calculation option 2/);
 await p.say('discard option one',/Discarded/);
 await p.say('use option one',/Choose distinct options from 2/);
 await p.say('use option two',/Plan ready/);
 await p.say('list calculations',/EMA 5.*EMA 10/s);
});
test('additional questions do not extend the two-minute reference window',async t=>{
 const p=await plan(t);
 await p.say('double both EMAs?',/Calculation option 1/);
 p.advance(119999);
 await p.say('compare calculation alternatives',/EMA 40/);
 p.advance(1);
 await p.say('use the last option',/expired/);
});
