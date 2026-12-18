'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../assets/astraea-review-evidence.js');
const {review}=require('../api/_tester-run-review.js');
const env={TESTER_AI_CREDIT_FENCE:'on',TESTER_AI_FUNDED_ROUTES:'gemini',TESTER_GEMINI_API_KEY:'fake-secret',
 TESTER_GEMINI_MODEL:'fixture',TESTER_GEMINI_PAID_MODEL:'fixture',TESTER_GEMINI_USD_PER_MTOK_IN:'1',TESTER_GEMINI_USD_PER_MTOK_OUT:'1'};
const run={n:200,trades:[{},{}],scriptFirst:true,unratedTrades:[{}],companionRun:{engine:'pine',market:'PRIVATE MARKET'},spec:{source:'PRIVATE SOURCE'},
 stats:{mean:.015,maxDD:-2.347},outSample:{n:1,mean:-2},inSample:{mean:2}};
function response(){
 const out={};
 const res={status:n=>{out.code=n;return res;},json:j=>Object.assign(out,j)};
 return {out,res};
}
test('run review projection drops raw inputs and account metadata',()=>{
 assert.deepEqual(E.fromRun(run),{engine:'pine',candles:200,rated:2,unrated:1,holdout:1,averageR:.02,drawdownR:-2.35,trainingR:2,holdoutR:-2});
 for (const x of [{...E.fromRun(run),script:'x'},{...E.fromRun(run),drawdownR:'text'},{...E.fromRun(run),holdout:10},{...E.fromRun(run),engine:'XAU'}])assert.equal(E.normalize(x),null);
});
test('AI run review verifies consent payload, required fence and bounded response',async()=>{
 const evidence=E.fromRun(run),body={action:'aiRunReview',evidence};
 let calls=0;
 const deps={creditFence:{},draftStore:{},complete:async(req,config)=>{
  calls++;assert.equal(typeof config.reserve,'function');assert.equal(req.maxTokens,256);
  assert.deepEqual(JSON.parse(req.prompt).aggregate,evidence);
  return {text:'{"checks":["missing-risk","train-holdout-gap"]}',stop:'end'};
 }};
 let {out,res}=response();
 await review({...body,prompt:'inject'},env,res,deps);assert.equal(out.code,400);
 ({out,res}=response());
 await review(body,{...env,TESTER_AI_CREDIT_FENCE:'off'},res,deps);assert.equal(out.code,503);
 assert.equal(calls,0);
 ({out,res}=response());
 await review(body,env,res,deps);
 assert.deepEqual(out,{code:200,checks:['missing-risk','train-holdout-gap']});
 ({out,res}=response());
 await review(body,env,res,{...deps,complete:async()=>({text:'{"checks":["buy","sell"]}'})});assert.equal(out.code,422);
 ({out,res}=response());
 await review(body,env,res,{...deps,complete:async()=>({text:'{"checks":["execution","execution"]}'})});assert.equal(out.code,422);
 ({out,res}=response());
 await review(body,env,res,{...deps,complete:async()=>({skipped:'budget'})});assert.equal(out.code,429);
});
