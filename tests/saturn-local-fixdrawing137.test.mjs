import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

async function setup(){
  let now=10000;
  const fail=()=>assert.fail('a clarification cannot apply a setup');
  const env={now:()=>now,onDesk:()=>true,load:()=>({}),alerts:()=>[],snap:()=>'[]',desk:fail,chart:fail};
  const queue=text=>T.planContext(text,env)||T.plan(text);
  const say=async text=>(await T.run(queue(text),env)).text;
  await say('Set up gold 1h with EMA 20 and ATR 10 and EMA 50 and RSI');
  return {say,queue,env,tick:ms=>now+=ms};
}
test('ordinal among matching studies differs from the setup step number',async()=>{
  const {say}=await setup();
  assert.match(await say('change EMA to 30'),/step 1 \(EMA 20\).*step 3 \(EMA 50\)/);
  assert.match(await say('step two'),/More than one/);
  assert.match(await say('the second one'),/EMA 20, ATR 10, EMA 30, RSI period missing/);
  assert.match(await say('14'),/Preview only.*EMA 30.*RSI 14/is);
});
test('a spoken original period resumes all edits together and undo restores both',async()=>{
  const {say}=await setup();
  await say('actually, make that silver on fifteen minutes and change EMA to thirty');
  assert.match(await say('what do you have so far'),/Gold 1h, EMA 20, ATR 10, EMA 50/);
  assert.match(await say('EMA fifty'),/Silver 15m, EMA 20, ATR 10, EMA 30/);
  assert.match(await say('undo last correction'),/Gold 1h, EMA 20, ATR 10, EMA 50/);
});
test('questions, unlabelled numbers and approval cannot select a study',async()=>{
  const {say}=await setup();
  await say('change EMA to 30');
  for(const q of ['step 3?','50','both','apply chart setup','which studies again?'])
    assert.match(await say(q),/More than one/);
  assert.match(await say('cancel correction'),/Which period for RSI/);
  assert.match(await say('14'),/EMA 20.*EMA 50.*RSI 14/s);
});
test('old answers cannot target a replacement ambiguity',async()=>{
  const {say,queue,env}=await setup();
  await say('change EMA to 30');
  const delayed=queue('step 1');
  await say('change EMA to 60');
  assert.match((await T.run(delayed,env)).text,/selection changed/);
  assert.match(await say('step 3'),/EMA 20, ATR 10, EMA 60/);
});
test('review never renews the original setup deadline',async()=>{
  const {say,tick}=await setup();
  await say('change EMA to 30');
  tick(29999);
  assert.match(await say('show choices'),/More than one/);
  tick(1);
  assert.match(await say('first'),/no current question/);
});
test('a duplicate period cannot publish the other parts of a compound correction',async()=>{
  const {say}=await setup();
  await say('actually, make that silver on fifteen minutes and change EMA to 50');
  assert.match(await say('step one'),/duplicate/i);
  assert.match(await say('read back the setup'),/Gold 1h, EMA 20, ATR 10, EMA 50/);
});
