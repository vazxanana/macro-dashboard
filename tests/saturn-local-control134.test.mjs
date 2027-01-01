import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

function session(){
  const state={k:'xau',tf:'1h',n:1,act:0,bars:300,syn:{},vol:true,replay:null};
  const fail=()=>assert.fail('preview history must not operate controls');
  const env={previewScope:{},page:{hands:{state:()=>state,layout:fail,zoom:fail,scroll:fail},pet:{do:fail}},go:fail};
  const queue=q=>{const req=C.turn(q,env);assert.deepEqual(req.actions,[]);return req;};
  return {ask:q=>queue(q).run(),queue,state};
}
test('answer a correction with a step number, even after asking for the choices',async()=>{
  const {ask}=session();
  await ask('preview controls: zoom in then hide volume then zoom in');
  assert.match((await ask('I meant zoom out')).text,/Choose 1 or 3/);
  assert.match((await ask('which steps again?')).text,/1\. Zoom in[\s\S]*3\. Zoom in/);
  assert.equal((await ask('step two')).ok,false);
  assert.equal((await ask('step three?')).ok,false);
  assert.match((await ask('three')).text,/1\. Zoom in[\s\S]*3\. Zoom out/);
  assert.match((await ask('undo preview edit')).text,/3\. Zoom in/);
});
test('a cancelled correction keeps the preview but invalidates queued replies',async()=>{
  const {ask,queue}=session();
  await ask('preview controls: zoom out then zoom out');
  await ask('I meant zoom in');
  const stale=queue('step two');
  assert.match((await ask('cancel correction')).text,/cancelled/);
  assert.equal((await stale.run()).ok,false);
  assert.match((await ask('repeat the preview')).text,/2\. Zoom out/);
});
test('selection fails when the chart changes',async()=>{
  const {ask,state}=session();
  await ask('preview controls: zoom out then zoom out');
  await ask('I meant zoom in');
  state.tf='15m';
  assert.match((await ask('step one')).text,/out of date/);
});
test('implicit toggles identify the setting and named corrections can change that setting',async()=>{
  const {ask,state}=session();
  state.wm=true;
  await ask('preview controls: hide volume then hide watermark');
  assert.match((await ask('I meant show volume')).text,/1\. No change needed for volume[\s\S]*2\. Hide the watermark/);
  assert.match((await ask('change step two to hide volume')).text,/2\. Hide volume/);
  assert.equal((await ask('change step two to hide volume then zoom out')).ok,false);
});
test('chart type and sync corrections are reversible and stay in the same family',async()=>{
  const {ask}=session();
  await ask('preview controls: candles then sync crosshair');
  assert.match((await ask('change step one to Heikin-Ashi')).text,/Switch to Heikin-Ashi/);
  assert.match((await ask('replace step two with sync timeframes')).text,/Sync the timeframe/);
  assert.match((await ask('I meant unlink timeframes')).text,/Stop syncing the timeframe/);
  assert.equal((await ask('replace step two with candles')).ok,false);
  assert.match((await ask('undo preview edit')).text,/Sync the timeframe/);
});
test('change a relative replay speed to one supported absolute speed',async()=>{
  const {ask,state}=session();
  state.replay={at:10,end:50,speed:1,playing:false};
  await ask('preview controls: replay faster');
  assert.match((await ask('change step one to 5x')).text,/speed to 5×/);
  assert.equal((await ask('change step one to 20x')).ok,false);
  assert.match((await ask('I meant replay speed 2x')).text,/speed to 2×/);
  assert.equal(state.replay.speed,1);
});
