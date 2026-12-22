import test from 'node:test';
import assert from 'node:assert/strict';
import {observeOpening,patientFeed,OPENING_LAST_READ} from '../council/obsidian-v3-opening.mjs';
import {makeOwnerV3Supervisor} from '../council/obsidian-v3-supervisor.mjs';
import {DEMO_CONFIRMATION_RESERVE_MS} from '../council/obsidian-v3-timing.mjs';
import {REVISION} from '../council/obsidian-v3-demo-guard.mjs';
const EDGE=1796870100000;
const time=(start=EDGE)=>{let now=start;return {clock:()=>now,sleep:async ms=>{now+=ms;}};};
const missing={state:'blocked',reason:'opening-not-observed'};
test('waits for a late first tick and stops as soon as it is there',async()=>{
  const t=time(), at=[];
  const feed={prime:async()=>({state:'primed'}),observe:async()=>{at.push(t.clock()-EDGE);return at.at(-1)>=2200?{state:'observed'}:missing;}};
  assert.equal((await patientFeed(feed,t).observe()).state,'observed');
  assert.deepEqual(at,[0,1950,2300]);
});
test('a refused or changed feed is final: never asked again',async()=>{
  const t=time();let n=0;
  const r=await observeOpening({feed:{observe:async()=>{n++;return {state:'blocked',reason:'candle-feed-unverified'};}},...t});
  assert.equal(n,1);assert.deepEqual(r,{result:{state:'blocked',reason:'candle-feed-unverified'},retried:false});
});
test('looking always ends with the broker reserve untouched',async()=>{
  const t=time();const r=await observeOpening({feed:{observe:async()=>missing},...t});
  assert.equal(r.result.reason,'opening-not-observed');
  assert.ok(t.clock()-EDGE<=OPENING_LAST_READ&&10000-(t.clock()-EDGE)>DEMO_CONFIRMATION_RESERVE_MS);
});
test('the supervisor that would trade waits for a late Nasdaq candle too',async()=>{
  const t=time(EDGE-60000), looks=[];
  const price={XAU_USD:'2700',NAS100_USD:'22000'};
  const readCandles=async(instrument,count)=>{
    const now=t.clock(), published=instrument==='NAS100_USD'&&count===20&&now-EDGE<2200?now-2200:now;
    if(count===20&&instrument==='NAS100_USD')looks.push(now-EDGE);
    const last=Math.floor(published/300000)*300;
    return {instrument,granularity:'M5',candles:Array.from({length:count},(_,i)=>{const s=last-300*(count-1-i),p=price[instrument];
      return {time:new Date(s*1000).toISOString(),complete:s<last,volume:10,mid:{o:p,h:p,l:p,c:p}};})};
  };
  const db={prepare:()=>({run:async()=>({}),bind:()=>({run:async()=>({meta:{changes:1}})})})};
  const none=async()=>null;
  const s=await makeOwnerV3Supervisor({db,env:{CTRADER_CLIENT_ID:'test',CTRADER_CLIENT_SECRET:'test'},...t,readCandles,seed:{xau:[],nas100:[]},readContext:({through})=>({through}),
    readConfig:async()=>({revision:REVISION,mode:'shadow'}),readOwnerDemoGrant:none,readContract:none,readControl:none,
    admitDemoWire:()=>null,WS:class{}});
  assert.equal((await s.prime()).state,'primed');
  await t.sleep(60400);
  const r=await s.cycle({scheduledAt:t.clock()});
  assert.deepEqual(looks,[400,1950,2300]);
  assert.notEqual(r.reason,'opening-not-observed'); assert.equal(r.ordersSent,0);
});

test('the closed candles are offered during the wait, once, and a failure there changes nothing',async()=>{
  const t=time();let n=0,offered=[];
  const feed={pending:()=>({edge:EDGE/1000,closed:{}}),observe:async()=>++n>1?{state:'observed'}:missing};
  const r=await observeOpening({feed,...t,onPending:p=>{offered.push(p.edge);throw Error('model busy');}});
  assert.equal(r.result.state,'observed');assert.deepEqual(offered,[EDGE/1000]);
});
