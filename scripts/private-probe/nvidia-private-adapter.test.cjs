'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const {buildDraftPrompt}=require('../../api/_tester-code-draft.js');
const {smoke}=require('./nvidia-private-adapter.cjs');
const key='not-a-real-key';
const endpoint='https://integrate.api.nvidia.com/v1/chat/completions';
const pine='//@version=6\nindicator("Close Probe")\nplot(close)';
const fence=(label,value)=>'`'.repeat(3)+label+'\n'+value+'\n'+'`'.repeat(3);
const draft=code=>JSON.stringify({code,explanation:'Synthetic close indicator.'});
const completion=(content,finish_reason='stop')=>Response.json({choices:[{message:{content},finish_reason}]});

test('sends exactly one bounded synthetic request matching the canonical Astraea system and task',async()=>{
 const expected=buildDraftPrompt({operation:'generate',language:'pine',kind:'indicator',
  prompt:'Write a tiny Pine v6 indicator that plots close as its only series. Use exactly a version directive, an indicator declaration with a short title, and plot(close).'});
 let calls=0;
 const result=await smoke(key,async(target,init)=>{
  calls++;
  assert.equal(target,endpoint);
  assert.equal(init.method,'POST');
  assert.equal(init.redirect,'manual');
  assert.equal(new Headers(init.headers).get('authorization'),'Bearer '+key);
  assert.deepEqual(JSON.parse(init.body),{
   model:'nvidia/nemotron-3.5-lightning-30b-a3b',max_tokens:144,chat_template_kwargs:{enable_thinking:false},
   messages:[{role:'system',content:expected.groundedSystem},{role:'user',content:expected.input}],
  });
  assert.equal(init.signal.aborted,false);
  return completion(draft(pine));
 });
 assert.equal(calls,1);
 assert.deepEqual(result,{http_status:200,valid_completion:true,classification:'validated'});
});

test('accepts canonical JSON and safe title/whole-fence variations without executing Pine',async()=>{
 const equivalent=pine.replace('"Close Probe"','title = "Other close"');
 for(const response of [
  completion(draft(fence('pine',pine))),
  completion(fence('json',draft(equivalent))),
  Response.json({choices:[{message:{content:[{text:draft(pine)}]}}]}),
 ]){
  assert.deepEqual(await smoke(key,async()=>response),{http_status:200,valid_completion:true,classification:'validated'});
 }
});

test('classifies failures with fixed enum only and never replays the request',async()=>{
 for(const [status,classification,response] of [
  [200,'truncated',completion(draft(pine),'length')],
  [200,'refused',completion(draft(pine),'content_filter')],
  [200,'stopped',completion(draft(pine),'tool_calls')],
  [200,'empty',completion('')],
  [200,'invalid_draft',completion(pine)],
  [200,'invalid_draft',completion(JSON.stringify({code:pine,explanation:'ok',extra:true}))],
  [200,'unexpected_pine',completion(draft(pine+'\nplot(open)'))],
  [200,'unexpected_pine',completion(draft(pine.replace('plot(close)','plot(open)')))],
  [200,'unreadable',new Response('<html>upstream secret marker</html>',{status:200})],
  [429,'http_error',Response.json({error:'upstream secret marker'},{status:429})],
  [302,'http_error',Response.redirect(endpoint)],
  [null,'transport_error',null],
 ]){
  let calls=0;
  const result=await smoke(key,async()=>{calls++;if(!response)throw Error('upstream secret marker');return response;});
  assert.deepEqual(result,{http_status:status,valid_completion:false,classification});
  assert.equal(calls,1);
 }
});

test('cancellation aborts the single request; missing key and pre-cancel send nothing',async()=>{
 const controller=new AbortController();
 let calls=0;
 const probe=smoke(key,async(_,{signal})=>{
  calls++;return new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
 },controller.signal);
 controller.abort();
 const failure={http_status:null,valid_completion:false,classification:'not_sent'};
 assert.deepEqual(await probe,{...failure,classification:'interrupted'});
 assert.deepEqual(await smoke(key,()=>{calls++;},controller.signal),failure);
 assert.deepEqual(await smoke('',()=>{calls++;}),failure);
 assert.equal(calls,1);
});
