import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
// Run the companion's actual planner dispatch and button handlers without a browser.
const runner=source.slice(source.indexOf(' let pageRun='),source.indexOf(' async function ask(q,'));
const dispatch=source.slice(source.indexOf("   if(p.actions.some(a=>a?.type==='runChartBacktest')"),source.indexOf('   let unsupported=[];'));
const steps=[{type:'select'},{type:'filter',value:3},{type:'show'}];
const page={type:'page',route:'/markets'};
function fixture(execute){
 const calls=[],messages=[],visits=[],controls=[],selection={market:'xau',frame:'1h'};
 const w={
  window:{AureumPageCompanion:{execute:a=>{calls.push(a.type);return execute(a,calls.length);}}},
  feedback:{append:(...buttons)=>controls.push(...buttons)},element:()=>({}),
  context:()=>selection,message:(_,text)=>messages.push(text),status:{},lastTask:'',
  location:{href:'https://example.test/pro',assign:path=>visits.push(path)},
  destinations:new Set(['/markets']),linkAllows:()=>w.allowed,allowed:true,vault:null,
  localOnly:{checked:false},disposed:false,identityReady:true,working:on=>{w.busy=on},
  duringPlanning:null,busy:false,moods:null,structuredClone,Date:{now:()=>w.now},now:10
 };
 const run=runInNewContext(runner+'\n(async actions=>{const p={actions},generation=pageGeneration,plannedUrl=location.href,plannedTarget=pageTarget();duringPlanning?.();'+dispatch+'throw Error("unexpected fallback")})',w);
 return {run,w,calls,messages,visits,selection,retry:controls[0],cancel:controls[1]};
}

test('unsupported middle action pauses, then resumes from the original action only',async()=>{
 const f=fixture((a,n)=>{
  if(n===2){a.value=0;return null;}
  if(n===3)return 'filter '+a.value;
  return 'ok';
 });
 await f.run(steps);
 assert.deepEqual(f.calls,['select','filter']);
 assert.match(f.messages.at(-1),/Step 2 of 3.*1 completed, 1 waiting/);
 assert.equal(f.retry.hidden,false);
 f.selection.quote='updated';
 await Promise.all([f.retry.onclick(),f.retry.onclick()]);
 assert.deepEqual(f.calls,['select','filter','filter']);
 assert.match(f.messages.at(-2),/Step 2 of 3.*filter 3/);
 assert.match(f.messages.at(-1),/Paused after 2 of 3 steps/);
 assert.equal(f.retry.textContent,'Resume step 3');
 await f.retry.onclick();
 assert.deepEqual(f.calls,['select','filter','filter','show']);
 assert.match(f.w.status.textContent,/Completed all 3/);
 assert.ok(f.retry.hidden&&f.cancel.hidden&&!f.w.busy);
});

test('unknown outcome is disclosed without leaking errors or replaying automatically',async()=>{
 const f=fixture((a,n)=>{if(n>1)throw Error('sensitive');return 'ok'});
 await f.run(steps);
 assert.match(f.messages.at(-1),/may have taken effect/);
 assert.doesNotMatch(f.messages.join(' '),/sensitive/);
 await f.retry.onclick();
 assert.equal(f.retry.hidden,false);
 f.cancel.onclick();
 await f.retry.onclick();
 assert.deepEqual(f.calls,['select','filter','filter']);
 assert.match(f.w.status.textContent,/cancelled/);
});

for(const [name,change] of Object.entries({
 selection:f=>f.selection.frame='15m',expiry:f=>f.w.now+=300000,
 url:f=>f.w.location.href+='#other',adapter:f=>f.w.window.AureumPageCompanion={},
 mode:f=>f.w.localOnly.checked=true,reset:f=>f.w.clearPageRun()
}))test('retry invalidated by '+name,async()=>{
 const f=fixture(()=>null);
 await f.run(steps);
 change(f);
 await f.retry.onclick();
 assert.deepEqual(f.calls,['select']);
 assert.ok(f.retry.hidden);
});

test('rejects malformed or unreachable tails before applying a prefix',async()=>{
 const f=fixture(()=>'ok');
 for(const tail of [[null],[{}],[page,...steps],[{...page,route:'/other'}]])await f.run([...steps,...tail]);
 f.w.allowed=false;
 await f.run([...steps,page]);
 assert.deepEqual(f.calls,[]);
 assert.deepEqual(f.visits,[]);
});

test('checks navigation again after flush and never repeats prior actions',async()=>{
 const f=fixture(()=>'ok');
 f.w.vault={flush:async()=>{f.w.allowed=false}};
 await f.run([...steps,page]);
 assert.deepEqual(f.visits,[]);
 f.w.vault=null;f.w.allowed=true;
 await f.retry.onclick();
 assert.deepEqual(f.visits,['/markets']);
 assert.equal(f.calls.length,3);
});

test('clearing conversation during an action suppresses its late result and suffix',async()=>{
 let finish;
 const f=fixture(()=>new Promise(resolve=>finish=resolve));
 const pending=f.run(steps);
 f.w.clearPageRun();finish('late');
 await pending;
 assert.deepEqual(f.calls,['select']);
 assert.deepEqual(f.messages,[]);
});

test('combined backtest remains blocked before any action',async()=>{
 const f=fixture(()=>'ok');
 await f.run([...steps,{type:'runChartBacktest'}]);
 assert.deepEqual(f.calls,[]);
 assert.match(f.messages.at(-1),/No workspace action/);
});

test('selection change while planning blocks the first action',async()=>{
 const f=fixture(()=>'ok');
 f.w.duringPlanning=()=>{f.selection.market='xag'};
 await f.run(steps);
 assert.deepEqual(f.calls,[]);
 assert.match(f.w.status.textContent,/changed during planning/);
});
for(const reason of ['no candles are loaded yet.','no matching completed chart backtest. Run the Strategy tester on this chart first.']){
 test('pause a report without data and only retry the unconfirmed step — '+reason,async()=>{
  const f=fixture((a,n)=>n===2?'XAU: '+reason:'ok');
  await f.run([steps[0],{type:'chartResearchReport'},steps[2]]);
  assert.deepEqual(f.calls,['select','chartResearchReport']);
  assert.ok(f.messages.at(-1).includes(reason));
  await f.retry.onclick();
  assert.deepEqual(f.calls,['select','chartResearchReport','chartResearchReport']);
  assert.equal(f.retry.textContent,'Resume step 3');
  await f.retry.onclick();
  assert.deepEqual(f.calls,['select','chartResearchReport','chartResearchReport','show']);
  assert.equal(f.retry.hidden,true);
 });
}
test('missing page control has no unusable retry',async()=>{
 const f=fixture(()=>null);
 delete f.w.window.AureumPageCompanion;
 await f.run(steps);
 assert.match(f.messages.at(-1),/controls are unavailable/);
 assert.equal(f.retry.hidden,true);
});
