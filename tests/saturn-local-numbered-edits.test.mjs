import {test} from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function fixture(panel=1,lengths=[20,1,50]){
  const st={market:'xau',frame:'1h',activeChart:1,layout:2,ready:true};
  const bars=Array.from({length:100},(_,i)=>({time:i*3600,open:2000,high:2010,low:1990,close:2000}));
  const log=[];
  const env={now:()=>100*3600e3,chartState:()=>({...st}),deskCan:()=>true,
    drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,bars:()=>bars}),
    desk:async a=>{log.push(a.do);return [];}};
  const items=lengths.map(n=>({kind:'ma',type:'ema',n}));
  await P.propose(env,{items,panel});
  const ask=q=>P.turn(q,env).run();
  return {ask,env,st,log};
}
test('several edits use original step numbers and share one undo',async()=>{
  const {ask,log}=await fixture(1,[10,1,20,30,40]);
  const r=await ask('remove step two and replace step four with EMA 34');
  assert.equal(r.ok,true);
  assert.match(r.text,/2\. EMA 30/);
  assert.match(r.text,/3\. EMA 34/);
  const old=await ask('undo');
  assert.match(old.text,/2\. EMA 20/);
  assert.match(old.text,/4\. EMA 40/);
  assert.deepEqual(log,[]);
});
test('spoken ranges keep original order and leave panel navigation untouched',async()=>{
  const {ask,log}=await fixture(2,[10,1,20,30,40]);
  const report=await ask('explain steps two through four and last');
  assert.match(report.text,/Step 2 — EMA 10/);
  assert.match(report.text,/Step 5 — EMA 40/);
  const result=await ask('keep only steps five and two');
  assert.match(result.text,/1\. Go to panel 2/);
  assert.match(result.text,/2\. EMA 10/);
  assert.match(result.text,/3\. EMA 40/);
  assert.deepEqual(log,[]);
});
test('unsafe or contradictory lists do not partially edit a preview',async()=>{
  const {ask,log}=await fixture(2,[10,20,30]);
  for(const q of ['drop steps 2 to 4','remove steps 1 and 3','keep steps 4 through 2',
    'remove step 2 then replace step 2 with EMA 34','drop step 2 and replace step 8 with EMA 34',
    'replace step 2 with EMA 34 and replace step 3 with EMA 34','keep steps 2 and 4 and approve',
    'remove steps two and three?','change step two to 4h']){
    assert.equal((await ask(q)).ok,false,q);
  }
  assert.match((await ask('explain steps 2-4')).text,/EMA 10[\s\S]*EMA 20[\s\S]*EMA 30/);
  assert.deepEqual(log,[]);
});
test('history reports actual removals without calling shifted steps replacements',async()=>{
  const {ask}=await fixture(1,[10,20,30,40]);
  await ask('drop steps one and three');
  const diff=await ask('what changed?');
  assert.match(diff.text,/Removed item 1 — EMA 10/);
  assert.match(diff.text,/Removed item 3 — EMA 30/);
  assert.doesNotMatch(diff.text,/EMA (?:20|40)/);
});
test('blocked parts are skipped when mapping visible step numbers',async()=>{
  const {ask,log}=await fixture();
  assert.match((await ask('explain step two')).text,/EMA 50/);
  assert.match((await ask('replace step two with EMA 34')).text,/2\. EMA 34/);
  assert.match((await ask('undo')).text,/2\. EMA 50/);
  assert.deepEqual(log,[]);
});
test('panel navigation has a protected number',async()=>{
  const {ask,log}=await fixture(2);
  assert.equal((await ask('remove step 1')).ok,false);
  assert.match((await ask('swap step 2 with step 3')).text,/2\. EMA 50/);
  assert.match((await ask('move step 3 before step 2')).text,/2\. EMA 20/);
  assert.match((await ask('remove step 3')).text,/removed EMA 50/);
  assert.equal((await ask('remove step 2')).ok,false);
  assert.deepEqual(log,[]);
});
test('invalid or mixed edits keep the original numbered preview',async()=>{
  const {ask,log}=await fixture();
  for(const q of ['replace step 2 with EMA 20','remove step 9','remove step 1 and approve','skip step two?'])
    assert.equal((await ask(q)).ok,false);
  assert.match((await ask('show step two')).text,/EMA 50/);
  assert.deepEqual(log,[]);
});
test('queued changes cannot target a later preview or switched chart',async()=>{
  const {ask,env,st,log}=await fixture();
  const pending=P.turn('remove step 2',env);
  await ask('swap step 1 with step 2');
  assert.equal((await pending.run()).ok,false);
  st.activeChart=2;
  assert.equal((await ask('remove step 1')).ok,false);
  assert.deepEqual(log,[]);
});
test('ordinal references are recalculated after each new preview',async()=>{
  const {ask,log}=await fixture(1,[10,20,30,40]);
  assert.match((await ask('remove the penultimate step')).text,/removed EMA 30/);
  assert.match((await ask('replace the last step with EMA 55')).text,/3\. EMA 55/);
  const result=await ask('keep the first and last steps');
  assert.match(result.text,/2\. EMA 55/);
  assert.deepEqual(log,[]);
});
