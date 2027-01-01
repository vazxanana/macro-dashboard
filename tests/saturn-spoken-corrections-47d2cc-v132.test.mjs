// Synthetic transcripts only. Observe planning calls without running any steps.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import talk from '../assets/saturn-talk.js';
import desk from '../assets/pet-desk.js';
import tasks from '../assets/pet-tasks.js';

function speaker(){
  const plans=[];
  const chat=talk.conversation({desk,tasks:{plan(q,last){
    plans.push(q);
    return tasks.plan(q,last);
  }}});
  const say=q=>chat.say(voice.fix(q));
  function stopped(q,reason){
    const count=plans.length;
    assert.equal(voice.fix(q),q);
    const reply=say(q);
    assert.equal(reply.kind,'words',q);
    assert.match(reply.text,reason,q);
    assert.equal(reply.steps,undefined,q);
    assert.equal(plans.length,count,q);
  }
  return {say,stopped};
}

test('a partial transcription of a price never becomes a numeric alert',()=>{
  for(const price of ['two thousand 300','2 thousand','23 hundred','2300 point fifty',
    'two thousand three hundred','2 million','2300 dot five','2 hundred and 30']){
    speaker().stopped('alert me when gold hits '+price,/exact alert price/i);
  }
  const {say,stopped}=speaker();
  say('gold price');
  stopped('alert me when it hits 2 thousand',/exact alert price/i);
  assert.deepEqual(say('alert me when gold hits 2300.50').steps,
    [{do:'alert',market:'xau',price:2300.5,dir:null}]);
});

test('a single price cannot migrate to a second market',()=>{
  for(const q of ['alert me when gold hits 2300 and silver','alert me when silver hits 29 and gold',
    'set an alert on gold and silver at 2300','alert me when gold hits 2300, silver',
    'alert me when gold hits 2300 and nas 100','alert me when gold hits 2300 and s&p 500',
    'alert me when gold hits 2300 and bitcoin']){
    speaker().stopped(q,/which market/i);
  }
  const {say}=speaker();
  assert.equal(say('alert me when nas 100 hits 20000').steps[0].market,'nas100');
  assert.equal(say('alert me when euro yen hits 160').steps[0].market,'eurjpy');
});

test('withdrawn requests never reach planning, even after a prior chart turn',()=>{
  for(const prefix of ['set an alert on gold at 2300','open gold 5m','show gold h four']){
    for(const end of ['cancel','nope','forget it','hold off','ignore that','cancel this',
      'never mind','please don’t',"please don't",'do not',', cancel that please!']){
      const {say,stopped}=speaker();
      say('open silver 1h');
      stopped(prefix+' '+end,/not acted/i);
    }
  }
});

test('legitimate corrections and explicit cancellation commands remain available',()=>{
  const {say}=speaker();
  say('open gold 5m');
  assert.deepEqual(say('no, I meant silver').steps,[{do:'chart',market:'xag',frame:'5m'}]);
  assert.deepEqual(say('sorry, make that four hours').steps,[{do:'chart',market:'xag',frame:'4h'}]);
  for(const q of ['cancel alerts on gold','cancel my alert','cancel alert on gold at 2300']){
    assert.equal(say(q).steps[0].do,'unalert',q);
  }
});
