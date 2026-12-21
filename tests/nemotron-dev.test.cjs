'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {session}=require('../scripts/nemotron-dev.cjs');
const key=['nvapi','synthetic_fixture_only_123'].join('-');
const model='nvidia/nemotron-3.5-lightning-30b-a3b';
const answer=(data,finish_reason='stop',id=model)=>Response.json({model:id,choices:[{finish_reason,message:{content:JSON.stringify(data)}}]});
test('development uses the pinned model, isolates requests and validates both draft languages',async()=>{
 const calls=[];
 const ask=session(key,async(url,opts)=>{
  assert.equal(url,'https://integrate.api.nvidia.com/v1/chat/completions');
  assert.equal(opts.headers.Authorization,'Bearer '+key);
  assert.equal(opts.redirect,'error');
  const b=JSON.parse(opts.body);
  assert.equal(b.model,model);assert.equal(b.messages.length,2);
  assert.equal(b.chat_template_kwargs.enable_thinking,false);
  assert.equal(b.response_format.type,'json_schema');
  assert.ok(!opts.body.includes(key));
  calls.push(b.messages[1].content);
  return calls.length===1?answer({reply:'Example',actions:[]}):answer({code:calls.length===2?'//@version=6\nindicator("Test")\nplot(close)':'def signals(bars): return [0]*len(bars)',explanation:'Draft'});
 });
 assert.equal((await ask('chat','first prompt')).reply,'Example');
 for(const mode of ['pine-indicator','python-strategy']){
  const result=await ask(mode,'new request');
  assert.equal(result.requiresReview,true);
  assert.deepEqual(JSON.parse(calls.at(-1)),{operation:'generate',language:mode.split('-')[0],kind:mode.split('-')[1],prompt:'new request'});
 }
});
test('development rejects trading, credentials, production and kill switches before transport',async()=>{
 let calls=0;
 const ask=session(key,async()=>{calls++;});
 for(const args of [['order','buy'],['chat',key],['chat',' '],['chat','a'.repeat(2001)]])await assert.rejects(ask(...args));
 for(const [name,value] of [['NODE_ENV','production'],['TESTER_AI','off'],['ACADEMY_LLM_STOP','on']]){
  const old=process.env[name];
  try{process.env[name]=value;await assert.rejects(ask('chat','test'),/disabled/);}
  finally{if(old===undefined)delete process.env[name];else process.env[name]=old;}
 }
 assert.equal(calls,0);
});
test('malformed, truncated, mismatched, sensitive and actionable responses fail closed',async()=>{
 const ok={reply:'Hi',actions:[]};
 for(const response of [answer({}),answer(ok,'length'),answer(ok,'stop','other'),answer({...ok,reply:key}),answer({...ok,actions:[{type:'backtest'}]}),new Response(key,{status:429})]){
  let calls=0;
  await assert.rejects(session(key,async()=>{calls++;return response;})('chat','test'),e=>!e.message.includes(key));
  assert.equal(calls,1);
 }
});
test('a failed request counts toward the 20 request session cap, without retries',async()=>{
 let calls=0;
 const ask=session(key,async()=>{calls++;throw Error('offline');});
 for(let i=0;i<20;i++)await assert.rejects(ask('chat','test'),/No retry/);
 await assert.rejects(ask('chat','test'),/limit reached/);
 assert.equal(calls,20);
});

test('development rejects headerless Pine and generator strategies',async()=>{
 for(const [mode,code] of [['pine-indicator','indicator("Close")\nplot(close)'],['python-strategy','def signals(bars):\n    yield 0']]){
  await assert.rejects(session(key,async()=>answer({code,explanation:'Draft'}))(mode,'test'),/Expected/);
 }
});
