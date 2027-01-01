import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

function fixture(extra={}){
  const s={k:'xau',tf:'1h',n:1,act:0,bars:300,syn:{},replay:null,...extra};
  const fail=()=>assert.fail('a repair must never invoke page controls');
  const scope={},page={hands:{state:()=>s,layout:fail,fill:fail},pet:{do:fail}};
  const queue=(text,cancelled)=>C.turn(text,{previewScope:scope,page,cancelled,go:fail,get doc(){return fail();}});
  const ask=text=>{const req=queue(text);assert.deepEqual(req.actions,[]);return req.run();};
  return {s,scope,ask,queue};
}
test('suggestion keeps the blocked draft, explicit preview inserts only the needed layout',async()=>{
  const {s,ask}=fixture();
  const blocked=await ask('preview controls: select panel two then zoom in');
  assert.equal(blocked.ok,false);
  assert.match((await ask('how can I fix that?')).text,/Insert a 2-panel layout before step 1/);
  assert.equal((await ask('repeat that preview')).text,blocked.text);
  assert.match((await ask('preview that fix')).text,/1\. Arrange 2 panels[\s\S]*2\. Select panel 2[\s\S]*3\. Zoom in/);
  assert.match((await ask('compare previews')).text,/Added step 1 .*Arrange 2 panels/);
  assert.match((await ask('what happened to original step 1')).text,/Original step 1 → step 2/);
  assert.equal((await ask('where is original step 3')).ok,false);
  assert.match((await ask('restore original preview')).text,/1\. Blocked/);
  assert.match((await ask('compare previews')).text,/match the original/);
  assert.equal(s.n,1);assert.equal(s.act,0);
});
test('prefer reordering or restoring an existing layout to inventing another step',async()=>{
  const {ask}=fixture();
  await ask('preview controls: select panel two then show two charts then zoom in');
  assert.match((await ask('suggest a fix')).text,/Move step 2 before step 1/);
  await ask('show the correction');
  await ask('omit step 1');
  assert.match((await ask('preview that fix')).text,/Restore omitted original step 2/);
  assert.match((await ask('explain step three')).text,/Zoom in/);
});
test('replay corrections preserve the cursor and avoid inventing a start date',async()=>{
  const {s,ask}=fixture({replay:{at:45,end:45}});
  await ask('preview controls: step forward 1 candle then step back 2 candles');
  assert.match((await ask('preview that fix')).text,/1\. Step back[\s\S]*2\. Step forward/);
  await ask('preview controls: exit replay then step back 1 candle');
  assert.match((await ask('preview that fix')).text,/1\. Step back[\s\S]*2\. Exit replay/);
  assert.equal(s.replay.at,45);
  s.replay=null;
  await ask('preview controls: play replay');
  assert.match((await ask('how can I fix it')).text,/not guess the start date/);
  await ask('preview controls: play replay then start replay');
  assert.match((await ask('preview the fix')).text,/1\. Start replay[\s\S]*2\. Play replay/);
  assert.equal(s.replay,null);
});
test('expired, superseded, changed or cancelled repairs cannot replace a preview',async t=>{
  const {s,ask,queue}=fixture();
  let now=Date.UTC(2026,11,30,12);
  t.mock.method(Date,'now',()=>now);
  const start=()=>ask('preview controls: select panel two then zoom in');
  await start();now+=119000;await ask('preview that fix');now+=2000;
  assert.match((await ask('repeat that preview')).text,/out of date/);
  await start();const old=queue('preview that fix');
  await ask('omit step 1');
  assert.equal((await old.run()).ok,false);
  assert.match((await ask('repeat that preview')).text,/1\. Zoom in/);
  await start();s.tf='4h';
  assert.equal((await ask('preview that fix')).ok,false);
  await start();
  assert.equal((await queue('preview that fix',()=>true).run()).ok,false);
});
test('blocked repairs stay hypothetical when a later step still fails',async()=>{
  const {ask}=fixture();
  await ask('preview controls: select panel two then select panel three');
  assert.match((await ask('preview that fix')).text,/1\. Arrange 3 panels/);
  const blocked=await ask('preview controls: select panel two then show one chart then select panel three');
  assert.match((await ask('preview that fix')).text,/could not clear all blockers/);
  assert.equal((await ask('repeat that preview')).text,blocked.text);
});
