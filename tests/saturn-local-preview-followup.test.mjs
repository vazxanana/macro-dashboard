import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

function fixture(){
  const s={k:'xau',tf:'1h',n:1,act:0,bars:100,vol:true,syn:{},replay:null};
  const fail=()=>assert.fail('a preview follow-up must never use execution controls');
  const page={hands:{state:()=>s,layout:fail,fill:fail},pet:{do:fail}};
  const scope={};
  const queue=(q,key=scope)=>C.turn(q,{page,previewScope:key,go:fail,get doc(){return fail();}});
  const ask=q=>{const req=queue(q);assert.deepEqual(req.actions,[]);return req.run();};
  return {s,scope,queue,ask};
}
test('explain a step and projected target across fresh turn environments',async()=>{
  const {s,ask}=fixture();
  const start=await ask('preview controls: show two charts then select panel two then zoom in');
  assert.match((await ask('explain step two')).text,/Select panel 2/);
  assert.match((await ask('which panel would I end up on?')).text,/panel 2 of 2/);
  assert.equal((await ask('repeat that preview')).text,start.text);
  assert.equal((await ask('explain step 4')).ok,false);
  assert.equal(s.n,1);assert.equal(s.act,0);
});
test('distinguish redundant switches, blocked steps and unexamined steps',async()=>{
  const {ask}=fixture();
  await ask('preview controls: show volume then select panel 2 then zoom in');
  assert.match((await ask('Which steps can I skip?')).text,/No change needed for volume/);
  assert.match((await ask('why was that blocked?')).text,/2\. Blocked.*Skipped steps: 3/);
  assert.match((await ask('what happens at step 3?')).text,/skipped because of step 2/);
});
test('queued follow-ups cannot survive chart changes, replacement or reset',async()=>{
  const {s,scope,queue,ask}=fixture();
  for(const change of [()=>{s.tf='4h';},()=>{s.vol=false;},()=>{s.replay={at:32,end:80};},
    ()=>C.drop(scope),()=>ask('preview controls: hide drawings')]){
    await ask('preview controls: zoom in');
    const queued=queue('explain step 1');
    await change();
    assert.equal((await queued.run()).ok,false);
  }
});
test('separate chats and unrelated turns cannot retrieve an earlier explanation',async()=>{
  const {ask,queue}=fixture();
  await ask('preview controls: zoom in');
  assert.equal(queue('repeat that preview',{}),null);
  queue('how are you today?');
  assert.equal(queue('repeat that preview'),null);
});
test('expiry is enforced at reply time and not extended by follow-ups',async t=>{
  const {ask,queue}=fixture();
  const now=Date.now();let tick=now;
  t.mock.method(Date,'now',()=>tick);
  await ask('preview controls: zoom in');
  tick+=119000;
  assert.equal((await ask('repeat that preview')).ok,true);
  const delayed=queue('explain step 1');
  tick+=2000;
  assert.equal((await delayed.run()).ok,false);
  assert.equal(queue('repeat that preview'),null);
});
