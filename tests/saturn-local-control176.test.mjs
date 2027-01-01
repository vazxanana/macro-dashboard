import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

function fixture(){
  const screen={k:'xau',tf:'1h',n:2,act:0,bars:220,fromTime:100,toTime:200,syn:{cross:false},vol:true,wm:true,replay:null,type:'candles',log:false,pct:false};
  const fail=()=>assert.fail('Inspecting checkpoints must not operate controls');
  const env={previewScope:{},page:{hands:{state:()=>screen,layout:fail,zoom:fail,scroll:fail},pet:{do:fail}},go:fail};
  const queue=q=>{const t=C.turn(q,env);assert.deepEqual(t.actions,[]);return t;};
  return {queue,ask:q=>queue(q).run(),screen};
}
const draft='preview controls: hide volume then select panel two then show volume then sync crosshair';
test('preview only the interval between two screen checkpoints',async()=>{
  const {ask,screen}=fixture();
  await ask(draft);
  const text=(await ask('compare the screen after step one with step three')).text;
  assert.match(text,/Active panel — 1 → 2 at step 2/);
  assert.match(text,/Display volume — off → on at step 3/);
  assert.doesNotMatch(text,/crosshair/);
  assert.equal(screen.act,0);
  const all=(await ask('What would change on my screen if I approve this?')).text;
  assert.match(all,/volume — on → off at step 1 → on at step 3 \(restored\)/);
  assert.match(all,/Sync the crosshair — off → on at step 4/);
});
test('read the screen before an action or isolate that action',async()=>{
  const {ask}=fixture();await ask(draft);
  assert.match((await ask('show me the screen before step 2')).text,/Selected panel 1.*volume — on → off/s);
  const only=(await ask('what changes at step two')).text;
  assert.match(only,/Selected panel 2/);
  assert.doesNotMatch(only,/volume/);
  assert.equal((await ask('compare steps 3 and 1')).ok,false);
  assert.equal((await ask('show the screen before step 5')).ok,false);
  assert.match((await ask('what would i see after step four')).text,/crosshair/);
});
test('price scales replace each other and linear restores both flags',async()=>{
  const {ask}=fixture();
  await ask('preview controls: enable log scale then enable percent scale then use linear scale');
  assert.match((await ask('show final screen')).text,/linear → logarithmic at step 1 → percentage at step 2 → linear at step 3 \(restored\)/);
  assert.match((await ask('what changes between steps one and two')).text,/logarithmic → percentage/);
});
test('stop at the first unreachable panel and invalidate stale questions',async()=>{
  const {ask,queue,screen}=fixture();
  await ask('preview controls: show one chart then select panel two then hide volume');
  const text=(await ask('show net screen changes')).text;
  assert.match(text,/Panel count — 2 → 1.*Blocked at step 2/s);
  assert.doesNotMatch(text,/volume/);
  assert.equal((await ask('show the screen after step 3')).ok,false);
  const old=queue('show final screen');
  screen.act=1;
  assert.equal((await old.run()).ok,false);
});
