import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

function fixture(){
  let reads=0;
  const screen={k:'xau',tf:'1h',n:1,act:0,bars:220,fromTime:100,toTime:200,syn:{cross:false},vol:true,replay:null,type:'candles',log:false,pct:false};
  const fail=()=>assert.fail('Only a screen snapshot is permitted');
  const env={previewScope:{},page:{hands:{state:()=>{reads++;return screen;},layout:fail,zoom:fail,scroll:fail},pet:{do:fail}},go:fail};
  const queue=q=>{const task=C.turn(q,env);assert.deepEqual(task.actions,[]);return task;};
  return {screen,env,queue,ask:q=>queue(q).run(),reads:()=>reads};
}
const controls='preview controls: show two charts then select panel two then zoom in';
test('a layout unlocks the requested panel and a target change matters even for identical zoom effects',async()=>{
  const {ask,reads}=fixture();
  await ask(controls);
  const n=reads();
  const reply=await ask('show preview dependencies');
  assert.equal(reads(),n+1);
  assert.match(reply.text,/Step 2 — reachable → blocked.*Step 3 — reachable → skipped/s);
  assert.match(reply.text,/Without step 2.*target panel 2 → 1/s);
  assert.match(reply.text,/reachable — 2, 3/);
  assert.match((await ask('what does step three depend on?')).text,/Without step 1.*Without step 2/s);
  assert.match((await ask('which steps depend on step one?')).text,/Stops at current step 2/);
  assert.match((await ask('repeat the preview')).text,/3\. Zoom in/);
});
test('compare alternatives before explicitly adopting just one in the preview',async()=>{
  const {ask}=fixture();
  await ask(controls);
  const result=await ask('compare skipping step one or step two');
  assert.match(result.text,/Without step 1.*Without step 2/s);
  assert.match((await ask('use the second omission option?')).text,/would omit step 2/);
  assert.match((await ask('use the second omission option')).text,/Omitted step 2.*2\. Zoom in/s);
  assert.match((await ask('use first omission option')).text,/Compare two omissions first/);
  assert.match((await ask('undo preview edit')).text,/2\. Select panel 2/);
});
test('identify work unlocked by removing a blocker, retaining displayed step numbers',async()=>{
  const {ask}=fixture();
  await ask('preview controls: select panel two then zoom in then hide volume');
  assert.match((await ask('what depends on step one?')).text,/Step 2 — skipped → reachable.*Step 3 — skipped → reachable/s);
  assert.match((await ask('what does step 1 depend on?')).text,/no earlier control/);
  assert.equal((await ask('compare skipping step 2 or step 2')).ok,false);
});
test('old alternatives cannot modify a new review or a changed screen',async()=>{
  const {ask,queue,screen}=fixture();
  await ask(controls);
  await ask('compare skipping step 1 or step 2');
  const old=queue('choose first skip option');
  await ask('compare skipping step 3 or step 1');
  assert.equal((await old.run()).ok,false);
  screen.vol=false;
  assert.equal((await ask('choose first skip option')).ok,false);
});
test('recompute downstream switch state and replay position',async()=>{
  const {ask,screen}=fixture();
  await ask('preview controls: hide volume then show volume');
  assert.match((await ask('what depends on step one?')).text,/Show volume.*No change needed/);
  screen.replay={at:60,end:100};
  await ask('preview controls: step back 1 candle then step back 1 candle');
  assert.match((await ask('what does step two depend on?')).text,/replay position before this step 59 → 60/);
});
