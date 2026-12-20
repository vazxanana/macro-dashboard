'use strict';
// Read-only projection of the SAME shared ledger and limits used by Astraea.
// Never query providers, return credentials or change a budget.
const LLM=require('./_academy-llm.js');
const {testerStore}=require('./_tester-ledger.js');
const {primaryConfigurations}=require('./_tester-providers.js');
const {enabled:meteredEnabled}=require('./_tester-draft.js');
async function usage(env,deps={}){
 const now=deps.now?deps.now():Date.now(), date=new Date(now);
 const dailyReset=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate()+1)).toISOString();
 const monthlyReset=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,1)).toISOString();
 const base={scope:'shared-astraea-server',estimated:true,asOf:date.toISOString(),dailyReset,monthlyReset};
 const route=primaryConfigurations(env,deps.verifiedQuotaAccount)[0];
 if(!route)return {...base,state:'disabled'};
 const config=LLM.config(route);
 if(config.stop||LLM.unavailable(config)||(!config.quota&&!meteredEnabled(route)))return {...base,state:'disabled'};
 const local={...route};
 for(const k of ['DAILY_USD','MONTHLY_USD','MAX_CALLS_DAY']){
  const cap=Number(route['TESTER_AI_'+k]), global=Number(route['ACADEMY_LLM_'+k]??cap);
  if(!Number.isFinite(cap)||cap<=0||!Number.isFinite(global)||global<=0||(k==='MAX_CALLS_DAY'&&!Number.isInteger(cap)))return {...base,state:'unavailable'};
  local['ACADEMY_LLM_'+k]=String(Math.min(cap,global));
 }
 const s=await LLM.status({env:local,store:testerStore(env,deps),now:()=>now});
 const safe=(used,limit)=>({used:Math.max(0,Number(used)||0),limit,remaining:Math.max(0,limit-(Number(used)||0))});
 const daily=safe(s.today.usd,s.budgets.dailyUsd), monthly=safe(s.month.usd,s.budgets.monthlyUsd), lifetime=safe(s.total.usd,s.budgets.hardUsd), calls=safe(s.calls.today,s.calls.maxPerDay);
 const ratio=b=>b.limit>0?Math.max(0,Math.min(1,b.remaining/b.limit)):0;
 const sharedFence=env.TESTER_AI_CREDIT_FENCE==='on' ? await deps.creditFence?.status(route) || {state:'unavailable'} : null;
 if(sharedFence?.state==='unavailable')return {...base,state:'unavailable',sharedFence};
 const fenceLeft=sharedFence?Math.min(sharedFence.dailyReservedUsdLeft,sharedFence.monthlyReservedUsdLeft,sharedFence.lifetimeReservedUsdLeft):null;
 const blocked=sharedFence?.state==='limit'||(sharedFence&&fenceLeft<=0)||s.budgets.stop||calls.remaining<=0||[daily,monthly,lifetime].some(b=>b.remaining<=0);
 const legacyPercent=Math.floor(100*Math.min(ratio(daily),ratio(monthly),ratio(lifetime),ratio(calls)));
 const sharedPercent=sharedFence?sharedFence.combinedPercent:100;
 const percent=blocked?0:Math.min(legacyPercent,sharedPercent);
 return {...base,state:blocked?'exhausted':'ready',percent,daily,monthly,lifetime,calls,...(sharedFence?{sharedFence}:{}),batteryBasis:'tightest-local-limit'};
}
module.exports={usage};
