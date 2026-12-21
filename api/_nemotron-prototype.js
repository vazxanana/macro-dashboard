'use strict';
const {saturnSystem,decodeSaturn}=require('./_hyperion.js');
const {buildDraftPrompt,decodeDraft}=require('./_tester-code-draft.js');
const {routes}=require('./_hosted-ai-policy.js');
const endpoint=routes.find(([id])=>id==='nvidia')[4];
const model='nvidia/nemotron-3.5-lightning-30b-a3b';
const fail=message=>{throw new Error(message);};
function prototypeSession(key,transport=globalThis.fetch){
 if(typeof key!=='string'||!/^nvapi-[a-zA-Z0-9_-]{20,}$/.test(key))fail('A developer key is required.');
 let left=20,busy=false;
 return async function ask(mode,prompt){
  if(process.env.ACADEMY_LLM_STOP==='on'||process.env.TESTER_AI==='off')
   fail('Development inference is disabled.');
  if(busy||left===0)fail('Session busy or limit reached.');
  if(typeof prompt!=='string'||!prompt.trim()||prompt.length>2000||/nvapi-/i.test(prompt))fail('Use 1–2000 characters without credentials.');
  const chat=mode==='chat';
  if(typeof mode!=='string'||(!chat&&!/^(pine|python)-(indicator|strategy)$/.test(mode)))fail('Unsupported draft mode.');
  const [language,kind]=mode.split('-');
  const {groundedSystem,input}=chat?{groundedSystem:saturnSystem()+'\nDevelopment chat only. Answer in reply and always set actions to [].',input:prompt.trim()}:
   buildDraftPrompt({operation:'generate',language,kind,prompt});
  const contract=chat?'':language==='pine'?' Start with //@version=6 on its own line, followed by the requested '+kind+' declaration.':
   kind==='strategy'?' Define def signals(bars): and return an actual list, one result per bar. Never use yield.':' Define def indicator(bars): and return the requested dictionary. Never use yield.';
  // This terminal offers conversation and review-only drafts. No action dispatch.
  const properties=chat?{actions:{type:'array',items:{type:'string'},maxItems:0},reply:{type:'string'}}:
   {code:{type:'string'},explanation:{type:'string'}};
  const schema={type:'object',properties,required:Object.keys(properties),additionalProperties:false};
  const body={model,response_format:{type:'json_schema',json_schema:{name:'development',strict:true,schema}},stream:false,temperature:0,max_tokens:chat?1200:4000,
   chat_template_kwargs:{enable_thinking:false},messages:[{role:'system',content:groundedSystem+contract},{role:'user',content:input}]};
  busy=true;left--;
  try{
   let data;
   try{
    const response=await transport(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(60000),
     headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(body)});
    if(!response.ok)fail('Request rejected.');
    data=await response.json();
   }catch{fail('NVIDIA request failed. Check developer access, quota and network. No retry.');}
   const choice=data?.choices?.[0],text=choice?.message?.content;
   if(data?.model!==model||choice?.finish_reason!=='stop'||typeof text!=='string'||text.length>40000||text.includes(key))
    fail('Unexpected or incomplete NVIDIA response.');
   if(chat){
    const result=decodeSaturn(text);
    if(result.source!=='ai'||result.actions.length||result.reply.includes(key))fail('Invalid Saturn response.');
    return {reply:result.reply,remaining:left};
   }
   const draft=decodeDraft(text,'generate');
   if(!draft.ok||draft.candidate.includes(key)||draft.explanation.includes(key))fail('Invalid Astraea draft.');
   // Structural checks only. Never run a generated draft on the server.
   const src=draft.candidate.trim();
   if(language==='pine'){
    const declaration=kind==='indicator'?/^\s*indicator\s*\(/m:/^\s*strategy\s*\(/m;
    if(!/^\/\/@version=6[ \t]*\r?\n/.test(src)||!declaration.test(src))fail('Expected a Pine v6 declaration.');
   }else{
    const entry=kind==='strategy'?/^def signals\s*\(\s*bars\s*\)/m:/^def indicator\s*\(\s*bars\s*\)/m;
    if(!entry.test(src)||! /\breturn\b/.test(src)||/\byield\b/.test(src.replace(/#.*/g,'')))fail('Expected an Astraea Python return value.');
   }
   return {code:draft.candidate,explanation:draft.explanation,requiresReview:true,remaining:left};
  }finally{busy=false;}
 };
}
module.exports={prototypeSession,model};
