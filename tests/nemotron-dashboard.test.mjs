import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeRes} from '../cloudflare/src/adapter.mjs';
import tester from '../api/tester.js';
const key=['nvapi','synthetic_fixture_only_123'].join('-');
const headers={host:'aureumdesk.co.uk',origin:'https://aureumdesk.co.uk','content-type':'application/json'};
const body={action:'nemotronDev',developer:true,mode:'chat',key,prompt:'How should I test this?'};
const env={TESTER_AI_CREDIT_FENCE:'on'};
const model='nvidia/nemotron-3.5-lightning-30b-a3b';
function fixture(state='reserved'){
 const events=[];
 async function call({account={u:'owner'},method='POST',data=body,head=headers,settings=env}={}){
  const {res,done}=makeRes();
  await tester.handle({method,headers:head,query:method==='GET'?{dev:'nemotron'}:{},body:data},res,{
   account,store:{},env:settings,deps:{},creditFence:{async reserve(_,usd){events.push(usd);return {state};},async status(){return {callsRemaining:17};}},
   async fetch(url,options){
    events.push(url);assert.equal(options.headers.Authorization,'Bearer '+key);
    assert.equal(options.redirect,'error');
    const req=JSON.parse(options.body);assert.equal(req.model,model);
    assert.ok(!options.body.includes(key));
    const reply=req.max_tokens===1200?{actions:[],reply:'OK'}:{code:'//@version=6\nindicator("Close")\nplot(close)',explanation:'Review'};
    return Response.json({model,choices:[{finish_reason:'stop',message:{content:JSON.stringify(reply)}}]});
   }});
  return done;
 }
 return {call,events};
}
test('owner only, no-store, nonce scoped dashboard',async()=>{
 const {call,events}=fixture();
 for(const account of [null,{u:'fred'},{u:'macro'},{u:'viewer'}]){
  for(const method of ['GET','POST'])assert.equal((await call({account,method})).status,account?404:401);
 }
 const page=await call({method:'GET'}),html=await page.text();
 assert.equal(page.status,200);assert.match(page.headers.get('cache-control'),/no-store/);
 const nonce=html.match(/<script nonce="([^"]+)"/)[1];
 assert.ok(page.headers.get('content-security-policy').includes("script-src 'nonce-"+nonce+"'"));
 assert.ok(!html.includes(key));assert.doesNotMatch(html,/localStorage|sessionStorage|innerHTML|eval\(/);assert.deepEqual(events,[]);
});
test('refuse forged origin, extra fields, source, trading, missing consent, disabled and exhausted routes',async()=>{
 const {call,events}=fixture();
 for(const options of [{head:{...headers,origin:''}},{head:{...headers,origin:'https://else.invalid'}},{settings:{}},{settings:{...env,TESTER_AI:'off'}},{settings:{...env,ACADEMY_LLM_STOP:'on'}},...[
  {mode:'trade'},{developer:false},{prompt:key},{source:'private'},{account:'owner'},{url:'https://example.org'},{key:''}
 ].map(change=>({data:{...body,...change}}))])assert.ok((await call(options)).status>=400);
 assert.deepEqual(events,[]);
 const blocked=fixture('limit');assert.equal((await blocked.call()).status,429);assert.deepEqual(blocked.events,[0]);
});
test('status makes no inference and both modes reserve once with no fallback',async()=>{
 const {call,events}=fixture();
 assert.deepEqual(await (await call({data:{action:'nemotronDev',mode:'status'}})).json(),{model,callsRemaining:17});
 assert.deepEqual(await (await call()).json(),{reply:'OK'});
 assert.equal((await (await call({data:{...body,mode:'pine-indicator'}})).json()).requiresReview,true);
 assert.deepEqual(events,[0,'https://integrate.api.nvidia.com/v1/chat/completions',0,'https://integrate.api.nvidia.com/v1/chat/completions']);
});
