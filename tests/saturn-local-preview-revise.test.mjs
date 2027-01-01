import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

function fixture(){
  const snapshot={k:'xau',tf:'1h',n:1,act:0,bars:300,syn:{},vol:true,replay:null};
  const fail=()=>assert.fail('a revision must be read-only');
  const scope={},page={hands:{state:()=>snapshot,layout:fail,fill:fail},pet:{do:fail}};
  const queue=(text,cancelled)=>C.turn(text,{previewScope:scope,page,cancelled,go:fail,get doc(){return fail();}});
  const ask=text=>{const request=queue(text);assert.deepEqual(request.actions,[]);return request.run();};
  return {snapshot,scope,queue,ask};
}
test('omitting the layout blocks a dependent panel, then dropping that panel unblocks zoom',async()=>{
  const {snapshot,ask}=fixture();
  await ask('preview controls: show two charts then select panel two then zoom in');
  const result=await ask('What if I skip step one?');
  assert.match(result.text,/1\. Blocked.*1 panel/);
  assert.match((await ask('explain step two')).text,/skipped because of step 1/);
  assert.match((await ask('preview without step 1')).text,/1\. Zoom in/);
  assert.match((await ask('which panel would I end up on?')).text,/panel 1 of 1/);
  await ask('restore original preview');
  assert.match((await ask('which panel would I end up on?')).text,/panel 2 of 2/);
  assert.equal(snapshot.n,1);assert.equal(snapshot.act,0);
});
test('reordering replay controls exposes prerequisites and recomputes cursor limits',async()=>{
  const {snapshot,ask}=fixture();
  snapshot.replay={at:44,end:45};
  await ask('preview controls: exit replay then step forward 5 candles');
  const swap=await ask('swap steps one and two');
  assert.match(swap.text,/1\. Step forward by up to 1 replay candle[\s\S]*2\. Exit replay/);
  const short=await ask('preview up to step one');
  assert.doesNotMatch(short.text,/Exit replay/);
  assert.equal(snapshot.replay.at,44);
});
test('two omissions renumber remaining switches and empty or invalid edits preserve the last preview',async()=>{
  const {ask}=fixture();
  await ask('preview controls: hide volume then zoom in then show volume');
  assert.match((await ask('omit steps 1 and 2')).text,/1\. No change needed for volume/);
  assert.match((await ask('skip step one')).text,/leave no steps/);
  assert.equal((await ask('swap steps 1 and 4')).ok,false);
  assert.match((await ask('repeat that preview')).text,/1\. No change needed for volume/);
});
test('navigation stays last and blocked edits leave prior order intact',async()=>{
  const {ask}=fixture();
  await ask('preview controls: zoom in then open studio');
  assert.equal((await ask('swap step 1 with step 2')).ok,false);
  assert.match((await ask('explain step 1')).text,/Zoom in/);
});
test('stale, replaced and cancelled edits never replace a newer projection',async()=>{
  const {ask,queue,scope,snapshot}=fixture();
  for(const change of [()=>{snapshot.tf='4h';},()=>C.drop(scope),()=>ask('omit step one')]){
    await ask('preview controls: show two charts then zoom in');
    const pending=queue('skip step two');
    await change();
    assert.equal((await pending.run()).ok,false);
  }
  await ask('preview controls: show two charts then zoom in');
  assert.equal((await queue('skip step one',()=>true).run()).ok,false);
});
test('revisions preserve the original expiry deadline',async t=>{
  const {ask}=fixture();let tick=Date.UTC(2026,11,31,12);
  t.mock.method(Date,'now',()=>tick);
  await ask('preview controls: zoom in then hide volume');
  tick+=119000;
  await ask('omit step two');
  tick+=2000;
  assert.match((await ask('restore original preview')).text,/out of date/);
});
