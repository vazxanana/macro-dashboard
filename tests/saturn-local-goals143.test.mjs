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
test('menu contains no report and a paused comparison survives a topic change in its spoken order',async()=>{
 const {env,ask,tick,bars,feed}=await parked();
 const held=P.pausedGoalCheck(env);
 assert.deepEqual(Object.keys(held).sort(),['remainingMs','token']);
 assert.deepEqual(Object.keys(held.token),[]);
 assert.equal(held.remainingMs,120000);
 tick(13000);P.release(env);
 assert.equal(P.pausedGoalCheck(env).token,held.token);
 assert.equal(P.ownsReview('yes',env,'another topic'),false);
 assert.equal(P.routeReview('resume goal check',env,'another topic'),true);
 const resumed=await ask('resume goal check');
 assert.match(resumed.text,/1\. 15m.*2\. 4h.*ranks first/s);
 assert.equal(P.pausedGoalCheck(env),null);
 assert.equal(P.routeReview('preview the first one',env,resumed.text),true);
 feed(()=>bars(900));
 assert.match((await ask('preview the first one')).text,/XAU 15m/);
});
test('an interval calculation can be recalled after a pause without fetching candles again',async()=>{
 const {env,ask,bars,feed}=await session();
 let reads=0;
 feed(()=>{reads++;return bars(14400);});
 await ask(check);
 await ask('which steps would change?');
 const count=reads;
 assert.ok(count>0);
 await ask('pause chart goal check');
 P.release(env);
 assert.match((await ask('resume chart goal check')).text,/Original step 1/);
 assert.match((await ask('repeat the timeframe comparison')).text,/Original step 1/);
 assert.equal(reads,count);
});
test('status and repeated pauses never extend the deadline, including after a resume',async()=>{
 const {env,ask,tick}=await parked();
 const first=P.pausedGoalCheck(env);
 tick(119000);
 assert.match((await ask('how long is left on the goal check?')).text,/1 second left/);
 await ask('pause goal check');
 assert.equal(P.pausedGoalCheck(env).token,first.token);
 await ask('resume goal check');
 await ask('pause goal check');
 assert.notEqual(P.pausedGoalCheck(env).token,first.token);
 assert.equal(P.pausedGoalCheck(env).remainingMs,1000);
 tick(1000);
 assert.equal(P.pausedGoalCheck(env),null);
 assert.equal((await ask('resume goal check')).ok,false);
});
test('discard leaves the plan intact and vague approval cannot run a paused check',async()=>{
 const {env,ask}=await parked();
 assert.equal((await ask('do it')).ok,false);
 assert.equal((await ask('discard goal check')).ok,true);
 assert.equal(P.pausedGoalCheck(env),null);
 assert.match((await ask('show the plan')).text,/XAU 1h/);
});
test('permission, clock, panel and goal changes invalidate queued resumes without disclosing the report',async()=>{
 for(const alter of [s=>s.disable(),s=>s.hide(),s=>s.tick(-1),s=>s.st.activeChart=2,s=>s.links.splice(2,1)]){
  const s=await parked(),pending=s.queue('resume goal check');
  alter(s);
  const reply=await pending.run();
  assert.equal(reply.ok,false);
  assert.doesNotMatch(reply.text,/4h|XAU|rank|15m/);
  assert.equal(P.pausedGoalCheck(s.env),null);
 }
});
test('a queued resume loses to discard or a replaced conversation',async()=>{
 const s=await parked();
 const resume=s.queue('resume goal check');
 await s.ask('discard goal check');
 assert.equal((await resume.run()).ok,false);
 const newer=await parked();
 P.drop(newer.env);
 assert.equal(P.pausedGoalCheck(newer.env),null);
 assert.equal((await newer.ask('resume goal check')).ok,false);
});
test('a changed visible prompt cannot pause an old question',async()=>{
 const {env,ask}=await session();
 await ask(check);
 P.routeReview('pause goal check',env,'different message');
 assert.equal((await ask('pause goal check')).ok,false);
 assert.equal(P.pausedGoalCheck(env),null);
});
