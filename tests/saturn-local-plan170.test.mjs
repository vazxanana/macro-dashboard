import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function paused(fail=false){
 let now=1800000000000;
 const state={activeChart:1,layout:2,ready:true,market:'xau',frame:'1h'};
 const bars=Array.from({length:110},(_,i)=>({time:now/1000-(120-i)*3600,open:100,high:102,low:99,close:101}));
 const missing=new Set(['rows']),writes=[];
 const env={now:()=>now,chartState:()=>state,
  drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,bars:()=>bars}),
  deskCan:key=>!missing.has(key),desk:async a=>{
   writes.push(a.do==='ind'?a.list[0].n:a.do);
   if(fail)throw Object.assign(Error('page busy'),{plain:true});
   if(a.do==='shapes')return {added:a.add.map(JSON.stringify),kept:0};
   return 'added';
  }};
 const ask=q=>P.turn(q,env).run();
 const ema=n=>({kind:'ma',type:'ema',n});
 const preview=await P.propose(env,{items:[ema(10),ema(20),{kind:'range',n:20},ema(30),ema(40)]});
 assert.equal(preview.ok,true);
 assert.equal((await ask('approve step by step')).ok,!fail);
 missing.add('shapes');
 return {ask,writes,missing,state,env,tick:minutes=>now+=minutes*60000};
}
test('a moved panel and multiple control losses are explained together',async()=>{
 const f=await paused();
 f.state.activeChart=2;
 f.missing.add('ind');
 assert.equal(P.ownsReview('what changed since approval?',f.env,''),true);
 const r=await f.ask('what changed since approval?');
 assert.match(r.text,/Approved destination • panel 1.*Selected • panel 2.*indicators for actions 2, 4, 5.*drawing tools for action 3.*First control to check • action 2/s);
 assert.doesNotMatch(r.text,/Say “continue/);
 assert.deepEqual(f.writes,[10]);
});
test('simulate recovering a tool without editing permissions or the queue',async()=>{
 const f=await paused();f.missing.add('ind');
 assert.match((await f.ask('what if I reconnect indicators?')).text,/Assumed restored • indicators.*First control to check • action 3/s);
 assert.match((await f.ask('what if I restore all controls?')).text,/No further known control gaps through action 5/);
 assert.match((await f.ask('which tools are missing?')).text,/Reconnect • indicators.*Reconnect • drawing tools/s);
 assert.equal((await f.ask('continue all')).ok,false);
 assert.deepEqual(f.writes,[10]);
});
test('scope a recovery question to a prefix and reject stale and completed ranges',async()=>{
 const f=await paused();
 assert.match((await f.ask('can we get through action 2?')).text,/Controls available through action 2/);
 assert.match((await f.ask('what do I need through step 4?')).text,/drawing tools for action 3/);
 assert.equal((await f.ask('what is missing through action 1?')).ok,false);
 f.tick(90);
 assert.equal((await f.ask('show my recovery checklist')).ok,false);
 assert.deepEqual(f.writes,[10]);
});
test('partial changes and disconnects prevent unqualified resume advice',async()=>{
 const f=await paused(true);
 assert.match((await f.ask('what should I fix first?')).text,/partial change/);
 delete f.env.desk;
 assert.match((await f.ask('what if I restore the original chart?')).text,/Reconnect the page/);
 assert.deepEqual(f.writes,[10]);
});
