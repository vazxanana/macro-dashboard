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

test('undo and redo restore a focused correction without changing the original',async()=>{
  const {ask}=session();
  await ask('preview controls: zoom in then zoom out then hide volume');
  await ask('explain step two');
  await ask('I meant zoom in');
  await ask('omit step one');
  assert.match((await ask('undo preview edit')).text,/1\. Zoom in[\s\S]*2\. Zoom in/);
  assert.match((await ask('undo last preview change')).text,/2\. Zoom out/);
  assert.match((await ask('show control preview history')).text,/Redo — Updated step 2.*\nRedo — Omitted step 1/);
  assert.match((await ask('redo preview correction')).text,/2\. Zoom in/);
  await ask('I meant zoom out');
  assert.equal((await ask('redo preview edit')).ok,false);
  assert.match((await ask('compare previews')).text,/match the original preview/);
});

test('one original setting can be restored without losing other changes',async()=>{
  const {ask}=session();
  await ask('preview controls: zoom in then scroll left 20 bars then zoom out');
  await ask('change step one to zoom out');
  await ask('change step two to scroll left 10 bars');
  await ask('omit step one');
  assert.match((await ask('bring back original step one after step two')).text,/1\. Scroll back by up to 10[\s\S]*3\. Zoom in/);
  assert.match((await ask('move step three before step one')).text,/1\. Zoom in[\s\S]*2\. Scroll back by up to 10/);
  assert.match((await ask('restore original step two')).text,/2\. Scroll back by up to 20/);
  assert.match((await ask('undo preview edit')).text,/2\. Scroll back by up to 10/);
});

test('automatic repairs and resulting blockers stay in revision history',async()=>{
  const {ask,state}=session();
  await ask('preview controls: select panel two then zoom out');
  assert.match((await ask('preview that fix')).text,/Arrange 2 panels/);
  assert.match((await ask('undo preview fix')).text,/1\. Blocked/);
  assert.match((await ask('redo preview fix')).text,/2\. Select panel 2/);
  assert.equal(state.n,1);
});

test('redundant switches can be removed without removing a real transition',async()=>{
  const {ask}=session();
  await ask('preview controls: show volume then hide volume then zoom out');
  assert.match((await ask('skip redundant steps')).text,/1\. Hide volume[\s\S]*2\. Zoom out/i);
  assert.match((await ask('undo preview edit')).text,/1\. No change needed/);
});

test('late navigation, expired history and stale screen state cannot revive an old plan',async t=>{
  let now=Date.UTC(2026,11,31,11);
  t.mock.method(Date,'now',()=>now);
  const {ask,queue,state}=session();
  const begin='preview controls: zoom in then zoom out';
  await ask(begin);
  await ask('omit step one');
  const old=queue('undo preview change');
  await ask('restore original step one');
  assert.equal((await old.run()).ok,false);
  now+=119000;
  await ask('undo preview edit');
  now+=2000;
  assert.match((await ask('redo preview edit')).text,/out of date/);
  await ask(begin);
  await ask('swap steps one and two');
  state.tf='4h';
  assert.match((await ask('undo preview edit')).text,/out of date/);
});
