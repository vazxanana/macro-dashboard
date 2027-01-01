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
async function parked(){
 const s=await session();
 await s.ask(check);
 const summary=await s.ask('compare 15m with 4h');
 assert.equal(P.routeReview('pause goal check',s.env,summary.text),true);
 const pause=await s.ask('pause goal check');
 assert.equal(pause.ok,true);
 assert.doesNotMatch(pause.text,/XAU|secret note|4h|due/);
 return s;
}
test('goal progress contains no market, goal or chart contents and does not consume its cursor',async()=>{
 const {env,ask,feed,tick}=await parked();
 feed(()=>assert.fail('a progress check must not fetch candles'));
 P.release(env);
 const {token}=P.pausedGoalCheck(env);
 assert.equal(P.pausedGoalProgress(env,{}),null);
 assert.equal(P.pausedGoalProgress(env,token),'2 numbered options. Suggested option 2 of 2. 1 comparison available.');
 tick(1500);
 assert.equal(P.pausedGoalCheck(env).remainingMs,118500);
 assert.match((await ask('resume goal check')).text,/1\. 15m.*2\. 4h/s);
 assert.equal(P.pausedGoalProgress(env,token),null);
});
test('goal progress disappears for stale context, permission or time',async()=>{
 for(const change of [s=>s.st.activeChart=2,s=>s.hide(),s=>s.disable(),s=>s.tick(120000),s=>s.tick(-1),s=>P.drop(s.env)]){
  const s=await parked(),{token}=P.pausedGoalCheck(s.env);
  change(s);
  assert.equal(P.pausedGoalProgress(s.env,token),null);
  assert.equal((await s.ask('refresh paused goal check')).ok,false);
 }
});
test('changed goals require explicit recovery and do not revive stale comparisons',async()=>{
 const {ask,env,links,tick,feed}=await parked();
 feed(()=>assert.fail('rebuilding the choices must not fetch candles'));
 const {token}=P.pausedGoalCheck(env);
 tick(117000);
 P.release(env);
 links.splice(2,1);
 assert.equal(P.pausedGoalProgress(env,token),null);
 assert.equal(P.pausedGoalCheck(env),null);
 const retired=await ask('resume goal check');
 assert.equal(retired.ok,false);
 assert.match(retired.text,/refresh paused goal check/);
 assert.doesNotMatch(retired.text,/15m|4h|XAU/);
 assert.equal(P.routeReview('refresh paused goal check',env,retired.text),true);
 const fresh=await ask('refresh paused goal check');
 assert.match(fresh.text,/Previous choices and comparisons were cleared.*1\. Other interval 15m/s);
 assert.doesNotMatch(fresh.text,/4h/);
 assert.equal((await ask('repeat the interval comparison')).ok,false);
 await ask('pause goal check');
 assert.notEqual(P.pausedGoalCheck(env).token,token);
 assert.equal(P.pausedGoalCheck(env).remainingMs,3000);
});
test('after invalidation even reverting the data cannot recover old answers',async()=>{
 const {ask,env,links}=await parked();
 const prior=links.splice(2,1);
 assert.equal(P.pausedGoalCheck(env),null);
 links.splice(2,0,...prior);
 assert.equal((await ask('resume goal check')).ok,false);
 await ask('discard goal check');
 assert.equal((await ask('refresh paused goal check')).ok,false);
});
test('a queued refresh cannot survive an explicit discard',async()=>{
 const {queue,ask}=await parked();
 const pending=queue('refresh paused goal check');
 await ask('discard goal check');
 assert.equal((await pending.run()).ok,false);
});
async function parkedPlan(side){
 const s=await session();
 await s.ask('change step one to EMA 25');
 await s.ask('change step one to EMA 30');
 await s.ask('show me');
 await s.ask('previous change');
 if(side)await s.ask('show the earlier version');
 await s.ask('pause plan review');
 return s;
}
test('plan progress identifies version pair and group without identifying settings',async()=>{
 const {ask,env,tick}=await parkedPlan(false);
 const {token}=P.pausedReview(env);
 P.release(env);
 assert.equal(P.pausedPlanProgress(env,{}),null);
 const text=P.pausedPlanProgress(env,token);
 assert.match(text,/Preview 3 of 3.*2 of 2 parts ready.*Group 1 of 1, change 1 of 2.*Comparing versions 1 and 2/);
 assert.doesNotMatch(text,/XAU|EMA|averages|1h|25|30/i);
 tick(1000);
 assert.equal(P.pausedReview(env).remainingMs,119000);
 assert.match((await ask('resume plan review')).text,/Preview 1 to 2/);
 assert.equal(P.pausedPlanProgress(env,token),null);
});
test('plan progress shows the selected side and rechecks the chart before disclosure',async()=>{
 const {env,st}=await parkedPlan(true);
 const {token}=P.pausedReview(env);
 assert.match(P.pausedPlanProgress(env,token),/Viewing version 1\./);
 st.activeChart=2;
 assert.equal(P.pausedPlanProgress(env,token),null);
});
