'use strict';
// Read-only projection of the SAME shared ledger and limits used by Astraea.
// Never query providers, return credentials or change a budget.
const LLM=require('./_academy-llm.js');
const {testerStore}=require('./_tester-ledger.js');
const {enabled,testerConfig}=require('./_tester-draft.js');
const {configurations}=require('./_tester-providers.js');
async function usage(env,deps={}){
 const now=deps.now?deps.now():Date.now(), date=new Date(now);
 const dailyReset=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate()+1)).toISOString();
 const monthlyReset=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,1)).toISOString();
 const base={scope:'shared-astraea-server',estimated:true,asOf:date.toISOString(),dailyReset,monthlyReset};
 if(!enabled(env))return {...base,state:'disabled'};
 const route=testerConfig(env), local={...route};
 for(const k of ['DAILY_USD','MONTHLY_USD','MAX_CALLS_DAY']){
  const cap=Number(route['TESTER_AI_'+k]), global=Number(route['ACADEMY_LLM_'+k]??cap);
  if(!Number.isFinite(cap)||cap<=0||!Number.isFinite(global)||global<=0||(k==='MAX_CALLS_DAY'&&!Number.isInteger(cap)))return {...base,state:'unavailable'};
  local['ACADEMY_LLM_'+k]=String(Math.min(cap,global));
 }
 const s=await LLM.status({env:local,store:testerStore(env,deps),now:()=>now});
 const safe=(used,limit)=>({used:Math.max(0,Number(used)||0),limit,remaining:Math.max(0,limit-(Number(used)||0))});
 const daily=safe(s.today.usd,s.budgets.dailyUsd), monthly=safe(s.month.usd,s.budgets.monthlyUsd), lifetime=safe(s.total.usd,s.budgets.hardUsd), calls=safe(s.calls.today,s.calls.maxPerDay);
 const ratio=b=>b.limit>0?Math.max(0,Math.min(1,b.remaining/b.limit)):0;
 // A zero-priced first route doesn't require positive dollars for a request.
 // Keep all paid spend limits visible, but display the local request capacity
 // as the battery when the free route is usable. Provider quotas aren't known.
 const primary=configurations(env)[0];
 const freePrimary=!!primary&&Number(primary.ACADEMY_LLM_USD_PER_MTOK_IN)===0&&Number(primary.ACADEMY_LLM_USD_PER_MTOK_OUT)===0;
 const overMoney=[daily,monthly,lifetime].some(b=>b.used>b.limit+1e-12);
 const sharedFence=env.TESTER_AI_CREDIT_FENCE==='on' ? await deps.creditFence?.status(route) || {state:'unavailable'} : null;
 if(sharedFence?.state==='unavailable')return {...base,state:'unavailable',sharedFence};
 const fenceLeft=sharedFence?Math.min(sharedFence.dailyReservedUsdLeft,sharedFence.monthlyReservedUsdLeft,sharedFence.lifetimeReservedUsdLeft):null;
 const blocked=sharedFence?.state==='limit'||(sharedFence&&!freePrimary&&fenceLeft<=0)||s.budgets.stop||calls.remaining<=0||(freePrimary?overMoney:[daily,monthly,lifetime].some(b=>b.remaining<=0));
 const legacyPercent=Math.floor(100*(freePrimary?ratio(calls):Math.min(ratio(daily),ratio(monthly),ratio(lifetime),ratio(calls))));
 const sharedPercent=sharedFence?(freePrimary?sharedFence.callPercent:sharedFence.combinedPercent):100;
 const percent=blocked?0:Math.min(legacyPercent,sharedPercent);
 return {...base,state:blocked?'exhausted':'ready',percent,daily,monthly,lifetime,calls,...(sharedFence?{sharedFence}:{}),batteryBasis:freePrimary?'local-requests':'tightest-local-limit'};
}
module.exports={usage};
