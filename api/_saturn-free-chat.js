'use strict';
const LLM=require('./_academy-llm.js');
const {testerStore}=require('./_tester-ledger.js');
const {primaryConfigurations,ownerLightning}=require('./_tester-providers.js');
const {codeLimits}=require('./_tester-code.js');
const {completeRouted}=require('./_tester-routing.js');
const FREE=require('./_free-ai.js');

const stop=(message,status=503)=>Object.assign(Error(message+' Local commands remain available.'),{status});

// alone: the current message by itself, for the backup, which may keep what it receives and so never gets the conversation
// check(text): throws, or answers { ok: false }, when the reply cannot be used: the next free service is then asked once
async function complete({prompt,system,alone,check,maxTokens=1200},env,deps,account){
 const privateChat=deps.privateChat===true&&['macro','fred'].includes(account?.u)&&env.TESTER_AI_PRIVATE_FREE==='openrouter';
 // a member with the owner's "AI companion" switch: the free lane only, and only the current message (25 Dec 2026)
 const member=!['owner','fred','macro'].includes(account?.u)&&account?.perms?.ai===true&&deps.privateChat===true;
 if((account?.u!=='owner'&&!privateChat&&!member)||deps.saturnStrictOrigin!==true||env.SATURN_FREE_CHAT!=='on')
  throw stop('Hosted companion chat is unavailable.');
 // The free lane first (24 Dec 2026): quick, counted before it is sent, and its services neither keep nor train on the text, so the
 // owner's conversation may go with it. An owner who picked the metered route on purpose gets that one only.
 if(!ownerLightning(env,account)&&env.TESTER_AI!=='off'){
  const a=await FREE.ask({system,prompt,maxTokens,json:true,brisk:true,check},deps.freeAi||deps.freeDb?{...deps,env}:{env,fetch:deps.fetch});
  if(a.text&&a.text.length<=10000)return {text:a.text};
 }
 if(member)throw stop('The free AI is resting just now.');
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
