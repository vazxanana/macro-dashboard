// Validation only. This module cannot open a socket, submit, arm or publish.
// Only a private collector may supply authenticated wire receipts here.
import {DEMO_HOST, REVISION} from './obsidian-v3-demo-guard.mjs';

const MAX_AGE=86400000;
const pos=x=>Number.isSafeInteger(x)&&x>0;
const id=x=>typeof x==='string'&&/^[1-9][0-9]{0,15}$/.test(x)&&pos(Number(x));
const key=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{43}$/.test(x);
const blocked=reason=>({state:'blocked',reason});

// 'order' is the exact intent held by the collector, 'fill' is the normalized
// makeDemoWireBroker result, 'verifiedAt' is when reconciliation completed.
export function checkProtectedDemoProof({selection,receipts,contracts,now}={}){
  if(selection?.kind!=='demo'||selection.owned!==true||!key(selection.key)||
    !id(selection.accountId)||!pos(now))return blocked('owner-demo-selection-required');
  if(!Array.isArray(receipts)||receipts.length!==2)return blocked('two-protected-fills-required');
  const markets=new Set(), symbols=new Set(), positions=new Set(), intents=new Set();
  let at=now;
  for(const receipt of receipts){
    const {order,fill,verifiedAt,market}=receipt??{};
    if(!['xau','nas100'].includes(market)||markets.has(market))return blocked('both-markets-required');
    if(order?.revision!==REVISION||order.accountId!==selection.accountId||
      receipt.key!==selection.key||!pos(order.symbolId)||!pos(order.reconciledAt)||
      typeof order.id!=='string'||order.id.length<1||order.id.length>200||
      !['buy','sell'].includes(order.side)||![order.volume,order.entryReference,order.lossTicks,order.profitTicks].every(pos)||
      !pos(verifiedAt)||verifiedAt<order.reconciledAt||verifiedAt>now||now-verifiedAt>=MAX_AGE)
      return blocked('stale-or-mismatched-intent');
    const contract=contracts?.[market];
    if(contract?.accountId!==selection.accountId||contract.contractVerified!==true||
       contract.marketRangeVerified!==true||contract.symbolId!==order.symbolId)
      return blocked('matched-market-contract-required');
    if(fill?.host!==DEMO_HOST||fill.reconciled!==true||fill.accountId!==selection.accountId||
      fill.symbolId!==order.symbolId||fill.side!==order.side||fill.filledVolume!==order.volume||
      !id(fill.positionId)||![fill.fill,fill.stop,fill.target].every(pos))
      return blocked('full-demo-reconciliation-required');
    if(symbols.has(order.symbolId)||positions.has(fill.positionId)||intents.has(order.id))
      return blocked('distinct-receipts-required');
    const sign=order.side==='buy'?1:-1;
    if(Math.abs(fill.fill-order.entryReference)>Math.floor(order.lossTicks/4)||
      fill.stop!==fill.fill-sign*order.lossTicks||fill.target!==fill.fill+sign*order.profitTicks)
      return blocked('broker-brackets-do-not-match');
    markets.add(market);symbols.add(order.symbolId);positions.add(fill.positionId);intents.add(order.id);
    at=Math.min(at,verifiedAt);
  }
  return {state:'verified',proof:{kind:'demo',revision:REVISION,key:selection.key,accountId:selection.accountId,
    fullProtectedDemoFill:true,exactBrokerReconciliation:true,verifiedMarkets:{gold:true,nasdaq:true},at}};
}
