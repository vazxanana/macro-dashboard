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

test('use a single updated screen snapshot and the latest displayed step order',async()=>{
  const {ask,screen,reads}=fixture();
  await ask(preview);
  await ask('omit step one');
  screen.vol=false;
  const n=reads();
  const result=await ask(inspect);
  assert.equal(reads(),n+1);
  assert.match(result.text,/Step 1 — Hide volume\. → No change needed for volume/);
  assert.doesNotMatch(result.text,/Zoom in/);
  assert.match((await ask('what changed for step two?')).text,/same projected action/);
  assert.match((await ask('which steps are affected?')).text,/Step 1 — Hide volume/);
  assert.match((await ask('preview those controls again')).text,/1\. No change needed for volume/);
});
test('new blockers explain the skipped tail without suggesting an old correction',async()=>{
  const {ask,screen}=fixture();
  await ask(preview);
  screen.bars=0;
  const {text}=await ask('what changed since I asked about the screen?');
  assert.match(text,/no blocker → blocked at step 1\. 0 of 3/);
  assert.match(text,/Step 2 — Hide volume\. → Skipped after step 1/);
  assert.doesNotMatch(text,/how can I fix that/);
  assert.match((await ask('what changed at screen step 3?')).text,/Skipped after step 1/);
  assert.equal((await ask('what changed for step 4?')).ok,false);
});
test('a restored feed can make a blocked panel destination reachable',async()=>{
  const {ask,screen}=fixture();
  screen.n=2;
  screen.bars=0;
  await ask('preview controls: zoom in then select panel two');
  screen.bars=120;
  const report=await ask(inspect);
  assert.match(report.text,/blocked at step 1 → no blocker/);
  assert.match(report.text,/Destination — You would be on panel 1 of 2\. → You would be on panel 2/);
  assert.equal(screen.act,0);
});
test('independent changes show safe labels and distinguish settings from action effects',async()=>{
  const {ask,screen}=fixture();
  await ask(preview);
  Object.assign(screen,{type:'renko',pct:true,fromTime:110,toTime:230});
  const result=await ask(inspect);
  assert.match(result.text,/UTC 1970-01-01 00:01:40.*1970-01-01 00:03:50/);
  assert.match(result.text,/candles → Renko.*linear → percentage/);
  assert.match(result.text,/projected steps and blockers are unchanged/);
});
test('replay cursor projections do not advance the live replay',async()=>{
  const {ask,screen}=fixture();
  screen.replay={at:30,end:100,speed:1,playing:false};
  await ask('preview controls: step forward by 5 candles then hide volume');
  screen.replay.at=45;
  const {text}=await ask(inspect);
  assert.match(text,/Projected replay cursor — 35 → 50/);
  assert.equal(screen.replay.at,45);
});
test('new screen targets and unrecognised style labels cannot leak page strings',async()=>{
  const {ask,screen}=fixture();
  await ask(preview);
  screen.type='private string';
  assert.doesNotMatch((await ask(inspect)).text,/private string/);
  await ask('preview those controls again');
  screen.k='private market';
  assert.doesNotMatch((await ask(inspect)).text,/private market|Expected impact|projected steps|Hide volume/);
});
test('an impact follow-up cannot reuse a superseded screen',async()=>{
  const {ask,screen,queue}=fixture();
  await ask(preview);
  screen.vol=false;
  await ask(inspect);
  const old=queue('which steps were affected?');
  screen.bars=0;
  const changed=await old.run();
  assert.equal(changed.ok,false);
  assert.doesNotMatch(changed.text,/Hide volume|Expected impact/);
});
test('impact questions do not extend the initial two minute review',async t=>{
  let now=Date.UTC(2026,4,4,14);
  t.mock.method(Date,'now',()=>now);
  const {ask,screen}=fixture();
  await ask(preview);
  screen.vol=false;
  now+=119000;
  await ask(inspect);
  now+=1000;
  assert.match((await ask('repeat the impact')).text,/two-minute review window/);
});
