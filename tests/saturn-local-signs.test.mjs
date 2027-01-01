import {test} from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import talk from '../assets/saturn-talk.js';
import desk from '../assets/pet-desk.js';
import tasks from '../assets/pet-tasks.js';

function chat(){
  const calls=[];
  const c=talk.conversation({desk,tasks:{plan(q,last){calls.push(q);return tasks.plan(q,last)}}});
  return {calls,say:q=>c.say(voice.fix(q))};
}
test('spoken negative prices and signed currency are clarified before planning',()=>{
  for(const price of ['minus 2300','negative 2300','-$2,300.50','-£2300','− € 2300','$-2300','-USD 2300','minus $2300']){
    const {calls,say}=chat();
    const answer=say('alert me when gold hits '+price);
    assert.equal(calls.length,0,price);
    assert.match(answer.text,/exact alert price/i,price);
    assert.equal(answer.steps,undefined);
    assert.equal(say('alert me when gold hits $2,300.50').steps[0].price,2300.5);
  }
});
test('withdrawals at the end of chart or alert commands prevent planning',()=>{
  for(const prefix of ['alert me when gold hits 2300','open gold 5m','show gold h four']){
    for(const suffix of ['I changed my mind','abort','cancel this one','cancel that one please!','I’ve changed my mind']){
      const {calls,say}=chat();
      say('open silver 1h');
      const n=calls.length,q=prefix+' '+suffix;
      const answer=say(q);
      assert.equal(calls.length,n,q);
      assert.match(answer.text,/not acted/i,q);
      assert.equal(answer.steps,undefined);
    }
  }
});
