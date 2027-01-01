import {test} from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import talk from '../assets/saturn-talk.js';
import desk from '../assets/pet-desk.js';
import tasks from '../assets/pet-tasks.js';

function speaker(first){
  const c=talk.conversation({desk,tasks});
  const say=q=>c.say(voice.fix(q));
  say(first);
  return say;
}
test('add a missing timeframe to a fresh chart then correct only its market',()=>{
  const say=speaker('open gold');
  assert.deepEqual(say('actually make that 15 minutes').steps,[{do:'chart',market:'xau',frame:'15m'}]);
  assert.deepEqual(say('sorry I meant silver').steps,[{do:'chart',market:'xag',frame:'15m'}]);
});
test('spoken chart corrections can specify a market and timeframe together',()=>{
  for(const q of ['sorry I meant silver on 15 minutes','actually silver 15m','no, silver on the fifteen minute chart']){
    const say=speaker('open gold 5m');
    assert.deepEqual(say(q).steps,[{do:'chart',market:'xag',frame:'15m'}],q);
  }
  assert.deepEqual(speaker('open gold 5m')('actually make that a 15 minute chart').steps,[{do:'chart',market:'xau',frame:'15m'}]);
});
test('chart followups do not replay stale actions, competing fields or refusals',()=>{
  for(const q of ['actually make that 15 minutes cancel','sorry I meant silver on 15 minutes abort','actually gold and silver 15m','sorry I meant silver 5m or 15m','actually make that 15 minutes and approve']){
    assert.equal(speaker('open gold')(q).steps,undefined,q);
  }
  const say=speaker('open gold');
  say('tell me a story about the sea');
  assert.equal(say('actually make that 15 minutes').steps,undefined);
  for(const first of ['set an alert for gold at 2300','open gold and silver','open gold 5m and add ema 20']){
    assert.equal(speaker(first)('sorry I meant silver on 15 minutes').steps,undefined,first);
  }
});
