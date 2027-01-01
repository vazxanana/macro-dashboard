import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

const check='does this plan match my goals?';
const row=(frame,state,urgent=false,stepDue=false)=>({market:'xau',frame,readiness:{state,urgent,stepDue}});
async function session(){
 let now=400*3600e3,enabled=true,allowed=true,read,requests=0;
 const links=[row('1h','blocked'),row('1h','ready'),row('4h','ready',true,true),row('15m','ready'),
   {...row('1h','ready',true),market:'xag',text:'secret note'}];
 const st={market:'xau',frame:'1h',activeChart:1,layout:2,ready:true};
 const bars=sec=>Array.from({length:100},(_,i)=>({time:i*sec,open:100,high:110,low:90,close:100}));
 const env={now:()=>now,chartState:()=>({...st}),deskCan:()=>false,
   drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,bars:()=>bars(3600)}),
   load:()=>({}),save:()=>assert.fail('unexpected write'),desk:()=>assert.fail('unexpected execution'),
   chartGoals:()=>{requests++;return links;},plannerLearningAllowed:()=>enabled,goalAccess:()=>allowed,
   candles:async()=>read?read():bars(14400)};
 const queue=q=>P.turn(q,env),ask=q=>queue(q).run();
 await P.propose(env,{items:[20,50].map(n=>({kind:'ma',type:'ema',n}))});
 return {ask,queue,env,st,links,bars,tick:ms=>now+=ms,disable:()=>enabled=false,hide:()=>allowed=false,
   requests:()=>requests,feed:f=>read=f};
}
test('match only the planned market and keep different timeframes separate',async()=>{
 const {ask,env}=await session();
 const a=await ask(check);
 assert.match(a.text,/Exact chart match.*1h.*1 ready, 0 due or overdue, 1 blocked/);
 assert.doesNotMatch(a.text,/xag|secret note/i);
 assert.equal(P.ownsReview('which ones are due?',env,a.text),true);
 const due=await ask('which ones are due?');
 assert.match(due.text,/4h.*milestone is due/);
 assert.doesNotMatch(due.text,/15m/);
 assert.match((await ask('which goals are blocked?')).text,/1h.*1 blocked/);
});
test('goal preview is explicit and keeps the original for undo',async()=>{
 const {ask}=await session();
 await ask(check);
 assert.match((await ask('yes')).text,/cannot complete/);
 await ask('show other timeframes');
 const a=await ask('preview it on that timeframe');
 assert.match(a.text,/XAU 4h.*Nothing is drawn yet/);
 assert.match((await ask('undo')).text,/XAU 1h/);
});
test('do not read goal records when learning or market access is off',async()=>{
 for(const block of ['disable','hide']){
  const s=await session();s[block]();
  assert.equal((await s.ask(check)).ok,false);
  assert.equal(s.requests(),0);
 }
});
test('a changed goal list cancels a queued followup',async()=>{
 const {ask,queue,links}=await session();
 await ask(check);
 const queued=queue('which ones are due?');
 links.pop();links.pop();
 assert.equal((await queued.run()).ok,false);
});
test('changing goal links during a candle request preserves the original plan',async()=>{
 const {ask,links,bars,feed}=await session();
 await ask(check);
 feed(()=>{links.splice(2,1);return bars(14400);});
 assert.equal((await ask('preview it on that timeframe')).ok,false);
 assert.match((await ask('show the plan')).text,/XAU 1h/);
});
test('a mismatched answer releases the goal followup and a reminder cannot extend it',async()=>{
 const a=await session();
 await a.ask(check);
 assert.equal(P.routeReview('which ones are due?',a.env,'new topic'),false);
 const b=await session();
 await b.ask(check);
 b.tick(119000);
 await b.ask('why that timeframe?');
 b.tick(1000);
 assert.equal((await b.ask('which ones are due?')).ok,false);
});
test('review advice references real repeated edits only',async()=>{
 const {ask}=await session();
 await ask('change step one to EMA 25');
 await ask('change step one to EMA 30');
 await ask(check);
 assert.match((await ask('what should i check first?')).text,/Moving averages changed 2 times/);
});
