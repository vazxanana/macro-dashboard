import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const runner=source.slice(source.indexOf(' let pageRun='),source.indexOf(' async function ask(q,'));
const plan=source.slice(source.indexOf(' async function getPlan('),source.indexOf(' // Per-tab, account-scoped continuity.'));
function fixture(){
 const calls=[],messages=[],visits=[],controls=[],selection={market:'xau',frame:'1h'};
 const w={window:{AureumPageCompanion:{execute:async a=>{calls.push(a.type);return 'ok';}}},
  feedback:{append:(...xs)=>controls.push(...xs)},element:()=>({}),
  context:()=>selection,message:(_,msg)=>messages.push(msg),status:{},lastTask:'',
  location:{href:'https://example.test/pro',assign:path=>visits.push(path)},
  destinations:new Set(['/markets']),linkAllows:()=>true,vault:null,stop:{hidden:true},
  localOnly:{checked:false},disposed:false,identityReady:true,working:on=>{w.busy=on;},
  busy:false,moods:null,structuredClone,planning:null,petWorld:{},AbortController,setTimeout,clearTimeout};
 const api=runInNewContext(runner+plan+'\n({startPageRun,stopActive,runChartTask,getPlan})',w);
 return {w,api,calls,messages,selection,visits,resume:controls[0],cancel:controls[1]};
}
const actions=[{type:'first'},{type:'second'},{type:'third'}];
test('pause keeps the acknowledgement and resumes exactly once at the following step',async()=>{
 const {w,api,calls,resume,messages}=fixture();
 let finish;
 const adapter=w.window.AureumPageCompanion,normal=adapter.execute;
 adapter.execute=a=>{calls.push(a.type);return new Promise(resolve=>finish=resolve);};
 const run=api.startPageRun(actions);
 assert.equal(w.stop.hidden,false);
 assert.ok(api.stopActive());assert.ok(api.stopActive());
 finish('done');await run;
 assert.deepEqual(calls,['first']);
 assert.match(messages.at(-1),/Paused after 1 of 3/);
 assert.equal(resume.textContent,'Resume step 2');
 assert.equal(w.stop.hidden,true);
 adapter.execute=normal;
 await resume.onclick();await resume.onclick();
 assert.deepEqual(calls,['first','second','third']);
});
test('pause during navigation flush allows cancellation without opening a destination',async()=>{
 const {w,api,cancel,visits}=fixture();
 w.vault={flush:()=>{api.stopActive();return new Promise(()=>{});}};
 await api.startPageRun([actions[0],{type:'page',route:'/markets'}]);
 assert.equal(cancel.hidden,false);
 cancel.onclick();
 assert.deepEqual(visits,[]);
});
test('a stopped but unconfirmed action remains a retry with an uncertainty warning',async()=>{
 const {w,api,resume,messages}=fixture();
 w.window.AureumPageCompanion.execute=()=>{api.stopActive();throw Error('lost reply');};
 await api.startPageRun(actions);
 assert.equal(resume.textContent,'Retry step 1');
 assert.match(messages.at(-1),/may have taken effect/);
});
test('a selection change blocks resumption after an explicit pause',async()=>{
 const {w,api,selection,messages,resume}=fixture();
 w.window.AureumPageCompanion.execute=()=>{api.stopActive();return 'ok';};
 await api.startPageRun(actions);
 selection.frame='4h';
 await resume.onclick();
 assert.match(messages.at(-1),/selection changed/);
});
test('stop reaches the active scoped chart task and clears the button after settlement',async()=>{
 const {w,api}=fixture();
 let resolve;
 const run=api.runChartTask({run:()=>new Promise(r=>resolve=r)},{interrupt:scope=>{
  assert.equal(scope,w.petWorld);resolve('stopped');return true;
 }});
 assert.ok(api.stopActive());
 assert.equal(await run,'stopped');
 assert.equal(w.stop.hidden,true);
 assert.equal(api.stopActive(),false);
});
test('cancel a planning request even if its transport ignores abort',async()=>{
 const {w,api}=fixture();
 let finish;
 w.api=()=>new Promise(resolve=>finish=resolve);
 const run=api.getPlan({});
 assert.ok(api.stopActive());
 assert.equal(await run,null);
 finish({actions});
 assert.equal(w.stop.hidden,true);
});
