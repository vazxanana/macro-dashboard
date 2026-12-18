'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const H=require('../api/_hyperion');
const env={TESTER_AI:'on',TESTER_AI_PROVIDER:'gemini',TESTER_GEMINI_API_KEY:'synthetic-fixture',TESTER_GEMINI_MODEL:'synthetic-fixture'};
const prompt='Explain the alpha hypothesis in my research notes';
const fixtures={
  'companion/macro/index.json':{value:{files:[{name:'macro-alpha.md',text:'Research hypothesis alpha: only accept a signal after 3 closes.'}]}},
  'companion/owner/index.json':{value:{files:[{name:'owner-alpha.md',text:'Research hypothesis alpha: private owner-only alternate.'}]}},
};
async function plan(askedRefs,account={u:'macro'}){
  const paths=[],plans=[];
  const data=await H.plan(prompt,env,{
    draftStore:{},
    companionStore:{async get(path){paths.push(path);return fixtures[path];}},
    complete:async q=>{plans.push(q.prompt);return {available:true,text:JSON.stringify({actions:[],reply:'The rule uses three closes.',libraryRefs:askedRefs})};},
  },'',account);
  return {data,paths,plans};
}
test('model references resolve only to evidence already retrieved from the authenticated library',async()=>{
  const {data,paths,plans}=await plan([1,1]);
  assert.deepEqual(paths,['companion/macro/index.json']);
  assert.match(plans[0],/"ref":1,"file":"macro-alpha.md"/);
  assert.doesNotMatch(plans[0],/owner-alpha/);
  assert.deepEqual(data.librarySources,['macro-alpha.md']);
  assert.equal(data.reply,'The rule uses three closes.');
  assert.doesNotMatch(JSON.stringify(data),/after 3 closes/);
});
test('invented, mixed, and malformed citations do not expose any reference',async()=>{
  for(const refs of [[2],[1,99],['1'],0,'owner-alpha.md',['https://example.invalid'],[1,1,1,1,1,1]]){
    const {data}=await plan(refs);assert.equal(data.librarySources,undefined);assert.deepEqual(data.actions,[]);
  }
  const {data}=await plan([1],{u:'fred'});
  assert.equal(data.librarySources,undefined);
});
test('companion displays bounded source names as plain text in the saved reply',()=>{
  const sandbox={window:{}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../assets/companion-library.js'),'utf8'),sandbox);
  const {withSources}=sandbox.window.AureumCompanionLibrary;
  assert.equal(withSources('Review complete',['file one.md','file one.md','other.txt']),'Review complete\n\nLibrary references: file one.md · other.txt');
  assert.equal(withSources('Review complete',[]),'Review complete');
});
