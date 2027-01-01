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
const preview='preview controls: zoom in then hide volume then zoom out';
const inspect='what changed since the screen preview?';

const priority='which steps need attention first?';
test('a changed screen prioritises the blocker and separates skipped steps',async()=>{
  const {ask,screen,reads}=fixture();
  await ask('preview controls: hide volume then zoom in then zoom out');
  screen.bars=0;
  await ask(inspect);
  const n=reads();
  const advice=await ask(priority);
  assert.equal(reads(),n+1);
  assert.match(advice.text,/Check step 2 first.*loaded candles.*still unchecked/);
  assert.match((await ask('how can I fix that?')).text,/Wait for chart history/);
  const prefix=await ask('what can still run before the blocker?');
  assert.match(prefix.text,/Step 1 — Hide volume/);
  assert.doesNotMatch(prefix.text,/Zoom/);
  assert.match((await ask('what if we skip the blocked step?')).text,/stop at original step 3/);
  assert.match((await ask('preview those controls again')).text,/2\. Blocked/);
  assert.equal(screen.vol,true);
});
test('a cleared blocker flags newly reachable work and the changed destination',async()=>{
  const {ask,screen}=fixture();
  Object.assign(screen,{n:2,bars:0});
  await ask('preview controls: zoom in then select panel two');
  screen.bars=120;
  await ask(inspect);
  assert.match((await ask(priority)).text,/Recheck step 1.*2 more steps.*\nVerify the changed destination.*panel 2/);
  assert.match((await ask('preview a fix')).text,/no remaining blocker/);
  assert.equal(screen.act,0);
});
test('a read-only variant drops only redundant actions and preserves original positions',async()=>{
  const {ask,screen}=fixture();
  await ask(preview);
  screen.vol=false;
  await ask(inspect);
  assert.match((await ask(priority)).text,/Already satisfied at step 2/);
  const reduced=await ask('preview without redundant steps');
  assert.match(reduced.text,/Step 1 — Zoom in.*\nStep 3 — Zoom out/);
  assert.doesNotMatch(reduced.text,/volume/);
  assert.match((await ask('repeat the impact')).text,/Step 2 — Hide volume/);
  assert.match((await ask('preview those controls again')).text,/2\. No change needed for volume/);
});
test('replay reorder is shown in full and never replaces the refresh sequence',async()=>{
  const {ask,screen}=fixture();
  screen.replay={at:30,end:100,speed:1,playing:false};
  await ask('preview controls: play replay then start replay');
  screen.replay=null;
  await ask(inspect);
  assert.match((await ask('preview that fix')).text,/Move step 2 before step 1.*\n1\. Start replay.*\n2\. Play replay/);
  assert.match((await ask('preview those controls again')).text,/1\. Blocked.*Start replay first/);
  assert.equal(screen.replay,null);
});
test('skipping a blocked panel cannot redirect the remaining screen steps',async()=>{
  const {ask,screen}=fixture();
  await ask('preview controls: select panel two then hide volume');
  screen.bars++;
  await ask(inspect);
  assert.match((await ask('preview without the blocked step')).text,/another chart/);
  assert.match((await ask('preview a fix')).text,/1\. Arrange 2 panels.*\n2\. Select panel 2/);
  assert.equal(screen.n,1);
});
test('a replay cursor change is relevant without any textual change to the controls',async()=>{
  const {ask,screen}=fixture();
  screen.replay={at:30,end:100,speed:1,playing:false};
  await ask('preview controls: step forward by 5 candles then hide volume');
  screen.replay.at=45;
  await ask(inspect);
  assert.match((await ask('what should I check first?')).text,/finish at candle 50/);
  assert.equal(screen.replay.at,45);
});
test('independent screen changes do not invent problems',async()=>{
  const {ask,screen}=fixture();
  await ask(preview);
  screen.type='renko';
  await ask(inspect);
  assert.match((await ask(priority)).text,/No projected action or destination/);
});
test('superseded advice and a second screen change both invalidate queued alternatives',async()=>{
  const {ask,queue,screen}=fixture();
  await ask(preview);
  screen.bars=0;
  await ask(inspect);
  const abandoned=queue('preview a fix');
  await ask(priority);
  assert.equal((await abandoned.run()).ok,false);
  const pending=queue('what can still run?');
  screen.bars=20;
  assert.match((await pending.run()).text,/screen changed again/);
});
