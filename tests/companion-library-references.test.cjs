'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const H=require('../api/_hyperion');
const model='z-ai/glm-5.3:free',route='decart/fp4';
const env={SATURN_FREE_CHAT:'on',TESTER_AI_CREDIT_FENCE:'on',testeropenrouter:'synthetic-fixture'};
const endpoint={model_id:model,tag:route,provider_name:'Decart',status:0,pricing:{prompt:'0',completion:'0'},supported_parameters:['response_format']};
const prompt='Explain the alpha hypothesis in my research notes';
const fixtures={
  'companion/macro/index.json':{value:{files:[{name:'macro-alpha.md',text:'Research hypothesis alpha: only accept a signal after 3 closes.'}]}},
  'companion/owner/index.json':{value:{files:[{name:'owner-alpha.md',text:'Research hypothesis alpha: private owner-only alternate.'}]}},
};
async function plan(askedRefs,account={u:'owner'}){
  const paths=[],plans=[];
  const data=await H.plan(prompt,env,{
    saturnStrictOrigin:true,creditFence:{reserve:async()=>({state:'reserved'})},
    companionStore:{async get(path){paths.push(path);return fixtures[path];}},
    saturnFetch:async(url,options)=>{
      if(url.endsWith('/key'))return Response.json({data:{is_free_tier:true,is_management_key:false,is_provisioning_key:false,data_policy:{zdr_required:{other:true},free_model_training_disabled:true},free_model_daily_requests:{remaining:38}}});
      if(url.endsWith('/endpoints/zdr'))return Response.json({data:[{...endpoint,safety_retention:false}]});
      if(url.endsWith('/endpoints'))return Response.json({data:{id:model,endpoints:[endpoint]}});
      plans.push(JSON.parse(options.body).messages[1].content);
      return Response.json({model,provider:'Decart',usage:{cost:0},choices:[{finish_reason:'stop',message:{content:JSON.stringify({actions:[],reply:'The rule uses three closes.',libraryRefs:askedRefs})}}]});
    },
  },'',account);
  return {data,paths,plans};
}
test('general chat sends no indexed excerpts without explicit sharing consent',async()=>{
  const {data,paths,plans}=await plan([1,1]);
  assert.deepEqual(paths,[]);
  assert.equal(plans.length,1);
  assert.match(plans[0],/Explain the alpha hypothesis/);
  assert.doesNotMatch(plans[0],/macro-alpha|owner-alpha|private owner-only|only accept a signal/);
  assert.equal(data.librarySources,undefined);
  assert.equal(data.reply,'The rule uses three closes.');
});
test('invented, mixed, and malformed citations do not expose any reference',async()=>{
  for(const refs of [[2],[1,99],['1'],0,'owner-alpha.md',['https://example.invalid'],[1,1,1,1,1,1]]){
    const {data}=await plan(refs);assert.equal(data.librarySources,undefined);assert.deepEqual(data.actions,[]);
  }
  await assert.rejects(plan([1],{u:'fred'}),e=>e.status===503);
});
test('companion displays bounded source names as plain text in the saved reply',()=>{
  const sandbox={window:{}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../assets/companion-library.js'),'utf8'),sandbox);
  const {withSources}=sandbox.window.AureumCompanionLibrary;
  assert.equal(withSources('Review complete',['file one.md','file one.md','other.txt']),'Review complete\n\nLibrary references: file one.md · other.txt');
  assert.equal(withSources('Review complete',[]),'Review complete');
});
