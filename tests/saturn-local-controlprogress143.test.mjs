import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

const pause='pause controls review',resume='resume controls review at the ';
async function held(sequence='show volume then zoom in then hide volume',bars=100,setup=[]){
 const state={k:'private-market',tf:'1h',n:1,act:0,bars,syn:{},vol:true,replay:null};
 const fail=()=>assert.fail('A progress check must never operate screen controls');
 const env={previewScope:{},page:{hands:{state:()=>state,layout:fail,zoom:fail,scroll:fail},pet:{do:fail}},go:fail,get doc(){return fail();}};
 const queue=q=>{const task=C.turn(q,env);assert.deepEqual(task.actions,[]);return task;};
 const ask=q=>queue(q).run();
 await ask('preview controls: '+sequence);
 for(const q of setup)await ask(q);
 await ask(pause);
 const read=()=>C.pausedReview(env);
 const {token}=read();
 return {ask,queue,read,state,env,token,progress:()=>C.pausedControlProgress(env,token)};
}
test('opaque menu progress contains counts only and does not reopen the review',async()=>{
 const {read,token,env,ask,progress}=await held();
 assert.equal(C.pausedControlProgress(env,{}),null);
 assert.equal(C.pausedControlProgress(env,null),null);
 assert.match(progress(),/3 preview steps.*1 already satisfied/);
 assert.doesNotMatch(progress(),/private|1h|zoom|volume|panel/i);
 assert.match((await ask('where did I leave off in my controls review?')).text,/None executed.*stays paused/);
 assert.equal(read().token,token);
 assert.deepEqual(Object.keys(read()).sort(),['remainingMs','token']);
});
test('jump to the first nonredundant step and use its relative position',async()=>{
 const {ask,read,progress}=await held();
 assert.match((await ask(resume+'first useful step')).text,/Resumed at step 2.*Zoom in/s);
 assert.equal(read(),null);
 assert.equal(progress(),null);
 assert.match((await ask('skip that step')).text,/Omitted step 2/);
 await ask(pause);
 assert.equal(progress(),null);
});
test('blocked previews distinguish skipped positions and last reachable action',async()=>{
 for(const [label,n] of [['blocker',2],['first skipped step',3],['last reachable step',1]]){
  const {ask,progress}=await held('hide volume then zoom in then zoom out',0);
  assert.match(progress(),/Blocked at step 2.*1 later step unchecked/);
  const result=await ask(resume+label);
  assert.match(result.text,new RegExp('Resumed at step '+n));
  if(n===3)assert.match(result.text,/not evaluated because of step 2/);
 }
});
test('invalid anchors, questions and missing focus preserve the paused ticket',async()=>{
 const {ask,read,token}=await held();
 for(const word of ['blocker','focused step','step 8','step 2?','first skipped step']){
  assert.equal((await ask(resume+word)).ok,false);
  assert.equal(read().token,token);
 }
 assert.match((await ask(resume+'step two')).text,/Resumed at step 2/);
});
test('resume adjacent to a saved focus without running the skipped actions',async()=>{
 for(const [anchor,n] of [['focused step',2],['next step',3],['previous step',1]]){
  const {ask,progress}=await held(undefined,100,['explain step two']);
  assert.match(progress(),/Last focus was step 2/);
  assert.match((await ask(resume+anchor)).text,new RegExp('Resumed at step '+n));
 }
});
test('retain an unresolved choice until explicitly resumed',async()=>{
 const {ask,read,progress}=await held('zoom in then hide volume then zoom in',100,['I meant zoom out']);
 assert.match(progress(),/unresolved question with 2 options/);
 assert.equal((await ask(resume+'step 1')).ok,false);
 assert.ok(read());
 assert.match((await ask(resume+'pending question')).text,/Choose 1 or 3/);
 assert.match((await ask('the later one')).text,/3\. Zoom out/);
});
test('changed screen or superseded question retires a queued jump',async()=>{
 const a=await held(),jump=a.queue(resume+'step one');
 a.state.n=2;
 assert.equal(a.progress(),null);
 assert.equal((await jump.run()).ok,false);
 const b=await held(),late=b.queue(resume+'step two');
 await b.ask('recap my paused controls review');
 assert.equal((await late.run()).ok,false);
 assert.ok(b.read());
});
test('checking progress never extends the original review deadline',async t=>{
 let now=Date.UTC(2026,1,1,12);
 t.mock.method(Date,'now',()=>now);
 const {ask,progress}=await held();
 now+=119000;
 assert.ok(progress());
 await ask('recap controls review');
 now+=1000;
 assert.equal(progress(),null);
 assert.equal((await ask(resume+'step one')).ok,false);
});
