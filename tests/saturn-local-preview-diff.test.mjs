import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

function fixture(){
  const s={k:'xau',tf:'1h',n:1,act:0,bars:300,syn:{type:false},vol:true,replay:null};
  const fail=()=>assert.fail('a comparison must not call execution controls');
  const scope={},page={hands:{state:()=>s,layout:fail,fill:fail},pet:{do:fail}};
  const queue=(text,cancelled)=>C.turn(text,{previewScope:scope,page,cancelled,go:fail,get doc(){return fail();}});
  const ask=text=>{const request=queue(text);assert.deepEqual(request.actions,[]);return request.run();};
  return {s,scope,queue,ask};
}
test('compare original with a blocked revision and follow the original step numbers',async()=>{
  const {s,ask}=fixture();
  await ask('preview controls: show two charts then select panel two then zoom in');
  await ask('omit step one');
  const diff=await ask('compare the revised preview with the original');
  assert.match(diff.text,/Original — 3 steps.*panel 2 of 2/);
  assert.match(diff.text,/Revised — 2 steps.*panel 1 of 1.*Blocked/);
  assert.match(diff.text,/Original step 1 omitted — Arrange 2 panels/);
  assert.match((await ask('what happened to original step 3?')).text,/Original step 3 → step 2.*Skipped after step 1/);
  assert.match((await ask('explain step 1')).text,/Blocked/);
  assert.equal(s.n,1);
});
test('omissions and swaps compare to the very first plan, including switch effects',async()=>{
  const {s,ask}=fixture();
  await ask('preview controls: hide volume then sync chart type then show volume');
  await ask('omit step two');
  await ask('swap steps one and two');
  const diff=await ask('what changed since the original?');
  assert.match(diff.text,/volume — on → off/);
  assert.match(diff.text,/Sync the chart type — on → off/);
  assert.match(diff.text,/Original step 3 → step 1.*No change needed/);
  assert.equal((await ask('where is original step 5?')).ok,false);
  await ask('restore original preview');
  assert.match((await ask('compare previews')).text,/match the original/);
  assert.equal(s.vol,true);assert.equal(s.syn.type,false);
});
test('report replay limits and newly possible steps without moving the cursor',async()=>{
  const {s,ask}=fixture();
  s.replay={at:41,end:45,speed:1,playing:false};
  await ask('preview controls: exit replay then step forward 2 candles');
  await ask('omit step one');
  const diff=await ask('compare this to the original');
  assert.match(diff.text,/Original .*Blocked/);
  assert.match(diff.text,/Revised .*No blocker/);
  assert.match(diff.text,/Replay — off → on with 2 candles left/);
  assert.equal(s.replay.at,41);
});
test('queued comparisons expire after replacement, cancellation, reset or replay change',async()=>{
  for(const reason of ['replace','cancel','reset','replay']){
    const {s,scope,ask,queue}=fixture();
    s.replay={at:41,end:45,speed:1,playing:false};
    await ask('preview controls: hide volume then zoom in');
    const pending=queue('compare previews',()=>reason==='cancel');
    if(reason==='replace')await ask('skip step 1');
    if(reason==='reset')C.drop(scope);
    if(reason==='replay')s.replay.playing=true;
    assert.equal((await pending.run()).ok,false);
    if(reason==='replace')assert.match((await ask('compare previews')).text,/Original step 1 omitted/);
  }
});
