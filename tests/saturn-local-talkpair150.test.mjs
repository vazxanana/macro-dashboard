import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const S=require('../assets/saturn-talk.js'),desk=require('../assets/pet-desk.js');
function pair(){
  let at=1000;
  const talk=S.create({desk,now:()=>at});
  talk.hear();
  talk.did('private wording gold versus silver','read',{intent:'versus',market:'xau',other:'xag'});
  return {ask(q){talk.hear();return talk.rewrite(q);},expire(){at+=300000;},talk};
}
function comparison(reply,market,other){
  assert.doesNotMatch(reply.ask,/private/);
  assert.deepEqual(desk.parse(reply.ask),{intent:'versus',market,other});
}
test('read back the two sides and fill in a replacement without copying earlier text',()=>{
  const p=pair();
  const heard=p.ask('what did you hear?').text;
  assert.match(heard,/gold first and silver second/);
  assert.doesNotMatch(heard,/private/);
  assert.match(p.ask('the second market was wrong').text,/Keeping gold.*replace silver/);
  assert.match(p.ask('which one are we keeping?').text,/Keeping gold/);
  comparison(p.ask('it should be EUR/USD'),'xau','eurusd');
});
test('choose the side then the replacement, or name the market to keep',()=>{
  const p=pair();
  assert.match(p.ask('one side was wrong').text,/first .*gold.*second .*silver/);
  assert.match(p.ask('the former').text,/Keeping silver.*replace gold/);
  comparison(p.ask('EUR/USD'),'eurusd','xag');
  const q=pair();
  assert.match(q.ask('keep gold').text,/replace silver/);
  comparison(q.ask('with EUR/USD'),'xau','eurusd');
});
test('revise a side after an ambiguous or duplicate replacement',()=>{
  const p=pair();
  p.ask('replace the first one');
  assert.match(p.ask('silver').text,/already in the comparison/);
  assert.match(p.ask('EUR/USD or gold').text,/Keeping silver/);
  assert.match(p.ask('approve').text,/replace gold/);
  assert.match(p.ask('actually the other side').text,/Keeping gold/);
  comparison(p.ask('actually EUR/USD'),'xau','eurusd');
});
test('keep the intended order after a pause and require a clear side for a negated choice',()=>{
  const p=pair();
  p.ask('I meant EUR/USD');
  assert.match(p.ask('not gold').text,/keep or replace/);
  comparison(p.ask('keep silver'),'eurusd','xag');
  const q=pair();
  q.ask('change silver');
  assert.match(q.ask('pause this comparison').text,/replacing silver while keeping gold/);
  assert.match(q.ask('resume the paused comparison').text,/replace silver/);
  comparison(q.ask('EUR/USD'),'xau','eurusd');
});
test('never reuse an expired, cancelled, reset or action-bearing reply',()=>{
  for(const mode of ['expired','cancel','reset','mixed']){
    const p=pair();
    p.ask('replace the second');
    if(mode==='expired')p.expire();
    if(mode==='cancel')p.ask('cancel the correction');
    if(mode==='reset')p.talk.reset();
    const answer=p.ask(mode==='mixed'?'EUR/USD and set an alert':'EUR/USD');
    assert.doesNotMatch(answer?.ask||'',/versus/);
  }
});
