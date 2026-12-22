// An order-free preview of how closed-candle evidence fits demo symbol rules.
// No socket, order payload, credentials, arm state or write APIs are used.
import {DEMO_HOST} from './obsidian-v3-demo-guard.mjs';
import {compareLegacyEntry} from './obsidian-v3-legacy-shadow.mjs';

const names={gold:'xau',nasdaq:'nas100'};
const pos=x=>Number.isSafeInteger(x)&&x>0;
const id=x=>typeof x==='string'&&/^[1-9][0-9]{0,15}$/.test(x)&&pos(Number(x));
const fresh=(observed,now)=>pos(observed)&&pos(now)&&observed<=now&&now-observed<=2000;
const block=reason=>({state:'skip',reason,ordersSent:0});

export function reviewClosedDemoCandidate({selection,candidate,contract,snapshot,now}={}){
  if(selection?.kind!=='demo'||selection.owned!==true||!id(selection.accountId)||
     typeof selection.key!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(selection.key)||
     snapshot?.accountId!==selection.accountId||snapshot.environment!=='demo'||snapshot.grantDemoOnly!==true||
     snapshot.host!==DEMO_HOST||snapshot.tradeAuthorized!==true||snapshot.currency!=='USD')
    return block('owner-demo-snapshot-required');
  if(!fresh(snapshot.reconciledAt,now)||!Array.isArray(snapshot.orders)||snapshot.orders.length||
     !Array.isArray(snapshot.positions)||snapshot.positions.length)return block('fresh-flat-account-required');
  const label=candidate?.market;
  if(!Object.hasOwn(names,label)||snapshot.market!==names[label]||
     contract?.accountId!==selection.accountId||contract.contractVerified!==true||contract.pointDistancesVerified!==true||
     !pos(snapshot.symbolId)||contract.symbolId!==snapshot.symbolId||
     !Number.isInteger(contract.digits)||contract.digits<0||contract.digits>5||
     snapshot.tickSize!==10**(-contract.digits)||candidate.tickSize!==snapshot.tickSize||
     !pos(contract.minProtectionTicks)||snapshot.minProtectionTicks!==contract.minProtectionTicks||
     (candidate.side==='sell'&&contract.shortSelling!==true))
    return block('verified-market-contract-required');
  const {bid,ask,at}=snapshot.quote??{};
  const result=compareLegacyEntry({candidate,quote:{market:label,bid,ask,at},now});
  if(result.state!=='paper-comparison')return result;
  const {entry,stop,takeProfit}=result.paper;
  const loss=Math.abs(entry-stop),profit=Math.abs(entry-takeProfit);
  const spread=ask-bid, limit=Math.floor(loss/4);
  if(!pos(limit)||limit>2147483647||spread>limit)return block('spread-exceeds-order-bound');
  const sign=candidate.side==='buy'?1:-1, exitQuote=sign===1?bid:ask;
  // Require distance measured from the side that would close the position.
  // Never claim that these checks establish actual fill-or-kill support.
  if(loss<contract.minProtectionTicks||profit<contract.minProtectionTicks||
     sign*(exitQuote-stop)<contract.minProtectionTicks||
     sign*(takeProfit-exitQuote)<contract.minProtectionTicks)return block('broker-stop-distance-too-small');
  return {state:'paper-compatible',market:label,brokerFillVerified:false,ordersSent:0};
}
