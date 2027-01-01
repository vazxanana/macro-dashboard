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
test('separate a requested pause from repeated failures without writing during inspection',async()=>{
 const f=await paused();
 assert.match((await f.ask('show failed attempts')).text,/No failed attempts/);
 const g=await paused(true);
 assert.equal(P.ownsReview('did it fail the same way?',g.env,''),true);
 assert.match((await g.ask('which steps failed more than once?')).text,/No action/);
 const stale=P.turn('next step',g.env);
 await g.ask('next step');
 assert.equal((await stale.run()).ok,false);
 const answer=await g.ask('did it fail the same way?');
 assert.match(answer.text,/2 failed attempts.*Same report 2 times.*action 2, action 4, action 5.*partial change.*Avoid repeating/s);
 assert.deepEqual(g.writes,[10,10]);
});
test('changed failure reports and successful retries retain their individual outcomes',async()=>{
 const f=await paused(true);
 f.env.desk=async()=>{throw Object.assign(Error('control disconnected'),{plain:true});};
 await f.ask('next step');
 assert.match((await f.ask('has the error changed?')).text,/page not ready.*disconnected control.*report changed/s);
 f.env.desk=async()=>'added';
 await f.ask('next step');
 assert.match((await f.ask('show failed attempts for step 1')).text,/later completed/);
 assert.equal((await f.ask('show failed attempts for step 2')).ok,false);
});
test('recheck chart ownership before retry advice and expire with the paused plan',async()=>{
 const f=await paused(true);
 f.state.activeChart=2;
 const r=await f.ask('should I retry it again?');
 assert.match(r.text,/original chart/);
 assert.doesNotMatch(r.text,/say “next step”/);
 f.tick(90);
 assert.equal((await f.ask('show plan retry history')).ok,false);
 assert.deepEqual(f.writes,[10]);
});
