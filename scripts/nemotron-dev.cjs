'use strict';
// Local terminal only. No HTTP listener, application credentials or persisted sessions.
const {prototypeSession}=require('../api/_nemotron-prototype.js');
const {stripVTControlCharacters}=require('node:util');
const fail=message=>{throw new Error(message);};
function session(key,transport){
 const ask=prototypeSession(key,transport);
 return async (mode,prompt)=>{
  if(process.env.NODE_ENV==='production')fail('Development inference is disabled.');
  return ask(mode,prompt);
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
