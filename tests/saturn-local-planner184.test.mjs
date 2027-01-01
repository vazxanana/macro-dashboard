import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function fixture(first='added'){
 let now=1800000000000;
 const state={activeChart:1,layout:2,ready:true,market:'xau',frame:'1h'};
 const bars=Array.from({length:110},(_,i)=>({time:now/1000-(120-i)*3600,open:100,high:102,low:99,close:101}));
 const writes=[],saved=[],missing=new Set(['rows']);
 const env={now:()=>now,chartState:()=>state,deskCan:k=>!missing.has(k),
  drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,bars:()=>bars}),
  desk:async a=>{
   if(a.do==='saved')return saved.slice();
   writes.push(a.do);
   if(first==='fail')throw Object.assign(Error('page busy'),{plain:true});
   if(a.do==='shapes'){
    const added=a.add.map(v=>JSON.stringify(v));
    saved.push(...added);
    return {added,kept:0};
   }
   return first;
  }};
 const ask=q=>P.turn(q,env).run();
 const ema=n=>({kind:'ma',type:'ema',n});
 const items=[ema(10),{kind:'range',n:20},ema(20),ema(30)];
 assert.equal((await P.propose(env,{items})).ok,true);
 assert.equal((await ask('approve step by step')).ok,first!=='fail');
 return {env,ask,writes,saved,missing,state,advance:ms=>now+=ms};
}
test('paused receipt separates reused, skipped and waiting without advancing the queue',async()=>{
 const f=await fixture('already on chart');
 assert.ok(P.ownsReview('what was verified before you stopped?',f.env,''));
 assert.match((await f.ask('what was verified before you stopped?')).text,/1 confirmed.*3 pending.*Already present.*EMA 10/s);
 await f.ask('skip this step and pause');
 assert.match((await f.ask('show my paused plan receipt')).text,/1 confirmed.*1 skipped.*2 pending.*Action 2 • skipped.*Action 3 • pending/s);
 assert.doesNotMatch((await f.ask('show pending steps')).text,/Action 1 •|Action 2 •/);
 assert.match((await f.ask('compare recovery options')).text,/confirmed additions • none/);
 assert.deepEqual(f.writes,['ind']);
});
test('failed action stays uncertain and inspection never retries',async()=>{
 const f=await fixture('fail');
 assert.match((await f.ask('show plan checkpoint')).text,/0 confirmed, 1 uncertain.*3 pending.*partial change.*Failed attempts: 1/s);
 assert.doesNotMatch((await f.ask('show verified actions')).text,/Action 1 •/);
 assert.match((await f.ask('verify action 1')).text,/uncertain/);
 assert.equal((await f.ask('verify action 8')).ok,false);
 assert.deepEqual(f.writes,['ind']);
});
test('live saved-record check distinguishes changed drawings from unavailable evidence',async()=>{
 const f=await fixture();await f.ask('next step');
 assert.ok(f.saved.length);
 assert.match((await f.ask('verify step 2')).text,/Exact saved records still present/);
 f.saved.length=0;
 assert.match((await f.ask('recheck completed drawings')).text,/missing or edited/);
 assert.doesNotMatch((await f.ask('compare recovery options')).text,/Say “next step”/);
 f.missing.add('saved');
 assert.match((await f.ask('recheck completed drawings')).text,/Current drawings unverified/);
 assert.deepEqual(f.writes,['ind','shapes']);
});
test('control and panel changes affect advice without changing the approval deadline',async()=>{
 const f=await fixture();f.missing.add('shapes');
 assert.match((await f.ask('what are my recovery options?')).text,/Reconnect/);
 f.state.activeChart=2;
 assert.match((await f.ask('show my recovery summary')).text,/Return to the original chart/);
 f.advance(90*60000);
 assert.equal((await f.ask('show plan checkpoint')).ok,false);
 assert.deepEqual(f.writes,['ind']);
});
test('late drawing replies cannot validate a released plan',async()=>{
 const f=await fixture();await f.ask('next step');
 let resolve;
 f.env.desk=()=>new Promise(r=>{resolve=r;});
 const read=f.ask('recheck completed drawings');
 await Promise.resolve();
 P.release(f.env);
 resolve(f.saved);
 assert.equal((await read).ok,false);
 assert.deepEqual(f.writes,['ind','shapes']);
});

test('remaining-step focus is independent of the execution cursor',async()=>{
 const f=await fixture();
 const start=await f.ask('show plan checkpoint');
 assert.equal(P.ownsReview('what does it need?',f.env,start.text),true);
 assert.equal(P.ownsReview('what does it need?',f.env,'unrelated'),false);
 assert.match((await f.ask('what does it need?')).text,/To reach action 2.*drawing tools.*needed here/s);
 assert.match((await f.ask('show the next remaining step')).text,/To reach action 3.*first resolve action 2.*indicators.*actions 3, 4/s);
 assert.match((await f.ask('could we skip it?')).text,/Only the next action can be skipped/);
 assert.match((await f.ask('last pending action')).text,/To reach action 4/);
 assert.match((await f.ask('next pending action')).text,/Still reviewing action 4/);
 assert.deepEqual(f.writes,['ind']);
 await f.ask('next step');
 assert.deepEqual(f.writes,['ind','shapes']);
});

test('dependency views reassess control loss and restoration for the current order',async()=>{
 const f=await fixture();f.missing.add('shapes');
 assert.match((await f.ask('what does step 4 depend on?')).text,/drawing tools • reconnect.*indicators • available.*First control gap • action 2/s);
 f.missing.delete('shapes');
 assert.doesNotMatch((await f.ask('what has to happen first?')).text,/First control gap/);
 f.missing.add('ind');
 assert.match((await f.ask('show the path to completion')).text,/First control gap • action 3/);
 assert.deepEqual(f.writes,['ind']);
});

test('skip and cancellation hypotheticals leave both additions and waiting steps alone',async()=>{
 const f=await fixture();
 await f.ask('verify step 2');
 assert.match((await f.ask('could you skip that step?')).text,/Skipping would leave out action 2.*new next action would be action 3/s);
 assert.match((await f.ask('what would I keep if I cancel?')).text,/Recorded additions • EMA 10.*Unfinished queue • 2.*keeps completed changes/s);
 assert.deepEqual(f.writes,['ind']);
 const failed=await fixture('fail');
 await failed.ask('show plan checkpoint');
 assert.match((await failed.ask('is that optional?')).text,/cannot reverse partial changes/);
 assert.deepEqual(failed.writes,['ind']);
});

test('short follow-ups expire without extending the original focus or changing approval',async()=>{
 const f=await fixture();
 await f.ask('verify action 3');
 f.advance(119999);
 const answer=await f.ask('what does it need?');
 assert.ok(P.ownsReview('what has to happen first?',f.env,answer.text));
 f.advance(1);
 assert.equal(P.ownsReview('what has to happen first?',f.env,answer.text),false);
 assert.ok((await f.ask('verify action 3')).ok);
 assert.deepEqual(f.writes,['ind']);
});
