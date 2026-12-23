'use strict';
const LLM=require('./_academy-llm.js');
const {testerStore}=require('./_tester-ledger.js');
const {primaryConfigurations,ownerLightning}=require('./_tester-providers.js');
const {codeLimits}=require('./_tester-code.js');
const {completeRouted}=require('./_tester-routing.js');

const stop=(message,status=503)=>Object.assign(Error(message+' Local commands remain available.'),{status});

// alone: the current message by itself, for the backup, which may keep what it receives and so never gets the conversation
async function complete({prompt,system,alone},env,deps,account){
 const privateChat=deps.privateChat===true&&['macro','fred'].includes(account?.u)&&env.TESTER_AI_PRIVATE_FREE==='openrouter';
 if((account?.u!=='owner'&&!privateChat)||deps.saturnStrictOrigin!==true||env.SATURN_FREE_CHAT!=='on')
  throw stop('Hosted companion chat is unavailable.');
 if(env.TESTER_AI_CREDIT_FENCE!=='on'||typeof deps.creditFence?.reserve!=='function')
  throw stop('The shared Astraea AI allowance is unavailable.');

 // Use exactly the same server-selected site model and credential as a fresh
 // default Astraea code draft. Personal slots are never automatically selected.
 // No metered fallback when the existing no-charge configuration is absent.
 const lightning=ownerLightning(env,account);
 const route=primaryConfigurations(env,account)[0];
 if(!route||!(lightning?LLM.config(route).paid:LLM.config(route).quota))
  throw stop('Astraea’s selected AI route is not configured.');
 const limits=codeLimits(route);
 if(!limits)throw stop('Astraea’s shared AI route is unavailable.');
 let answer;
 try {
  answer=await completeRouted([route],{prompt,system,maxTokens:1200,cap:'feature',long:true,noCache:true},
   {store:testerStore(env,deps),creditFence:deps.creditFence,complete:LLM.complete,fetch:deps.fetch},limits);
 }catch{throw stop('Saturn could not reach Astraea’s shared AI route.');}
 if(answer?.skipped==='budget')throw stop('Astraea’s shared AI allowance is full.',429);
 if(!lightning&&answer?.status===429&&answer.quotaRateLimit==='upstream-capacity'&&!privateChat&&env.SATURN_FLINT_BACKUP!=='off')
  return require('./_saturn-flint-backup.js').complete({prompt:alone||prompt},env,deps);
 if(answer?.status===429)throw stop('Astraea’s shared model is rate limited.',429);
 if(answer?.guardUnavailable)throw stop('The shared Astraea AI allowance is unavailable.');
 if(answer?.error||answer?.stop!=='end'||typeof answer.text!=='string'||!answer.text.trim()||answer.text.length>10000||answer.text.includes(LLM.config(route).key))
  throw stop('Astraea’s shared model did not return a usable reply.');
 return {text:answer.text};
}
module.exports={complete};
