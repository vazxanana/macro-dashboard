import test from 'node:test';
import assert from 'node:assert/strict';
import {runTimedShadow} from '../council/obsidian-v3-shadow-pump.mjs';
import {OPENING_LAST_READ} from '../council/obsidian-v3-opening.mjs';

const STEP=300000, START=1796870100000;
const candle=(instrument,i)=>{
  const t=(START/1000)-300*3303+300*i;
  const price=instrument==='XAU_USD'?2700:22000;
  return {time:t,open:price,high:price+1,low:price-1,close:price,volume:10,complete:true};
};
const instruments={xau:'XAU_USD',nas100:'NAS100_USD'};
const seed=Object.fromEntries(Object.entries(instruments).map(([m,k])=>[m,Array.from({length:3302},(_,i)=>candle(k,i))]));
function rig({skip=0,abort=false,initialError=null,initialErrorMs=0,publishMs=0}={}){
  let now=START-80000;
  let failed=false;
  const events=[],reads=[],ctl=new AbortController();
  const clock=()=>now;
  const sleep=async ms=>{now+=ms;if(now>=START+150&&now<START+150+skip)now+=skip;if(abort&&now>=START-2000)ctl.abort();};
  const readCandles=async (instrument,count)=>{
    reads.push({count,now,instrument});
    if(!failed&&initialError&&count===20&&instrument==='NAS100_USD'){
      failed=true;now+=initialErrorMs;throw initialError;
    }
    const sourceNow=count===20&&now%STEP<publishMs?now-publishMs:now;
    const edge=Math.floor(sourceNow/STEP)*300;
    const idx=3303+(edge-START/1000)/300;
    const candles=Array.from({length:count},(_,i)=>{
      const x=candle(instrument,idx-count+1+i);
      return {time:new Date(x.time*1000).toISOString(),complete:x.time<edge,volume:10,
        mid:Object.fromEntries([['o','open'],['h','high'],['l','low'],['c','close']].map(([k,v])=>[k,String(x[v])]))};
    });
    return {instrument,granularity:'M5',candles};
  };
  return {reads,events,options:{seed,clock,sleep,readCandles,readContext:({through})=>({through}),
    report:e=>events.push(e),signal:ctl.signal,maxOpenings:2,startAt:START}};
}
test('an operator-hosted loop observes both on-time openings without sending anything',async()=>{
  const {events,options,reads}=rig();
  const result=await runTimedShadow(options);
  assert.deepEqual(result,{state:'complete',opened:2,ordersSent:0});
  assert.deepEqual(events.map(x=>[x.edge,x.reason,x.ordersSent]),[
    [START,'completed-inputs-unverified',0],[START+STEP,'completed-inputs-unverified',0]
  ]);
  assert.equal(reads.filter(r=>r.count===20).length,4);
});
test('a late wake is not replayed; the next valid opening is observed',async()=>{
  const {events,options,reads}=rig({skip:21000});
  const result=await runTimedShadow(options);
  assert.deepEqual(result,{state:'complete',opened:1,ordersSent:0});
  assert.equal(events[0].reason,'opening-window-expired');
  assert.equal(reads.filter(r=>r.count===20&&r.now<START+STEP).length,0);
});
test('stopping before the opening submits nothing and does not sample the quote',async()=>{
  const {events,options,reads}=rig({abort:true});
  assert.deepEqual(await runTimedShadow(options),{state:'stopped',opened:0,ordersSent:0});
  assert.equal(events.length,0);
  assert.equal(reads.filter(r=>r.count===20).length,0);
});

test('the cloud profile cannot start with a failed historic warmup',async()=>{
  const {events,options,reads}=rig();
  assert.deepEqual(await runTimedShadow({...options,prewarm:true}),{
    state:'blocked',reason:'completed-inputs-unverified',opened:0,ordersSent:0});
  assert.equal(events[0].phase,'closed-candle-startup');
  assert.equal(reads.length,0);
});

test('transient market timeout is retried once without discarding the checked prefix',async()=>{
  const {events,options,reads}=rig({initialError:new DOMException('timeout','TimeoutError'),initialErrorMs:3000});
  assert.deepEqual(await runTimedShadow(options),{state:'complete',opened:2,ordersSent:0});
  assert.equal(reads.filter(x=>x.count===20&&x.now<START+STEP).length,4);
  assert.equal(events[0].reason,'completed-inputs-unverified');
});
test('hard feed failure skips its opening, then re-primes outside the next opening window',async()=>{
  const {events,options,reads}=rig({initialError:new Error('invalid market shape')});
  assert.deepEqual(await runTimedShadow(options),{state:'complete',opened:1,ordersSent:0});
  assert.equal(events[0].reason,'candle-feed-unverified');
  assert.equal(events[1].reason,'completed-inputs-unverified');
  assert.equal(reads.filter(x=>x.count===3301&&x.now>START&&x.now<START+STEP).length,2);
});

test('a failure too late in the window does not trigger a retry or extend the opening',async()=>{
  const {events,options,reads}=rig({initialError:new DOMException('timeout','TimeoutError'),initialErrorMs:13400});
  assert.deepEqual(await runTimedShadow(options),{state:'complete',opened:1,ordersSent:0});
  assert.equal(events[0].reason,'candle-feed-temporarily-unavailable');
  assert.equal(reads.filter(x=>x.count===20&&x.now<START+STEP).length,2);
});

 test('transport warming is strictly before the edge and failure never discards valid quotes',async()=>{
  const {events,options,reads}=rig();
  const called=[];
  const result=await runTimedShadow({...options,preconnect:()=>{called.push(options.clock());throw Error('offline');}});
  assert.deepEqual(result,{state:'complete',opened:2,ordersSent:0});
  assert.deepEqual(called,[START-3200,START+STEP-3200]);
  assert.deepEqual(events.map(x=>x.transportWarm),[false,false]);
  assert.equal(reads.filter(r=>r.count===20&&r.now<START).length,0);
 });

test('a publication delayed to 1.9 seconds is seen within a fifth of a second',async()=>{
  const {events,options,reads}=rig({publishMs:1900});
  assert.deepEqual(await runTimedShadow(options),{state:'complete',opened:2,ordersSent:0});
  const at=reads.filter(r=>r.count===20&&r.now<START+STEP).map(r=>r.now-START);
  assert.deepEqual([at[0],at.at(-1)],[150,1950]);
  assert.ok(events.every(e=>e.priceMs===1950));
  assert.ok(events.every(e=>e.retried&&e.confirmationBudgetSufficient&&e.ordersSent===0));
});

test('a slow first price, far beyond the old last look, is still observed, with the full reserve left',async()=>{
  const {events,options,reads}=rig({publishMs:9000});
  assert.deepEqual(await runTimedShadow(options),{state:'complete',opened:2,ordersSent:0});
  const last=Math.max(...reads.filter(r=>r.count===20&&r.now<START+STEP).map(r=>r.now-START));
  assert.ok(last>=9000&&last<9400);
  assert.ok(events.every(e=>e.retried&&e.confirmationBudgetSufficient&&e.ordersSent===0));
});

test('a candle that comes too late is never opened, and the last read leaves the model and broker their time',async()=>{
  const {events,options,reads}=rig({publishMs:14000});
  assert.deepEqual(await runTimedShadow(options),{state:'complete',opened:0,ordersSent:0});
  const at=reads.filter(r=>r.count===20&&r.now<START+STEP).map(r=>r.now-START);
  assert.equal(OPENING_LAST_READ,13400); assert.ok(Math.max(...at)<=OPENING_LAST_READ);
  assert.ok(events.every(e=>e.reason==='opening-not-observed'&&e.ordersSent===0));
});
