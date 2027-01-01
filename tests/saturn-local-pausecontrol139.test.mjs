import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

function session(){
 const state={k:'xau',tf:'1h',n:1,act:0,bars:300,syn:{},vol:true,replay:null};
 const fail=()=>assert.fail('review must never execute controls');
 const scope={},page={hands:{state:()=>state,layout:fail,zoom:fail,scroll:fail},pet:{do:fail}};
 const env=()=>({previewScope:scope,page,go:fail,get doc(){return fail();}});
 const read=()=>C.pausedReview(env());
 const queue=q=>{const task=C.turn(q,env());assert.deepEqual(task.actions,[]);return task;};
 return {state,scope,page,env,read,queue,ask:q=>queue(q).run()};
}
const preview='preview controls: zoom in then hide volume then zoom in';
const pause='pause controls review',resume='resume controls review',discard='discard controls review';
test('hold a choice through an unrelated turn and continue editing without execution',async()=>{
 const {ask,read,env,queue}=session();
 await ask(preview);
 await ask('I meant zoom out');
 const delayed=queue('the later one');
 assert.equal(read(),null);
 await ask(pause);
 const x=read();
 assert.deepEqual(Object.keys(x).sort(),['remainingMs','token']);
 assert.ok(Object.isFrozen(x.token));
 assert.deepEqual(Object.keys(x.token),[]);
 assert.equal((await delayed.run()).ok,false);
 assert.equal(C.turn('tell me a story',env()),null);
 assert.equal(read().token,x.token);
 assert.match((await ask(resume)).text,/1\. Zoom in.*Choose 1 or 3/s);
 assert.equal(read(),null);
 assert.match((await ask('the later one')).text,/3\. Zoom out/);
 await ask(pause);
 assert.notEqual(read().token,x.token);
 assert.match((await ask(resume)).text,/on step 3/);
 assert.match((await ask('undo preview edit')).text,/3\. Zoom in/);
});
test('pause and status keep the original preview deadline and identity',async t=>{
 let time=Date.UTC(2026,0,1,12);
 t.mock.method(Date,'now',()=>time);
 const {ask,read}=session();
 await ask(preview);
 time+=20000;
 await ask(pause);
 const {token,remainingMs}=read();
 assert.equal(remainingMs,100000);
 time+=99000;
 assert.match((await ask('how long is left on my controls review?')).text,/1 second left/);
 await ask(pause);
 assert.equal(read().token,token);
 assert.equal(read().remainingMs,1000);
 time+=1000;
 assert.equal(read(),null);
 assert.equal((await ask(resume)).ok,false);
});
test('UTC date-dependent review stops at the day boundary',async t=>{
 let time=Date.UTC(2026,0,1,23,59,59);
 t.mock.method(Date,'now',()=>time);
 const {ask,read}=session();
 await ask('preview controls: go to 2025-12-01');
 await ask(pause);
 assert.equal(read().remainingMs,1000);
 time+=1000;
 assert.equal(read(),null);
});
test('discard drops a held review but a question leaves it available',async()=>{
 const {ask,read}=session();
 await ask(preview);await ask(pause);
 const token=read().token;
 assert.equal((await ask(discard+'?')).ok,false);
 assert.equal(read().token,token);
 assert.equal((await ask(discard)).ok,true);
 assert.equal(read(),null);
 assert.equal((await ask(resume)).ok,false);
});
for(const cause of ['market','timeframe','layout','replay','hands','drop','discard','replacement','turn']){
 test('reject a queued controls resume after '+cause,async()=>{
  const {ask,read,scope,state,page,queue,env}=session();
  await ask(preview);await ask(pause);
  const pending=queue(resume);
  if(cause==='market')state.k='xag';
  if(cause==='timeframe')state.tf='15m';
  if(cause==='layout')state.n=2;
  if(cause==='replay')state.replay={at:1,end:10};
  if(cause==='hands')page.hands={...page.hands};
  if(cause==='drop')C.drop(scope);
  if(cause==='discard')await ask(discard);
  if(cause==='replacement')await ask('preview controls: zoom out');
  if(cause==='turn')C.turn('tell me a story',env());
  const result=await pending.run();
  assert.equal(result.ok,false);
  assert.doesNotMatch(result.text,/Hide volume/);
  if(cause==='turn')assert.ok(read());
  else assert.equal(read(),null);
 });
}
test('no scope crossover, renewal on resume or replaying a queued resume',async()=>{
 const {ask,queue,env,read}=session();
 await ask(preview);await ask(pause);
 assert.equal(C.pausedReview(Object.assign(env(),{previewScope:{}})),null);
 const req=queue(resume);
 assert.ok(read());
 assert.equal((await req.run()).ok,true);
 assert.equal((await req.run()).ok,false);
});
