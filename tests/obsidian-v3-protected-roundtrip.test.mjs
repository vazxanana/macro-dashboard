import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeDemoWireBroker,WIRE} from '../council/obsidian-v3-demo-broker.mjs';
import {DEMO_HOST,REVISION} from '../council/obsidian-v3-demo-guard.mjs';
import {checkProtectedDemoProof} from '../council/obsidian-v3-protected-proof.mjs';

const now=1_798_000_100_000, key='a'.repeat(43), accountId='123';
const selected={accountId,environment:'demo',owned:true,armedAt:now-10000,riskBps:25,controlEpoch:4};
const selection={accountId,kind:'demo',owned:true,key};
const arm={...selected,armed:true,halted:false};
const contracts=Object.fromEntries([['xau','XAU/USD',42,2],['nas100','NAS100',43,1]].map(([m,name,symbolId,digits])=>
  [m,{accountId,symbolName:name,symbolId,digits,shortSelling:true,contractVerified:true,marketRangeVerified:true,
    pointDistancesVerified:true,stepVolume:100,minVolume:100,maxVolume:3000,tickValueMicrosPerStep:10000,
    minProtectionTicks:10}]));
async function simulate(market,{omitStop=false,partial=false}={}){
  const spec=contracts[market], tickSize=10**(-spec.digits), gold=market==='xau', side=gold?'buy':'sell', sign=gold?1:-1;
  const entry=gold?200_000:240_000, stopTicks=100, targetTicks=250;
  const snapshot={...spec,host:DEMO_HOST,environment:'demo',grantDemoOnly:true,tradeAuthorized:true,market,currency:'USD',
    tickSize,balanceMicros:10_000_000_000,equityMicros:8_000_000_000,reconciledAt:now-100,
    quote:{bid:entry-1,ask:entry+1,at:now-50},orders:[],positions:[]};
  const order={accountId,id:market+'-synthetic-only',symbolId:spec.symbolId,revision:REVISION,side,lossTicks:stopTicks,
    profitTicks:targetTicks,volume:2000,entryReference:entry,reconciledAt:now-100,latestQuoteAt:now-50,expiresAt:now+7000};
  const positionId=gold?7:8, px=t=>Number((t*tickSize).toFixed(spec.digits));
  const trace=[], wire={host:DEMO_HOST,ready:true,async send(type,payload){
    trace.push(type);
    if(type===WIRE.newOrder){
      const point=10**(5-spec.digits);
      assert.equal(payload.relativeStopLoss,stopTicks*point);
      assert.equal(payload.relativeTakeProfit,targetTicks*point);
      assert.equal(payload.timeInForce,WIRE.fillOrKill);
      assert.equal(payload.symbolId,spec.symbolId);
      assert.equal(payload.ctidTraderAccountId,123);
      return {payloadType:WIRE.execution,payload:{ctidTraderAccountId:123,executionType:partial?11:3,position:{positionId}}};
    }
    assert.equal(type,WIRE.reconcile);
    return {payloadType:2125,payload:{ctidTraderAccountId:123,order:[],position:[{positionId,price:px(entry),
      stopLoss:omitStop?null:px(entry-sign*stopTicks),takeProfit:px(entry+sign*targetTicks),
      tradeData:{symbolId:spec.symbolId,tradeSide:gold?1:2,volume:2000}}]}};
  }};
  const broker=makeDemoWireBroker({selection:selected,wire,readSnapshot:()=>({spec,snapshot}),readArm:()=>arm,clock:()=>now});
  await broker.snapshot(accountId,market);
  try{
    const fill=await broker.submitProtectedMarket(order);
    return {trace,receipt:{key,order,fill,market,verifiedAt:now}};
  }catch{return {trace,receipt:null};}
}
test('both synthetic broker responses must round-trip with the exact bracket and account',async()=>{
  const results=await Promise.all(['xau','nas100'].map(m=>simulate(m)));
  for(const x of results)assert.deepEqual(x.trace,[WIRE.newOrder,WIRE.reconcile]);
  const result=checkProtectedDemoProof({selection,contracts,receipts:results.map(x=>x.receipt),now});
  assert.equal(result.state,'verified');
  assert.deepEqual(result.proof.verifiedMarkets,{gold:true,nasdaq:true});
});
test('a missing stop or partial fill cannot become readiness evidence',async()=>{
  const gold=await simulate('xau');
  for(const opts of [{omitStop:true},{partial:true}]){
    const bad=await simulate('nas100',opts);
    assert.equal(bad.receipt,null);
    assert.equal(checkProtectedDemoProof({selection,contracts,receipts:[gold.receipt,bad.receipt],now}).state,'blocked');
  }
});
