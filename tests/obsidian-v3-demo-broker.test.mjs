import {test} from 'node:test';
import assert from 'node:assert/strict';
import {demoRangePayload,makeDemoWireBroker,WIRE} from '../council/obsidian-v3-demo-broker.mjs';
import {runDemoTick,DEMO_HOST,REVISION} from '../council/obsidian-v3-demo-guard.mjs';

const NOW=1_798_000_100_000;
const spec={accountId:'123',symbolId:42,symbolName:'XAU/USD',digits:2,shortSelling:true,
  contractVerified:true,marketRangeVerified:true,pointDistancesVerified:true,stepVolume:100,minVolume:100,
  maxVolume:3000,tickValueMicrosPerStep:10000,minProtectionTicks:10};
const snapshot={host:DEMO_HOST,accountId:'123',environment:'demo',grantDemoOnly:true,tradeAuthorized:true,
  market:'xau',symbolId:42,currency:'USD',tickSize:0.01,balanceMicros:10_000_000_000,equityMicros:8_000_000_000,
  stepVolume:100,minVolume:100,maxVolume:3000,tickValueMicrosPerStep:10000,minProtectionTicks:10,
  reconciledAt:NOW-100,quote:{bid:20000,ask:20002,at:NOW-50},orders:[],positions:[]};
const order={accountId:'123',symbolId:42,revision:REVISION,side:'buy',lossTicks:100,profitTicks:250,
  volume:2000,entryReference:20000,reconciledAt:NOW-100,latestQuoteAt:NOW-50,expiresAt:NOW+7000};
const ack={payloadType:2126,payload:{ctidTraderAccountId:123,executionType:3,position:{positionId:7}}};
const position={positionId:7,price:200.03,stopLoss:199.03,takeProfit:202.53,
  tradeData:{symbolId:42,tradeSide:1,volume:2000}};
const confirmation={payloadType:2125,payload:{ctidTraderAccountId:123,position:[position],order:[]}};
const selection={accountId:'123',environment:'demo',owned:true,armedAt:NOW-10000,riskBps:25,controlEpoch:4};
const signal={id:'dec:test:1',revision:REVISION,origin:'verified-incremental',kind:'market',market:'xau',
  side:'buy',entry:20000,stop:19900,target:20250,createdAt:NOW-10,expiresAt:NOW+7000};
const settings={accountId:'123',armed:true,halted:false,riskBps:25,armedAt:NOW-10000,controlEpoch:4};
const decide=(o={},s={},f={})=>demoRangePayload({...order,...o},{...snapshot,...s},{...spec,...f},NOW);
test('builds a bounded fill-or-kill market-range order with correctly scaled brackets',()=>{
  assert.deepEqual(decide(),{ctidTraderAccountId:123,symbolId:42,orderType:5,timeInForce:4,tradeSide:1,
    volume:2000,baseSlippagePrice:200,slippageInPoints:25,relativeStopLoss:100000,relativeTakeProfit:250000});
  assert.equal(decide({side:'sell'}).tradeSide,2);
  assert.ok(decide({expiresAt:NOW+6000}));
});
test('refuses live, unverified economics, unbounded, stale, busy or malformed scenarios',()=>{
  for(const s of [{host:'wss://live.ctraderapi.com:5036'},{environment:'live'},{grantDemoOnly:false},
    {accountId:'999'},{tradeAuthorized:false},{currency:'GBP'},{orders:[{}]},{positions:[{}]},
    {tickSize:0.001},{quote:{bid:20000,ask:20002,at:NOW-4000}},
    {quote:{bid:20000,ask:20026,at:NOW-50}}])assert.equal(decide({},s),null);
  for(const o of [{expiresAt:null},{expiresAt:NOW-1},{expiresAt:NOW+5999},{volume:2101},{lossTicks:0},{profitTicks:5},
    {accountId:'9007199254740993'},{revision:'7b86f4d67e56'}])assert.equal(decide(o),null);
  for(const f of [{contractVerified:false},{marketRangeVerified:false},{pointDistancesVerified:false},
    {symbolName:'EURUSD'},{stepVolume:1000}])assert.equal(decide({}, {},f),null);
  assert.equal(decide({side:'sell'},{},{shortSelling:false}),null);
});
function fakes({reply=ack,book=confirmation,read,readArm,ready=true}={}){
  const sends=[];let reads=0,claimed=false;
  const wire={host:DEMO_HOST,ready,send:async (id,p)=>{
    sends.push([id,p]);return id===WIRE.newOrder?reply:book;
  }};
  const broker=makeDemoWireBroker({selection,wire,clock:()=>NOW,readArm:readArm??(()=>settings),
    readSnapshot:async ()=>read?read(++reads):{snapshot,spec}});
  return {sends,run:()=>runDemoTick({signal,broker,clock:()=>NOW,readSettings:()=>settings,
    journal:{claim:()=>{if(claimed)return false;claimed=true;return true;},confirm:()=>true}})};
}
test('uses the claims engine and verifies position prices from broker book, not the initial ack',async()=>{
  const f=fakes();
  assert.equal((await f.run()).state,'confirmed');
  assert.deepEqual(f.sends.map(x=>x[0]),[2106,2124]);
  assert.equal((await f.run()).state,'blocked');
  assert.equal(f.sends.filter(x=>x[0]===2106).length,1);
});
test('does not send if the account flips to live or carries exposure on the second read',async()=>{
  for(const changes of [{environment:'live'},{positions:[{}]},{quote:{...snapshot.quote,at:NOW-4000}},{balanceMicros:2000}]){
    const f=fakes({read:n=>({snapshot:n===1?snapshot:{...snapshot,...changes},spec})});
    assert.equal((await f.run()).state,'unconfirmed');assert.equal(f.sends.length,0);
  }
  for(const opts of [{ready:false},{readArm:()=>({...settings,halted:true})},{readArm:()=>({...settings,riskBps:20})},{readArm:()=>({...settings,controlEpoch:5})}]){
    const f=fakes(opts);
    assert.equal((await f.run()).state,'unconfirmed');assert.equal(f.sends.length,0);
  }
  assert.throws(()=>makeDemoWireBroker({selection:{...selection,owned:false},wire:{host:DEMO_HOST},clock:()=>NOW}));
});
test('non-full fill, missing bracket and price mismatch hold the claim without retry',async()=>{
  for(const opts of [{reply:{...ack,payload:{...ack.payload,executionType:11}}},{book:{...confirmation,
    payload:{...confirmation.payload,position:[{...position,takeProfit:null}]}}},{book:{...confirmation,
    payload:{...confirmation.payload,position:[{...position,price:201,stopLoss:200,takeProfit:203.5}]}}}]){
    const f=fakes(opts);
    assert.equal((await f.run()).state,'unconfirmed');
    await f.run();assert.equal(f.sends.filter(x=>x[0]===2106).length,1);
  }
});

test('a depleted pre-claim budget does not create an unresolved claim or send',async()=>{
  let claimed=0,sent=0;
  const answer=await runDemoTick({signal,clock:()=>NOW,readSettings:()=>settings,mayBegin:()=>false,
    broker:{snapshot:()=>snapshot,submitProtectedMarket:()=>{sent++;}},journal:{claim:()=>{claimed++;return true;}}});
  assert.equal(answer.reason,'broker-confirmation-window-too-short');assert.equal(claimed,0);assert.equal(sent,0);
});
