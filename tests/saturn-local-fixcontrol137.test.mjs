import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

function session(){
  const state={k:'xau',tf:'1h',n:1,act:0,bars:300,syn:{},vol:true,wm:true,replay:null};
  const fail=()=>assert.fail('read-only corrections must not operate the chart');
  const env={previewScope:{},page:{hands:{state:()=>state,zoom:fail,scroll:fail},pet:{do:fail}},go:fail};
  const ask=q=>{
    const request=C.turn(q,env);
    assert.deepEqual(request.actions,[]);
    return request.run();
  };
  return {ask,state};
}
test('named source overrides unrelated focus and is reversible',async()=>{
  const {ask}=session();
  await ask('preview controls: hide volume then hide watermark');
  await ask('explain step two');
  assert.match((await ask('replace hide volume with show volume')).text,/1\. No change needed for volume.*2\. Hide the watermark/s);
  assert.match((await ask('undo preview edit')).text,/1\. Hide volume/);
});
test('select by option position among nonadjacent matching steps',async()=>{
  const {ask}=session();
  await ask('preview controls: zoom in then hide volume then zoom in');
  await ask('explain step one');
  assert.match((await ask('I meant zoom out instead of zoom in')).text,/Choose 1 or 3/);
  assert.match((await ask('what would that change?')).text,/Proposed edit: zoom out.*3\. Zoom in/s);
  assert.equal((await ask('the second option?')).ok,false);
  assert.match((await ask('the later one')).text,/1\. Zoom in.*3\. Zoom out/s);
});
test('do not silently substitute a different original or another action family',async()=>{
  const {ask}=session();
  await ask('preview controls: zoom in then hide watermark');
  assert.equal((await ask('change hide volume to show volume')).ok,false);
  assert.equal((await ask('replace zoom in with hide volume')).ok,false);
  assert.match((await ask('repeat the preview')).text,/1\. Zoom in.*2\. Hide the watermark/s);
});
test('a chart change invalidates an ordinal answer',async()=>{
  const {ask,state}=session();
  await ask('preview controls: zoom in then zoom in');
  await ask('replace zoom in with zoom out');
  state.tf='5m';
  assert.match((await ask('the first option')).text,/out of date/);
});
test('earlier and later are ambiguous with three options',async()=>{
  const {ask}=session();
  await ask('preview controls: zoom in then zoom in then zoom in');
  await ask('replace zoom in with zoom out');
  assert.equal((await ask('the earlier one')).ok,false);
  assert.match((await ask('the last match')).text,/1\. Zoom in.*2\. Zoom in.*3\. Zoom out/s);
});
test('relative corrections require a valid anchor and can move between two steps',async()=>{
  const {ask}=session();
  await ask('preview controls: zoom in then hide volume');
  assert.equal((await ask('change that step to zoom out')).ok,false);
  await ask('explain step one');
  assert.match((await ask('change the next step to show volume')).text,/2\. No change needed for volume/);
  assert.match((await ask('replace the other step with zoom out')).text,/1\. Zoom out/);
  assert.equal((await ask('change the previous step to zoom in')).ok,false);
});
test('failed replacement retires the prior choice and its queued answer',async()=>{
  const state={k:'xau',tf:'1h',n:1,act:0,bars:300,syn:{},vol:true,replay:null};
  const env={previewScope:{},page:{hands:{state:()=>state}}};
  const req=q=>C.turn(q,env);
  await req('preview controls: zoom in then zoom in').run();
  await req('replace zoom in with zoom out').run();
  const delayed=req('the last option');
  await req('replace zoom in with hide volume').run();
  assert.equal((await delayed.run()).ok,false);
  assert.match((await req('repeat the preview').run()).text,/1\. Zoom in.*2\. Zoom in/s);
});
