'use strict';
const fs=require('node:fs'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');
const page=fs.readFileSync(require.resolve('../tester.html'),'utf8');
const transport=page.slice(page.indexOf('  function aiTransportError('),page.indexOf('  function paintAIUsage()'));
const request={action:'aiCode',operation:'generate'};
const json=(status,value)=>({ok:status>=200&&status<300,status,json:async()=>value});
const unreadable=status=>({ok:status===200,status,json:async()=>{throw new SyntaxError('fixture raw gateway body');}});
function fixture(replies){
 let calls=0,refreshes=0;
 const box={fetch:async()=>{const reply=replies[calls++];if(reply instanceof Error)throw reply;return reply;},refreshAIUsage:()=>{refreshes++;}};
 vm.runInNewContext(transport,box);
 return {api:box.api,counts:()=>[calls,refreshes]};
}
test('AI transport identifies gateway, connection and invalid envelope without leaking raw details or retrying',async()=>{
 const f=fixture([unreadable(504),json(502,{error:'fixture private upstream details'}),new Error('fixture transport URL'),unreadable(200),json(200,null),json(200,{})]);
 for(const [status,word] of [[504,'gateway timed out'],[502,'gateway interrupted'],[0,'browser lost'],[200,'empty or unreadable'],[200,'empty or unreadable'],[200,'empty or unreadable']]){
  await assert.rejects(f.api(request),e=>e.status===status&&e.message.includes(word)&&/provider outcome is unknown.*No draft was applied.*no automatic retry/i.test(e.message)&&!e.message.includes('fixture'));
 }
 assert.deepEqual(f.counts(),[6,6]);
});
test('structured app/provider errors remain distinct and an explicit next request recovers',async()=>{
 const ok={code:'fixture',requiresReview:true}, f=fixture([json(503,{error:'The AI provider did not respond before the timeout.'}),json(503,{error:'A configured AI provider could not find the endpoint or model.'}),json(200,ok)]);
 await assert.rejects(f.api(request),/AI provider did not respond before the timeout/);
 await assert.rejects(f.api(request),/could not find the endpoint or model/);
 assert.equal(await f.api(request),ok);
 assert.deepEqual(f.counts(),[3,3]);
});
test('non-AI saved-list actions retain their existing error handling',async()=>{
 const f=fixture([json(409,{error:'saved conflict'})]);
 await assert.rejects(f.api({action:'save'}),e=>e.status===409&&e.message==='saved conflict');
 assert.deepEqual(f.counts(),[1,0]);
});
