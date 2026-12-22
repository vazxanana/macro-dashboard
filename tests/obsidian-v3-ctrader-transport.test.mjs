import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeCtraderDemoTransport} from '../council/obsidian-v3-ctrader-transport.mjs';
import {makeDemoWireBroker} from '../council/obsidian-v3-demo-broker.mjs';
import {DEMO_HOST,REVISION,runDemoTick} from '../council/obsidian-v3-demo-guard.mjs';

const now=1797810601200, selection={key:'D'.repeat(43),accountId:'77',host:DEMO_HOST,dispatchBy:now+1000};
const arm={accountId:'77',armed:true,halted:false,armedAt:now-90000,riskBps:25,controlEpoch:5};
const cert={accountId:'77',symbolId:7,symbolName:'XAUUSD',currency:'USD',lotSize:10000,minVolume:100,stepVolume:100,
  maxVolume:10000,digits:2,slDistance:10,tpDistance:10,minProtectionTicks:10,shortSelling:true,tickValueMicrosPerStep:10000,
  verifiedAt:now-1000,contractVerified:true,marketRangeVerified:true,pointDistancesVerified:true};
const keys={CTRADER_CLIENT_ID:'app-fixture',CTRADER_CLIENT_SECRET:'secret-fixture'};
const grant={accountId:'77',kind:'demo',trade:true,demoOnly:true,exp:now+600000,accessToken:'demo-fixture'};
function make(options={}){
  const sent=[],hosts=[];let orderPayload, closes=0, time=now, positions=[];
  class Demo {
    constructor(host) {hosts.push(host);queueMicrotask(()=>this.onopen?.());}
    emit(m) {this.onmessage?.({data:JSON.stringify(m)});}
    close(){closes++;this.onclose?.();}
    send(msg) {
      const {payloadType:t,payload:p,clientMsgId}=JSON.parse(msg);sent.push(t);
      const account={ctidTraderAccountId:77};
      const reply=(payloadType,payload)=>this.emit({payloadType,payload,clientMsgId});
      queueMicrotask(()=>{
        if(t===2100)reply(2101,options.bareLogin?undefined:{});
        if(t===2149)reply(2150,{permissionScope:options.scope??'SCOPE_TRADE',ctidTraderAccount:options.accounts??[{...account,isLive:false}]});
        if(t===2102&&options.bareAuth)reply(2103,undefined);
        else if(t===2102)reply(2103,{ctidTraderAccountId:options.wrongAuth?78:p.ctidTraderAccountId});
        if(t===2114)reply(2115,{...account,symbol:[{symbolId:7,symbolName:'XAU/USD',quoteAssetId:1,enabled:true}]});
        if(t===2112)reply(2113,{...account,asset:[{assetId:1,name:options.currency??'USD'}]});
        if(t===2116)reply(2117,{...account,symbol:[{symbolId:7,tradingMode:'ENABLED',distanceSetIn:'SYMBOL_DISTANCE_IN_POINTS',
          enableShortSelling:true,lotSize:10000,minVolume:100,stepVolume:options.badStep?200:100,maxVolume:10000,digits:2,slDistance:10,tpDistance:10}]});
        if(t===2121)reply(2122,{...account,trader:{...account,balance:1000000,moneyDigits:2,depositAssetId:1}});
        if(t===2124)reply(2125,{...account,...(options.busy?{position:[{}]}:
          positions.length?{position:positions}:{}),...(options.malformedBook?{order:null}:{})});
        if(t===2127){
          assert.equal(p.subscribeToSpotTimestamp,true);
          reply(2128,account);
          this.emit({payloadType:2131,payload:{...account,symbolId:7,timestamp:options.stale?now-4000:now,bid:20000000}});
          this.emit({payloadType:2131,payload:{...account,symbolId:7,timestamp:options.stale?now-4000:now,ask:20002000}});
          if(options.revoke)this.emit({payloadType:2147,payload:{...account}});
        }
        if(t===2106){
          orderPayload=p;
          reply(2126,{...account,executionType:2});
          const pos={positionId:8,price:200.02,stopLoss:199.02,takeProfit:202.52,tradeData:{symbolId:7,tradeSide:1,volume:p.volume}};
          positions=[pos];
          reply(2126,{...account,executionType:options.partial?11:3,position:pos});
        }
      });
    }
  }
  // Explicit closure for selected, server-owned fixture grants.
  const transport=makeCtraderDemoTransport({WS:Demo,env:keys,clock:()=>time,
    readGrant:x=>{assert.deepEqual(x,{key:selection.key,accountId:'77',kind:'demo'});return {...grant,...options.grant};},
    readContract:()=>({...cert,...options.contract})});
  return {transport,sent,hosts,clock:()=>time,advance:ms=>{time+=ms;},get closes(){return closes;},get order(){return orderPayload;}};
}
test('demo wire verifies exact account, symbol, USD contract, timed quote and full protected fill',async()=>{
 const f=make(), ctx=await f.transport(selection);
 const broker=makeDemoWireBroker({selection:{accountId:'77',environment:'demo',owned:true,armedAt:arm.armedAt,riskBps:arm.riskBps,controlEpoch:5},
   wire:ctx.wire,readSnapshot:ctx.readSnapshot,readArm:()=>arm,clock:f.clock});
 const signal={id:'fixture',revision:REVISION,origin:'verified-incremental',kind:'market',market:'xau',
   side:'buy',entry:20000,stop:19900,target:20250,createdAt:now-50,expiresAt:now+7000};
 const got=await runDemoTick({signal,broker,clock:f.clock,readSettings:()=>arm,journal:{claim:()=>true,confirm:()=>true}});
 assert.deepEqual(got,{state:'confirmed',positionId:'8'});
 assert.deepEqual(f.hosts,[DEMO_HOST]);
 assert.equal(f.sent.filter(x=>x===2106).length,1);
 assert.equal(f.order.orderType,5);assert.equal(f.order.timeInForce,4);
 assert.equal(f.order.relativeStopLoss,100000);assert.equal(f.order.relativeTakeProfit,250000);
 await assert.rejects(()=>ctx.wire.send(2106,f.order));
 await assert.rejects(()=>ctx.wire.send(2111,{ctidTraderAccountId:77}));
 ctx.close();assert.equal(f.closes,1);
});
test('a live account beside the demo one is never signed in; a live, missing or view-only choice is refused',async()=>{
 const beside=make({accounts:[{ctidTraderAccountId:77,isLive:false},{ctidTraderAccountId:78,isLive:true}]});
 (await beside.transport(selection)).close();assert.equal(beside.sent.filter(t=>t===2102).length,1);
 for(const opt of [{accounts:[{ctidTraderAccountId:77,isLive:true}]},
    {scope:0},{wrongAuth:true},{accounts:[{ctidTraderAccountId:78,isLive:false}]},{grant:{demoOnly:false}}]){
   const f=make(opt);await assert.rejects(()=>f.transport(selection));assert.ok(!f.sent.includes(2106));
 }
 const f=make();await assert.rejects(()=>f.transport({...selection,host:'wss://live.ctraderapi.com:5036'}));assert.deepEqual(f.hosts,[]);
});
test('refuses an unverified or changed contract, stale quote, account whose currency cannot be converted, revoked grant or existing exposure',async()=>{
 for(const opt of [{contract:{marketRangeVerified:false}},{badStep:true},{stale:true},{currency:'EUR'},{revoke:true},{busy:true},{malformedBook:true}]){
   const f=make(opt),ctx=await f.transport(selection);
   await assert.rejects(()=>ctx.readSnapshot({host:DEMO_HOST,market:'xau',account:'77'}));
   assert.ok(!f.sent.includes(2106));ctx.close();
 }
});

test('transport refuses a wire write without enough time even after a successful read',async()=>{
 for(const dispatchBy of [undefined,now-1]){
   const f=make(),ctx=await f.transport({...selection,dispatchBy});
   const broker=makeDemoWireBroker({selection:{accountId:'77',environment:'demo',owned:true,armedAt:arm.armedAt,riskBps:25,controlEpoch:5},
     wire:ctx.wire,readSnapshot:ctx.readSnapshot,readArm:()=>arm,clock:f.clock});
   const signal={id:'fixture:slow',revision:REVISION,origin:'verified-incremental',kind:'market',market:'xau',
     side:'buy',entry:20000,stop:19900,target:20250,createdAt:now-50,expiresAt:now+7000};
   assert.equal((await runDemoTick({signal,broker,clock:f.clock,readSettings:()=>arm,journal:{claim:()=>true,confirm:()=>true}})).state,'unconfirmed');
   assert.equal(f.sent.includes(2106),false);
   ctx.close();
 }
});

test('a failed connection names its step and the broker code, nothing else',async()=>{
 const detail=o=>make(o).transport(selection).then(()=>null,e=>e.detail);
 assert.equal(await detail({grant:{exp:now-1}}),'no-trading-approval');
 assert.equal(await detail({scope:'SCOPE_VIEW'}),'view-only');
 assert.equal(await detail({accounts:[{ctidTraderAccountId:78,isLive:false}]}),'account-not-approved');
 const wire=reply=>makeCtraderDemoTransport({env:keys,clock:()=>now,readGrant:()=>grant,readContract:()=>cert,WS:class{
   constructor(){queueMicrotask(()=>this.onopen?.());} close(){}
   send(m){const {clientMsgId}=JSON.parse(m);queueMicrotask(()=>this.onmessage({data:JSON.stringify({clientMsgId,...reply})}));}}});
 const why=r=>wire(r)(selection).then(()=>null,e=>e.detail);
 assert.equal(await why({payloadType:2142,payload:{errorCode:'CH_CLIENT_AUTH_FAILURE',description:'token demo-fixture'}}),'app-login:CH_CLIENT_AUTH_FAILURE');
 assert.equal(await why({payloadType:2142,payload:{errorCode:'token demo-fixture'}}),'app-login:refused');
});

test('an app login answered with no payload is a yes; an account login with none is not',async()=>{
 const f=make({bareLogin:true}),ctx=await f.transport(selection);
 assert.equal(ctx.wire.ready,true);assert.equal(f.sent.filter(x=>x===2106).length,0);ctx.close();
 assert.equal(await make({bareLogin:true,bareAuth:true}).transport(selection).then(()=>null,e=>e.detail),'account-login:refused');
});
