import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const S=require('../assets/saturn-talk.js'),desk=require('../assets/pet-desk.js');

function fixture(){
  let at=1000;
  const talk=S.create({desk,now:()=>at});
  const read=(market,intent,q)=>{talk.hear();talk.did(q,'read',{market,intent});};
  const ask=q=>{talk.hear();return talk.rewrite(q);};
  read('xau','trend','gold trend private detail');
  return {talk,read,ask,advance:ms=>{at+=ms;}};
}
test('read back the canonical interpretation and repair both fields in either order',()=>{
  for(const [a,b] of [['silver','levels'],['levels','silver']]){
    const {ask}=fixture();
    const reply=ask('you misunderstood me').text;
    assert.match(reply,/trend for gold/);
    assert.doesNotMatch(reply,/private detail/);
    assert.match(ask('both wrong').text,/correct both/);
    assert.match(ask(a).text,new RegExp(a));
    assert.equal(ask(b).ask,'levels for silver');
  }
});
test('changing one part keeps the other unresolved until a clear response',()=>{
  const {ask}=fixture();
  ask('wrong market and topic');
  ask('silver');
  assert.match(ask('actually gold').text,/gold/);
  assert.match(ask('trend or levels').text,/Which topic/);
  assert.match(ask('approve').text,/Which topic/);
  assert.equal(ask('news').ask,'news for gold');
});
test('clarification lifetime belongs to the original reading and cancellation ends the repair',()=>{
  const {ask,advance}=fixture();
  ask('both wrong');ask('silver');
  advance(300000);
  assert.match(ask('levels').text,/fresh check/);
  const other=fixture();
  other.ask('both wrong');other.ask('price');
  assert.match(other.ask('cancel the correction').text,/dropped/);
  assert.equal(other.ask('silver')?.ask,undefined);
});
test('an earlier topic or market uses the current complementary field and needs an explicit choice',()=>{
  for(const [field,expected] of [['topic','trend on silver'],['market','levels for gold'],['reading','trend on gold']]){
    const {ask,read}=fixture();
    read('xag','levels','silver levels');
    const menu=ask('No, I meant the earlier '+field);
    assert.equal(menu.ask,undefined);
    assert.doesNotMatch(menu.text,/private detail/);
    assert.equal(ask('the first one').ask,expected);
  }
});
test('deduplicate readings without changing numbering when an item expires',()=>{
  const {ask,advance,read}=fixture();
  advance(120000);
  read('xag','trend','silver trend');
  read('xag','trend','trend on silver');
  read('xau','levels','gold levels');
  const menu=ask('show my recent readings');
  assert.match(menu.text,/1\. levels for gold.*2\. trend for silver.*3\. trend for gold/s);
  assert.match(ask('trend').text,/unambiguous/);
  assert.match(ask('first and second').text,/unambiguous/);
  advance(180000);
  assert.match(ask('third').text,/3\. expired/);
  assert.equal(ask('second').ask,'trend on silver');
});
test('a performed action cannot be offered as a reading, and resetting drops choices',()=>{
  const {talk,ask}=fixture();
  talk.hear();talk.did('set a gold alert at 3100','do');
  assert.equal(ask('I meant the previous reading')?.ask,undefined);
  const next=fixture();
  next.ask('show my recent readings');
  next.talk.reset();
  assert.equal(next.ask('one')?.ask,undefined);
});
