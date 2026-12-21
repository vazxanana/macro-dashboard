'use strict';
// Local terminal only. No HTTP listener, application credentials or persisted sessions.
const {saturnSystem,decodeSaturn}=require('../api/_hyperion.js');
const {buildDraftPrompt,decodeDraft}=require('../api/_tester-code-draft.js');
const {stripVTControlCharacters}=require('node:util');
const {routes}=require('../api/_hosted-ai-policy.js');
const endpoint=routes.find(([id])=>id==='nvidia')[4];
const model='nvidia/nemotron-3.5-lightning-30b-a3b';
const fail=message=>{throw new Error(message);};
function session(key,transport=globalThis.fetch){
 if(typeof key!=='string'||!/^nvapi-[a-zA-Z0-9_-]{20,}$/.test(key))fail('A developer key is required.');
 let left=20,busy=false;
 return async function ask(mode,prompt){
  if(process.env.NODE_ENV==='production'||process.env.ACADEMY_LLM_STOP==='on'||process.env.TESTER_AI==='off')
   fail('Development inference is disabled.');
  if(busy||left===0)fail('Session busy or limit reached.');
  if(typeof prompt!=='string'||!prompt.trim()||prompt.length>2000||/nvapi-/i.test(prompt))fail('Use 1–2000 characters without credentials.');
  const chat=mode==='chat';
  if(!chat&&!/^(pine|python)-(indicator|strategy)$/.test(mode))fail('Unsupported draft mode.');
  const [language,kind]=mode.split('-');
  const {groundedSystem,input}=chat?{groundedSystem:saturnSystem()+'\nDevelopment chat only. Answer in reply and always set actions to [].',input:prompt.trim()}:
   buildDraftPrompt({operation:'generate',language,kind,prompt});
  // This terminal offers conversation and review-only drafts. No action dispatch.
  const properties=chat?{actions:{type:'array',items:{type:'string'},maxItems:0},reply:{type:'string'}}:
   {code:{type:'string'},explanation:{type:'string'}};
  const schema={type:'object',properties,required:Object.keys(properties),additionalProperties:false};
  const body={model,response_format:{type:'json_schema',json_schema:{name:'development',strict:true,schema}},stream:false,temperature:0,max_tokens:chat?1200:4000,
   chat_template_kwargs:{enable_thinking:false},messages:[{role:'system',content:groundedSystem},{role:'user',content:input}]};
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
   return {code:draft.candidate,explanation:draft.explanation,requiresReview:true,remaining:left};
  }finally{busy=false;}
 };
}
async function main(){
 const {stdin,stdout}=process;
 if(!stdin.isTTY||!stdout.isTTY)fail('Use a private terminal.');
 const {Writable}=require('node:stream');
 const {createInterface}=require('node:readline/promises');
 let hidden=true;
 const output=new Writable({write(chunk,encoding,done){if(!hidden)stdout.write(chunk);done();}});
 const rl=createInterface({input:stdin,output,terminal:true,historySize:0});
 try{
  stdout.write('NVIDIA free Developer key (hidden, testing only) > ');
  const ask=session((await rl.question('')).trim());
  hidden=false;stdout.write('\n');
  if(process.argv[2]==='--smoke'){
   const chat=await ask('chat','In one sentence, what is an out-of-sample test? Use no actions.');
   if(!chat.reply)fail('Unexpected chat response.');
   console.log('Saturn chat passed.');
   const pine=await ask('pine-indicator','Create a Pine v6 indicator that plots close.');
   if(!pine.code.includes('indicator(')||!pine.code.includes('plot('))fail('Unexpected Pine draft.');
   console.log('Astraea Pine draft passed. No code executed.');
   const python=await ask('python-strategy','Return a Python strategy that stays flat on all bars.');
   if(!/def signals\s*\(/.test(python.code))fail('Unexpected Python draft.');
   console.log('Astraea Python draft passed. No code executed.');
   return;
  }
  console.log('Saturn chat by default. Prefix drafts with /pine-indicator, /pine-strategy, /python-indicator or /python-strategy. /exit closes the session.\nEach request sends the current prompt to NVIDIA. No private or trading data please.');
  for(;;){
   const line=(await rl.question('You > ')).trim();
   if(line==='/exit')break;
   if(!line)continue;
   const [mode,...parts]=line.split(' ');
   try{
    const result=await (line.startsWith('/')?ask(mode.slice(1),parts.join(' ')):ask('chat',line));
    console.log(stripVTControlCharacters(result.code?result.code+'\n'+result.explanation:
     result.reply));
    if(!result.remaining)break;
   }catch(e){console.log(stripVTControlCharacters(e.message));}
  }
 }finally{rl.close();}
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={session};
