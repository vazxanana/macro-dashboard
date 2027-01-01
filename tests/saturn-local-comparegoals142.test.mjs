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
test('contrast preserves spoken order for selection even when priority differs',async()=>{
 const {ask,env,bars,feed}=await session();
 feed(()=>bars(900));
 await ask(check);
 const ranked=await ask('why 15m instead of 4h?');
 assert.match(ranked.text,/1\. 15m.*2\. 4h.*4h ranks first.*due/s);
 assert.equal(P.ownsReview('preview the first one',env,ranked.text),true);
 assert.match((await ask('preview the first one')).text,/XAU 15m.*Nothing is drawn yet/s);
});
test('ties explain ordering without implying that one has more due work',async()=>{
 const {ask,links}=await session();
 links[2]=row('4h','ready');
 await ask(check);
 assert.match((await ask('compare the first two')).text,/longer interval.*break a tie/);
 assert.match((await ask('preview it on that timeframe')).text,/XAU 4h/);
});
test('the due filter changes the available option numbers',async()=>{
 const {ask}=await session();
 await ask(check);
 await ask('which ones are due?');
 assert.equal((await ask('preview the second one')).ok,false);
 assert.match((await ask('show the first one')).text,/4h.*ready/);
});
test('an alternative calculation cannot alter the original plan and repeats without refetch',async()=>{
 const {ask,feed,bars}=await session();
 let reads=0;
 feed(()=>{reads++;return bars(900).slice(-30);});
 await ask(check);
 const a=await ask('check the second one');
 assert.match(a.text,/XAU 15m.*1 of 2.*Original step 2.*newly blocked/s);
 assert.match(a.text,/opens in UTC.*Average value.*original 100.*alternative 100/s);
 const count=reads;
 assert.match((await ask('repeat the interval comparison')).text,/newly blocked/);
 assert.equal(reads,count);
 assert.match((await ask('show the plan')).text,/XAU 1h/);
});
test('only explicitly linked and ready targets can be previewed',async()=>{
 const {ask,links,feed}=await session();
 links.push(row('1d','blocked'));
 let calls=0;feed(()=>{calls++;return [];});
 await ask(check);
 assert.equal((await ask('preview daily')).ok,false);
 assert.equal((await ask('preview 5m')).ok,false);
 assert.equal(calls,0);
 assert.match((await ask('show the plan')).text,/XAU 1h/);
});
test('a private or stale goal cannot return an alternative reading',async()=>{
 const {ask,hide,feed,bars}=await session();
 feed(()=>{hide();return bars(14400);});
 await ask(check);
 const result=await ask('which steps would change?');
 assert.equal(result.ok,false);
 assert.doesNotMatch(result.text,/EMA|due or overdue/);
});
test('a new visible answer retires option selection',async()=>{
 const {ask,env}=await session();
 const summary=await ask(check);
 assert.equal(P.routeReview('compare 4h with 15m',env,summary.text),true);
 await ask('compare 4h with 15m');
 assert.equal(P.routeReview('preview the second one',env,'different topic'),false);
});
