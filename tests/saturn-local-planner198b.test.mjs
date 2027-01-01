import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function setup(){
 let now=1800000000000;
 const state={market:'xau',frame:'1h',activeChart:1,layout:2,ready:true};
 const bars=Array.from({length:110},(_,i)=>({time:now/1000-(120-i)*3600,open:100,high:102+i/100,low:99,close:101}));
 const missing=new Set(['rows']),calls=[];
 const env={now:()=>now,chartState:()=>state,deskCan:key=>!missing.has(key),
  drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,bars:()=>bars}),
  desk:async a=>{
   calls.push(a);
   if(a.do==='shapes')return {added:a.add.map(v=>JSON.stringify(v)),kept:0};
   return 'added';
  }};
 const ema=n=>({kind:'ma',type:'ema',n});
 const ask=q=>P.turn(q,env).run();
 assert.ok((await P.propose(env,{items:[ema(10),ema(20),{kind:'range',n:8},ema(40)]})).ok);
 assert.ok((await ask('approve step by step')).ok);
 return {env,ask,state,calls,missing,advance:n=>now+=n};
}
test('a before boundary is exclusive and read-only, never an execution command',async()=>{
 const {env,ask,calls}=await setup();
 const q='what if we stop before step three?';
 assert.ok(P.ownsReview(q,env,''));
 assert.match((await ask(q)).text,/Already completed • 1\. EMA 10.*After action 2.*Attempt to add • 2\. EMA 20.*Still waiting • 3\..*4\. EMA 40/s);
 assert.match((await ask('what would still be waiting?')).text,/After action 2/);
 assert.equal(calls.length,1);
 await ask('next step');
 assert.equal(calls[1].list[0].n,20);
});
test('compare two stops in either order, isolate extra tools and explain the shorter option',async()=>{
 const {ask,calls,missing}=await setup();
 missing.add('shapes');
 const r=await ask('compare stopping after step four with step two');
 assert.match(r.text,/First control gap • 3\..*After 2 versus after 4.*Additional controls • drawing tools.*Only the shorter route.*After action 4 • blocked/s);
 assert.equal(calls.length,1);
});
test('suggest a stop before a missing tool and reconsider after reconnection',async()=>{
 const {ask,missing,calls}=await setup();
 missing.add('shapes');
 assert.match((await ask('where should we pause safely?')).text,/cover through action 2.*preview run step 2/s);
 missing.delete('shapes');
 assert.match((await ask('suggest a safe stopping point')).text,/cover through action 4.*plan would finish/s);
 missing.add('ind');
 assert.match((await ask('where should we stop?')).text,/Stay at the current pause/);
 assert.equal(calls.length,1);
});
test('navigate one position and compare another without extending the focus lifetime',async()=>{
 const {ask,env,advance,calls}=await setup();
 await ask('preview a pause after action 2');
 advance(90000);
 assert.match((await ask('one step later')).text,/After action 3/);
 const r=await ask('compare that with stopping after step 4');
 assert.match(r.text,/After 3 versus after 4/);
 assert.ok(P.ownsReview('one step earlier',env,r.text));
 assert.equal(P.ownsReview('one step earlier',env,'different reply'),false);
 advance(30001);
 assert.equal(P.ownsReview('one step earlier',env,r.text),false);
 assert.equal(calls.length,1);
});
test('unapproved corrections hold the route, approved corrections replace the projected item',async()=>{
 const {ask,calls}=await setup();
 await ask('change step two to SMA 25');
 assert.match((await ask('what if we pause after action 2?')).text,/pending correction.*approved queue.*EMA 20/s);
 assert.ok((await ask('approve pending correction')).ok);
 assert.match((await ask('preview a stop after action 2')).text,/2\. SMA 25/);
 assert.equal(calls.length,1);
});
test('skips never reappear as completed or executable work',async()=>{
 const {ask,calls}=await setup();
 await ask('skip this step and pause');
 assert.match((await ask('what if we pause before step 3?')).text,/Already skipped • 2\. EMA 20.*Stay here.*Attempt to add • none/s);
 assert.equal((await ask('preview a stop after step 1')).ok,false);
 assert.equal((await ask('compare stopping after step 3 and step 3')).ok,false);
 assert.equal((await ask('preview a pause before step 5')).ok,false);
 assert.equal(calls.length,1);
});
test('changed panel stops the suggestion and saved records are never checked implicitly',async()=>{
 const {ask,state,calls}=await setup();
 await ask('run steps 2 through 3');
 state.activeChart=2;
 assert.match((await ask('where should we pause?')).text,/Hold here.*Panel 2.*Stay at the current pause.*Saved drawings were not read/s);
 assert.deepEqual(calls.map(a=>a.do),['ind','ind','shapes']);
});
