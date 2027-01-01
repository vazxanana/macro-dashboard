import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const S=require('../assets/saturn-talk.js'),desk=require('../assets/pet-desk.js');
function fixture(){
  let time=5000;
  const talk=S.create({desk,now:()=>time});
  talk.hear();
  talk.did('gold trend private detail','read',{market:'xau',intent:'trend'});
  return {talk,ask(q){talk.hear();return talk.rewrite(q);},advance(ms){time+=ms;}};
}
test('resolve either of two corrected markets by name or ordinal without copying private wording',()=>{
  for(const pick of ['silver','option one','the former','use the first one']){
    const {ask}=fixture();
    ask('wrong symbol');
    const menu=ask('silver or gold');
    assert.match(menu.text,/Which market.*1\. trend for silver.*2\. trend for gold/s);
    assert.doesNotMatch(menu.text,/private detail/);
    assert.match(ask('what is the difference?').text,/Same topic.*Different markets/s);
    assert.match(ask('first?').text,/Nothing refreshed/);
    assert.equal(ask(pick).ask,'trend on silver');
  }
});
test('carry an explicit new market into two topic choices and allow a different topic',()=>{
  const {ask}=fixture();
  ask('both wrong');
  ask('silver');
  assert.match(ask('levels or news').text,/Which topic.*levels for silver.*news for silver/s);
  assert.equal(ask('approve').ask,undefined);
  assert.match(ask('silver').text,/choose one/);
  assert.equal(ask('price').ask,'silver price');
});
test('edit one complete alternative, preserve the other, preview and undo',()=>{
  const {ask}=fixture();
  assert.match(ask('I meant price for silver or gold levels').text,/Which reading/);
  assert.match(ask('change the first one to trend?').text,/would be trend for silver.*price for silver/s);
  assert.match(ask('replace option two with headlines').text,/2\. headlines for gold/);
  assert.match(ask('change first to gold headlines').text,/identical/);
  assert.match(ask('undo change').text,/2\. levels for gold/);
  assert.equal(ask('the levels one').ask,'levels for gold');
});
test('cancel or expire ambiguous repairs without refreshing',()=>{
  for(const stop of ['neither','cancel the correction','stop']){
    const {ask}=fixture();
    ask('wrong topic');ask('price or news');
    assert.equal(ask(stop).ask,undefined);
    assert.equal(ask('second')?.ask,undefined);
  }
  const {ask,advance}=fixture();
  ask('wrong market');ask('gold or silver');
  advance(299999);
  ask('repeat both');
  advance(1);
  assert.match(ask('second').text,/expired/);
});
