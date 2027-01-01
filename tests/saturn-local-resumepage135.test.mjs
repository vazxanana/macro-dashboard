import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const runner=src.slice(src.indexOf(' let pageRun='),src.indexOf(' async function ask(q,'));
async function fixture(mode='pause'){
 let now=1000,first=true;
 const selection={market:'xau',frame:'1h'},log=[],calls=[];
 const state={window:{AureumPageCompanion:{execute:async a=>{
  calls.push(a.type);
  if(first){
   first=false;
   if(mode==='pause')api.stopActive();
   if(mode==='moved')selection.frame='4h';
   if(mode==='data')return 'XAU: no candles are loaded yet.';
   if(mode!=='pause')return null;
  }
  return 'confirmed';
 }}},feedback:{append(){}},element:()=>({}),stop:{},context:()=>selection,
  message:(_,text)=>log.push(text),status:{},lastTask:'',location:{href:'/pro'},moods:null,
  localOnly:{checked:false},disposed:false,identityReady:true,working:on=>state.busy=on,busy:false,
  Date:{now:()=>now},structuredClone};
 const api=runInNewContext(runner+'\n({startPageRun,stopActive,pagePauseTurn})',state);
 await api.startPageRun([{type:mode==='data'?'chartResearchReport':'configure'},{type:'generateCode',prompt:'private text'},{type:'layout'}]);
 return {calls,log,selection,advance:n=>now+=n,turn:api.pagePauseTurn,ask:async q=>{
  const answer=api.pagePauseTurn(q);assert.ok(answer,q);await answer();return log.at(-1);
 }};
}
test('remaining steps, completed steps and individual details stay read only',async()=>{
 const f=await fixture();
 const left=await f.ask('show remaining page steps');
 assert.match(left,/2\. Next.*generate code[\s\S]*3\. Waiting/);
 assert.doesNotMatch(left,/private text|1\. Confirmed/);
 assert.match(await f.ask('show completed page actions'),/1\. Confirmed/);
 assert.match(await f.ask('explain page step number two'),/2\. Next/);
 assert.match(await f.ask('what happens if I cancel?'),/leave completed changes/);
 assert.deepEqual(f.calls,['configure']);
});
test('run one step and explicitly finish the rest with no duplicates',async()=>{
 const f=await fixture();
 await f.ask('run the next page step');
 assert.deepEqual(f.calls,['configure','generateCode']);
 await f.ask('resume the page plan');
 assert.deepEqual(f.calls,['configure','generateCode','layout']);
 assert.equal(f.turn('what is left?'),null);
});
test('generic consent, questions, mixed requests and wrong numbers never retry an uncertain write',async()=>{
 const f=await fixture('missing');
 for(const q of ['continue','resume the page plan','retry page step one?','retry page step two','retry page step one then sell']){
  assert.match(await f.ask(q),/unconfirmed/);
 }
 assert.deepEqual(f.calls,['configure']);
 const old=f.turn('retry page step one');
 await f.ask('retry page step one');
 await old();
 assert.deepEqual(f.calls,['configure','configure']);
 assert.match(await f.ask('what is next?'),/2\. Next/);
});
test('unavailable chart data is distinct from an uncertain action',async()=>{
 const f=await fixture('data');
 assert.match(await f.ask('why did you pause?'),/needs chart data/);
 await f.ask('cancel the page plan');
 assert.doesNotMatch(f.log.at(-1),/unconfirmed/);
 assert.equal(f.turn('resume the page plan'),null);
});
test('cancel keeps the uncertainty warning',async()=>{
 const f=await fixture('missing');
 assert.match(await f.ask('cancel'),/unconfirmed/);
 assert.deepEqual(f.calls,['configure']);
});
test('questions do not extend the resume window',async()=>{
 const f=await fixture();
 f.advance(299000);
 assert.match(await f.ask('how much time is left?'),/0m 1s/);
 f.advance(1000);
 assert.match(await f.ask('run the next page step'),/expired/);
 assert.deepEqual(f.calls,['configure']);
});
test('an uncertain action cannot bind a retry to a different chart',async()=>{
 const f=await fixture('moved');
 assert.match(f.log.at(-1),/selection changed during this step/);
 assert.equal(f.turn('retry page step 1'),null);
});
test('previewing the next action explains its scope without disclosing the prompt',async()=>{
 const f=await fixture();
 const detail=await f.ask('what would the next page action do?');
 assert.match(detail,/2\. Next.*generate code[\s\S]*prompt stays out/);
 assert.doesNotMatch(detail,/private text|3\. Waiting/);
 assert.deepEqual(f.calls,['configure']);
});
test('a delayed confirmation cannot retry a different page selection',async()=>{
 const f=await fixture('missing');
 const queued=f.turn('retry page step one');
 f.selection.market='xag';
 await queued();
 assert.match(f.log.at(-1),/page selection changed/);
 assert.deepEqual(f.calls,['configure']);
});
