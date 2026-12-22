// Private server adapter contract. This module owns only one bounded demo submission.
// A production caller must supply a server-shaped demo session and verified symbol/account reads.
import {DEMO_HOST, REVISION} from './obsidian-v3-demo-guard.mjs';

import {V3_DEMO_TIMING,hasDemoConfirmationTime} from './obsidian-v3-timing.mjs';

export const WIRE = Object.freeze({ newOrder:2106, execution:2126, reconcile:2124, marketRange:5, fillOrKill:4,
  orderReplyMs:V3_DEMO_TIMING.orderReplyMs, readReplyMs:V3_DEMO_TIMING.readReplyMs });
const positive = x => Number.isSafeInteger(x)&&x>0;
const fresh=(t,now)=>positive(t)&&positive(now)&&t<=now&&now-t<=3000;
const accountKey=x=>typeof x==='string' && /^[1-9][0-9]{0,15}$/.test(x) && positive(Number(x));
const sides={buy:1,sell:2};
const marketSet=new Set(['xau','nas100']);
function readInteger(n){
  if(typeof n==='string'&&!/^\d+$/.test(n))return null;
  if(typeof n!=='string'&&typeof n!=='number')return null;
  n=Number(n);return positive(n)?n:null;
}
function asTicks(price,unit){
  if(!Number.isFinite(price)||price<=0)return null;
  const n=price/unit,t=Math.round(n);
  return positive(t)&&Math.abs(n-t)<=1e-6?t:null;
}
const isKind=(name,number,x)=>x===name||x===number;
const allowedSymbol=(a,name)=>typeof a==='string'&&a.toUpperCase().replace(/[^A-Z0-9]/g,'')===name;
// Brokers' names for the two markets, first match wins (letters and digits only).
export const MARKET_NAMES=Object.freeze({xau:['XAUUSD','GOLD','GOLDUSD'],nas100:['NAS100','NDXUSD','US100','USTEC','USTECH','USTECH100','USTEC100','NASDAQ100','NAS100CASH','US100CASH','UT100']});
const knownNames=MARKET_NAMES;

function matchSpec(spec, snapshot) {
  if(!spec||!marketSet.has(snapshot.market)||spec.accountId!==snapshot.accountId||spec.symbolId!==snapshot.symbolId||
      !knownNames[snapshot.market].some(n=>allowedSymbol(spec.symbolName,n))||
      !Number.isInteger(spec.digits)||spec.digits<0||spec.digits>5||
      snapshot.tickSize!==10**(-spec.digits)||snapshot.currency!=='USD'||
      ![spec.stepVolume,spec.minVolume,spec.maxVolume,spec.tickValueMicrosPerStep,spec.minProtectionTicks].every(positive)||
      spec.minVolume>spec.maxVolume||spec.shortSelling!==true&&spec.shortSelling!==false||
      spec.contractVerified!==true||spec.marketRangeVerified!==true||spec.pointDistancesVerified!==true) return false;
  return ['stepVolume','minVolume','maxVolume','tickValueMicrosPerStep','minProtectionTicks'].every(k=>spec[k]===snapshot[k]);
}

export function demoRangePayload(order,snapshot,spec,now) {
  if(snapshot?.host!==DEMO_HOST||snapshot.environment!=='demo'||snapshot.grantDemoOnly!==true||
      snapshot.tradeAuthorized!==true||snapshot.accountId!==order?.accountId||!accountKey(order.accountId)||
      snapshot.symbolId!==order.symbolId||order.revision!==REVISION||!matchSpec(spec,snapshot)||
      !Object.hasOwn(sides,order.side)||(order.side==='sell'&&!spec.shortSelling)||
      ![order.volume,order.lossTicks,order.profitTicks,order.entryReference].every(positive)||
      order.volume<spec.minVolume||order.volume>spec.maxVolume||order.volume%spec.stepVolume!==0||
      order.lossTicks<spec.minProtectionTicks||order.profitTicks<spec.minProtectionTicks||
      !fresh(snapshot.reconciledAt,now)||!fresh(snapshot.quote?.at,now)||
      !fresh(order.reconciledAt,now)||!fresh(order.latestQuoteAt,now)||
      !hasDemoConfirmationTime(order.expiresAt,now)||
      !Array.isArray(snapshot.orders)||!Array.isArray(snapshot.positions)||snapshot.orders.length||snapshot.positions.length)
    return null;
  const slippageInPoints=Math.floor(order.lossTicks/4);
  const {bid,ask}=snapshot.quote;
  if(!positive(slippageInPoints)||slippageInPoints>2147483647||![bid,ask].every(positive)||
      ask<bid||ask-bid>slippageInPoints||
      Math.abs((order.side==='buy'?ask:bid)-order.entryReference)>slippageInPoints)return null;
  const factor=10**(5-spec.digits);
  const relativeStopLoss=order.lossTicks*factor,relativeTakeProfit=order.profitTicks*factor;
  if(![relativeStopLoss,relativeTakeProfit].every(positive))return null;
  return {ctidTraderAccountId:Number(order.accountId),symbolId:order.symbolId,orderType:WIRE.marketRange,
    timeInForce:WIRE.fillOrKill,tradeSide:sides[order.side],volume:order.volume,
    baseSlippagePrice:Number((order.entryReference*snapshot.tickSize).toFixed(spec.digits)),
    slippageInPoints,relativeStopLoss,relativeTakeProfit};
}

// wire.send returns a typed envelope and must be pinned to the demo host. Activation still
// requires verified demo OAuth, real symbol economics and a production market-data producer.
export function makeDemoWireBroker({selection,wire,readSnapshot,readArm,clock}) {
  if(selection?.environment!=='demo'||!accountKey(selection.accountId)||selection.owned!==true||
      wire?.host!==DEMO_HOST||typeof clock!=='function'||typeof readArm!=='function'||!positive(selection.armedAt)||!positive(selection.riskBps)||selection.riskBps>50||
      !Number.isSafeInteger(selection.controlEpoch)||selection.controlEpoch<0)throw new Error('verified demo account required');
  let active=null,attempted=false,again=null;
  async function verified(account,market){
    if(wire.host!==DEMO_HOST||account!==selection.accountId||!marketSet.has(market))throw new Error('demo selection mismatch');
    const data=await readSnapshot({account,market,host:DEMO_HOST});
    const {snapshot,spec}=data??{};
    if(snapshot?.host!==DEMO_HOST||snapshot.environment!=='demo'||snapshot?.grantDemoOnly!==true||
      snapshot.tradeAuthorized!==true||snapshot.accountId!==account||snapshot.market!==market||!matchSpec(spec,snapshot))
      throw new Error('demo snapshot not verified');
    return {snapshot,spec};
  }
  return {
    async snapshot(account,market){
      if(attempted)throw new Error('one order per broker session');
      active=await verified(account,market);
      return active.snapshot;
    },
    // The second look at the account may start while the claim is being written; the order still waits for both.
    recheck(){if(active&&!attempted&&!again){again=verified(active.snapshot.accountId,active.snapshot.market);again.catch(()=>{});}},
    async submitProtectedMarket(order){
      if(attempted||!active||active.snapshot.accountId!==order.accountId||
          active.snapshot.symbolId!==order.symbolId||active.snapshot.reconciledAt!==order.reconciledAt||
          active.snapshot.quote?.at!==order.latestQuoteAt)throw new Error('no matching demo claim context');
      attempted=true;
      const [reread,arm]=await Promise.all([again??verified(order.accountId,active.snapshot.market),readArm()]);
      const {snapshot,spec}=reread;
      if(spec.tickValueMicrosPerStep!==active.spec.tickValueMicrosPerStep||
        snapshot.tickSize!==active.snapshot.tickSize||
        Math.min(snapshot.balanceMicros,snapshot.equityMicros)<Math.min(active.snapshot.balanceMicros,active.snapshot.equityMicros)||
        ![snapshot.balanceMicros,snapshot.equityMicros].every(positive))throw new Error('contract or account balance changed');
      if(arm?.accountId!==selection.accountId||arm.armed!==true||arm.halted!==false||
          arm.armedAt!==selection.armedAt||arm.riskBps!==selection.riskBps||arm.controlEpoch!==selection.controlEpoch||
          wire.host!==DEMO_HOST||wire.ready!==true)throw new Error('demo authorization changed');
      const p=demoRangePayload(order,snapshot,spec,clock());
      if(!p)throw new Error('unsafe demo order');
      const response=await wire.send(WIRE.newOrder,p);
      const ev=response?.payload;
      if(response?.payloadType!==WIRE.execution||readInteger(ev?.ctidTraderAccountId)!==p.ctidTraderAccountId||
          !isKind('ORDER_FILLED',3,ev?.executionType))throw new Error('full fill not confirmed');
      const id=readInteger(ev.position?.positionId);
      if(!id)throw new Error('position was not identified');
      const r=await wire.send(WIRE.reconcile,{ctidTraderAccountId:p.ctidTraderAccountId});
      if(r?.payloadType!==2125||readInteger(r.payload?.ctidTraderAccountId)!==p.ctidTraderAccountId||
          !Array.isArray(r.payload?.position)||(r.payload.order!==undefined&&!Array.isArray(r.payload.order))||
          r.payload.position.filter(q=>readInteger(q?.positionId)===id).length!==1)throw new Error('broker book not reconciled');
      const x=r.payload.position.find(q=>readInteger(q.positionId)===id),td=x.tradeData, fill=asTicks(x.price,snapshot.tickSize),
        stop=asTicks(x.stopLoss,snapshot.tickSize), target=asTicks(x.takeProfit,snapshot.tickSize);
      if(readInteger(x.positionId)!==id||readInteger(td?.symbolId)!==p.symbolId||
          readInteger(td?.volume)!==p.volume||!isKind(order.side.toUpperCase(),p.tradeSide,td?.tradeSide)||
          !fill||!stop||!target)throw new Error('position or protections not verified');
      return {host:DEMO_HOST,accountId:selection.accountId,symbolId:p.symbolId,side:order.side,
        positionId:String(id),filledVolume:p.volume,fill,stop,target,reconciled:true};
    }
  };
}
