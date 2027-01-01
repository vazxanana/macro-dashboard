import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

function fixture(){
  const s={n:1,act:0,bars:60,vol:true,syn:{},replay:null};
  let reads=0;
  const fail=()=>assert.fail('A correction must never execute controls');
  const env={page:{hands:{state:()=>{reads++;return s;},layout:fail,fill:fail},pet:{do:fail}},go:fail,get doc(){return fail();}};
  const queue=q=>{
    const turn=C.turn(q,env);
    assert.deepEqual(turn.actions,[]);
    return turn;
  };
  return {env,ask:q=>queue(q).run(),queue,s,reads:()=>reads};
}
const start='Preview controls: zoom in then hide volume then zoom out then show volume';

test('a missing swap partner retains the impact question and offers only other steps',async()=>{
  const {ask}=fixture();
  await ask(start);
  const prompt=await ask('swap step 2 with and explain the impact');
  assert.match(prompt.text,/Swap step 2 with which step/);
  assert.match((await ask('show choices')).text,/Choose|Swap step 2/);
  assert.doesNotMatch((await ask('2')).text,/Swapped steps/);
  const changed=await ask('the second option');
  assert.match(changed.text,/Swapped steps 2 and 3/);
  assert.match(changed.text,/4 of 4 steps would run/);
});
test('recover a missing move source and destination separately',async()=>{
  const {ask}=fixture();
  await ask(start);
  assert.match((await ask('move step nine before step two')).text,/move before step 2/);
  assert.match((await ask('step three')).text,/Moved step 3 before step 2/);
  assert.match((await ask('move step one after')).text,/Move step 1 after/);
  assert.match((await ask('four')).text,/Moved step 1 after step 4/);
});
test('recover a range then undo in one preview revision',async()=>{
  const {ask}=fixture();
  await ask(start);
  assert.match((await ask('skip steps two through nine')).text,/starting at 2/);
  assert.match((await ask('four')).text,/Omitted steps 2 through 4/);
  assert.match((await ask('undo preview edit and explain the impact')).text,/4 of 4 steps would run/);
  assert.match((await ask('skip steps nine through three')).text,/ending at 3/);
  assert.match((await ask('one')).text,/Omitted steps 1 through 3/);
});
test('a repeated omission retains the first step through pause and resume',async()=>{
  const {ask}=fixture();
  await ask(start);
  await ask('omit steps 2 and 2');
  await ask('pause controls review');
  assert.match((await ask('resume controls review')).text,/along with step 2/);
  assert.match((await ask('four')).text,/Omitted steps 2 and 4/);
});
test('a speculative reply does not resolve an unfocused omission',async()=>{
  const {ask}=fixture();
  await ask(start);
  await ask('skip that step');
  assert.doesNotMatch((await ask('step 2?')).text,/Omitted/);
  assert.match((await ask('two')).text,/Omitted step 2/);
});
test('a short reply cannot survive cancellation or a changed screen',async()=>{
  const {ask,queue,s}=fixture();
  await ask(start);
  await ask('swap step 1');
  const delayed=queue('2');
  await ask('never mind');
  assert.equal((await delayed.run()).ok,false);
  await ask('stop after step nine');
  const stale=queue('step 2');
  s.bars=90;
  assert.equal((await stale.run()).ok,false);
});
test('new questions supersede even a queued reply to the same preview',async()=>{
  const {ask,queue}=fixture();
  await ask(start);
  await ask('omit steps 1 and 8');
  const old=queue('step two');
  await ask('swap step three');
  assert.equal((await old.run()).ok,false);
  assert.match((await ask('one')).text,/Swapped steps 3 and 1/);
});

test('short-answer priority requires a visible matching question in the active review',async()=>{
  const {env,ask}=fixture();
  await ask(start);
  const prompt=await ask('swap step 2');
  assert.equal(C.ownsStepReply('step three',env,prompt.text),true);
  assert.equal(C.ownsStepReply('step three',env,'A different question'),false);
  assert.equal(C.ownsStepReply('approve',env,prompt.text),false);
  const options=await ask('show choices');
  assert.equal(C.ownsStepReply('the last one',env,options.text),true);
  await ask('pause controls review');
  assert.equal(C.ownsStepReply('the last one',env,options.text),false);
});
