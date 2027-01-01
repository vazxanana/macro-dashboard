import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const S=require('../assets/saturn-talk.js'),desk=require('../assets/pet-desk.js');
function fixture(){
  let time=5000;
  const talk=S.create({desk,now:()=>time});
  const ask=q=>{talk.hear();return talk.rewrite(q);};
  const read=()=>{talk.hear();talk.did('gold trend private note','read',{market:'xau',intent:'trend'});};
  return {talk,ask,read,advance(ms){time+=ms;}};
}
test('fold corrected markets and topics before any completed reading',()=>{
  const {ask}=fixture();
  assert.equal(ask('Saturn, check the price of gold, sorry, um, silver. Actually levels please').ask,'levels for silver');
  assert.equal(ask('gold trend — wait I meant silver — no, daily range').ask,'daily range of silver');
  assert.equal(ask('show me news for silver, let me rephrase, price gold').ask,'gold price');
  assert.equal(ask('gold news actually silver headlines').ask,'silver headlines');
});
test('spoken corrections use exact desk vocabulary and exclude prior private text',()=>{
  for(const [q,target] of [['nah, erm, X A G U S D','trend on silver'],['what I meant was nas one hundred','trend on nasdaq 100'],['um, sorry, I meant silver, actually news','news for silver']]){
    const {ask,read}=fixture();
    read();
    const result=ask(q);
    assert.equal(result.ask,target);
    assert.doesNotMatch(result.note,/private note/);
  }
});
test('a clipped repair stays pending and never refreshes until specified',()=>{
  const {ask}=fixture();
  assert.match(ask('gold trend, sorry, I meant…').text,/Which part/);
  assert.match(ask('where was I?').text,/trend for gold/);
  assert.equal(ask('silver').ask,'trend on silver');
  assert.match(ask('gold, actually silver').text,/What should I check/);
  assert.equal(ask('the daily range').ask,'daily range of silver');
  assert.match(ask('trend, sorry news').text,/Which market/);
  assert.equal(ask('gold').ask,'news for gold');
  ask('gold price, actually silver, sorry');
  assert.equal(ask('check that reading').ask,'silver price');
});
test('absolute deadlines, cancellation, reset and session changes prevent stale inheritance',()=>{
  const {talk,ask,read,advance}=fixture();
  ask('gold trend, I meant');
  advance(119000);
  ask('what did you hear?');
  advance(1000);
  assert.match(ask('silver').text,/expired/);
  read();advance(299000);
  ask('nah, silver, I mean');
  advance(1000);
  assert.match(ask('price').text,/expired/);
  ask('gold price, sorry');
  assert.match(ask('cancel the correction').text,/dropped/);
  assert.equal(ask('check that reading')?.ask,undefined);
  ask('gold trend, I meant');
  talk.reset();
  assert.equal(ask('check that reading')?.ask,undefined);
});
test('no guessed replacement, no action replay, preserve alternative menus',()=>{
  const {ask,read}=fixture();
  assert.match(ask('gold trend, actually sylva').text,/missed the correction/);
  for(const q of ['gold price sorry silver cancel','delete gold sorry silver','gold trend actually approve silver','gold trend sorry silver or oil'])
    assert.equal(ask(q)?.ask,undefined);
  read();
  assert.match(ask('I meant gold or silver').text,/Which market/);
  assert.equal(ask('second').ask,'trend on silver');
});
