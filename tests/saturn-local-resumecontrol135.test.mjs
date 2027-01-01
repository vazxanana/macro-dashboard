import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

const auto={a:'auto'},panel={a:'panel',n:2},zoom={a:'zoom',in:true};
function fixture(){
 const calls=[],scope={},state={k:'xau',tf:'1h',act:0,n:2,bars:200};
 let finish,started;
 const waiting=new Promise(resolve=>started=resolve);
 const env={previewScope:scope,page:{hands:{state:()=>state},pet:{do:()=>new Promise(resolve=>{
  calls.push('panel');finish=resolve;started();
 })}},doc:{querySelector:k=>k==='#cp-b-auto'?{click:()=>calls.push('auto')}:null}};
 const ask=q=>C.turn(q,env).run();
 async function stopped(){
  const result=C.perform([auto,panel,zoom],env);
  await waiting;C.interrupt(scope);
  assert.match((await result).text,/review stopped chart controls/);
 }
 return {env,calls,scope,ask,stopped,finish:()=>finish(true)};
}
test('a stopped control answers named follow-ups without replaying anything',async()=>{
 const f=fixture();await f.stopped();
 assert.match((await f.ask('what happened to my chart controls?')).text,/1\. Completed — automatic scaling[\s\S]*2\. Unconfirmed — select panel 2[\s\S]*3\. Skipped — zoom in/);
 f.finish();await Promise.resolve();
 assert.match((await f.ask('explain chart control step two')).text,/2\. Unconfirmed.*panel 2/);
 assert.match((await f.ask('show completed chart controls')).text,/1\. Completed/);
 const left=(await f.ask('which chart controls are left?')).text;
 assert.match(left,/3\. Skipped — zoom in/);
 assert.doesNotMatch(left,/automatic scaling|select panel 2/);
 assert.deepEqual(f.calls,['auto','panel']);
});
test('a stop between controls leaves no pending click',async()=>{
 const f=fixture();
 setTimeout(()=>C.interrupt(f.scope),0);
 await C.perform([auto,zoom],f.env);
 assert.match((await f.ask('list unconfirmed chart controls')).text,/No unconfirmed controls/);
 assert.match((await f.ask('what remains of the chart controls')).text,/2\. Skipped — zoom in/);
 assert.deepEqual(f.calls,['auto']);
});
test('a reported failure is not mistaken for an interrupted operation',async()=>{
 const f=fixture();
 f.env.doc.querySelector=()=>null;
 await C.perform([auto,zoom],f.env);
 assert.match((await f.ask('list failed chart controls')).text,/1\. Failed — automatic scaling/);
 assert.match((await f.ask('show skipped chart controls')).text,/2\. Skipped — zoom in/);
 assert.deepEqual(f.calls,[]);
});
test('an old answer cannot survive a scope reset or replacement request',async()=>{
 const f=fixture();await f.stopped();
 const queued=C.turn('show stopped chart controls',f.env);
 assert.equal((await fixture().ask('review stopped chart controls')).ok,false);
 C.drop(f.scope);
 assert.equal((await queued.run()).ok,false);
 assert.equal((await f.ask('review stopped chart controls')).ok,false);
 f.finish();
});
test('a delayed adapter cannot repopulate a dropped scope',async()=>{
 const f=fixture(),result=C.perform([panel,auto],f.env);
 await Promise.resolve();
 C.drop(f.scope);await result;f.finish();
 assert.equal((await f.ask('review stopped chart controls')).ok,false);
});
test('unscoped plan requests are left alone',()=>{
 for(const q of ['what happened','show remaining steps','what did you finish','retry step 2','show completed chart controls and resume'])
  assert.equal(C.turn(q,fixture().env),null);
});
test('asking again cannot extend the review window',async t=>{
 let now=2000;
 t.mock.method(Date,'now',()=>now);
 const f=fixture();await f.stopped();
 now+=119999;
 assert.equal((await f.ask('review stopped chart controls')).ok,true);
 now++;
 assert.equal((await f.ask('review stopped chart controls')).ok,false);
 f.finish();
});
