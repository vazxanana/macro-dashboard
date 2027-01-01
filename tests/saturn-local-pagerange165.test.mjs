import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const runner=src.slice(src.indexOf(' let pageRun='),src.indexOf(' async function ask(q,'));
async function fixture(failAt=0){
 let now=1000;
 const calls=[],log=[],selection={market:'xau',frame:'1h'};
 const state={window:{AureumPageCompanion:{execute:async a=>{
  calls.push(a.type);
  if(calls.length===1)api.stopActive();
  if(calls.length===failAt)return null;
  return 'confirmed';
 }}},feedback:{append(){}},element:()=>({}),stop:{},context:()=>selection,
 message:(_,text)=>log.push(text),status:{},lastTask:'',location:{href:'/pro'},moods:null,
 localOnly:{checked:false},disposed:false,identityReady:true,working:on=>state.busy=on,busy:false,
 Date:{now:()=>now},structuredClone};
 const api=runInNewContext(runner+'\n({startPageRun,stopActive,pagePauseTurn,retryPage})',state);
 await api.startPageRun([{type:'configure'},{type:'layout',count:2},{type:'generateCode',prompt:'private text'},
   {type:'note',text:'secret'},{type:'replay'}]);
 return {calls,selection,advance:n=>now+=n,button:api.retryPage,turn:api.pagePauseTurn,ask:async q=>{
  const reply=api.pagePauseTurn(q);assert.ok(reply,q);await reply();return log.at(-1);
 }};
}
test('preview a prefix, stop before a write and reject a stale repeat',async()=>{
 const p=await fixture();
 const preview=await p.ask('preview the next two page steps');
 assert.match(preview,/layout to 2 panels.*generate code.*pause before step 4/s);
 assert.doesNotMatch(preview,/secret|private text/);
 const old=p.turn('run that page range');
 await p.ask('preview page steps two through two');
 await old();
 assert.deepEqual(p.calls,['configure']);
 await p.ask('run that page range');
 assert.deepEqual(p.calls,['configure','layout']);
 await p.ask('continue the page plan and stop before saving a note');
 assert.deepEqual(p.calls,['configure','layout','generateCode']);
 assert.match(await p.ask('continue before saving a note'),/Already paused/);
});
test('reject gaps, overlaps, reversed bounds and missing stop conditions',async()=>{
 const p=await fixture();
 for(const q of ['run page steps 1 to 3','run page steps 3 to 4','run page steps 4 to 2',
   'run the next 9 page steps','continue before leaving this page','run through page step four？']){
  await p.ask(q);
  assert.deepEqual(p.calls,['configure']);
 }
 await p.ask('run through page step three');
 assert.deepEqual(p.calls,['configure','layout','generateCode']);
});
test('lost confirmation halts a range and button retries only that step',async()=>{
 const p=await fixture(2);
 await p.ask('run the next three page steps');
 assert.match(await p.ask('run page steps 2 to 4'),/unconfirmed/);
 await p.button.onclick();
 assert.deepEqual(p.calls,['configure','layout','layout']);
 assert.match(await p.ask('show remaining page steps'),/3\. Next/);
});
test('preview never renews a checkpoint or survives a chart change',async()=>{
 for(const expire of [true,false]){
  const p=await fixture();
  p.advance(299999);
  await p.ask('can you run the next two page steps?');
  if(expire)p.advance(1);else p.selection.frame='15m';
  assert.match(await p.ask('run that page range'),/expired or page selection changed/);
  assert.deepEqual(p.calls,['configure']);
 }
});
