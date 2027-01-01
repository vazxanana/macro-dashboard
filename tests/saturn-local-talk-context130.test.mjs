import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const S=require('../assets/saturn-talk.js'),desk=require('../assets/pet-desk.js');
function fixture(pair=true){
  let time=1000;
  const t=S.create({desk,now:()=>time});
  t.hear();
  if(pair)t.did('gold versus silver','read',{intent:'versus',market:'xau',other:'xag'});
  else t.did('gold price','read',{intent:'price',market:'xau'});
  return {ask(q){t.hear();return t.rewrite(q);},expire(){time+=300000;},t};
}
test('a topic survives repeating the choices and answering with an ordinal',()=>{
  const {ask}=fixture();
  assert.match(ask('trend for the other one').text,/trend.*gold or silver/);
  assert.match(ask('what were my options?').text,/gold or silver/);
  assert.equal(ask('the latter').ask,'trend on silver');
});
test('an unrelated market cannot replace an offered choice implicitly',()=>{
  const {ask}=fixture();
  ask('levels for the other market');
  assert.match(ask('EUR/USD').text,/wasn’t in the pair/);
  assert.match(ask('both').text,/gold or silver/);
  assert.equal(ask('I meant gold').ask,'levels for gold');
});
test('a comparison keeps the third market while resolving which one it refers to',()=>{
  const {ask}=fixture();
  assert.match(ask('compare it with EUR/USD').text,/gold or silver/);
  assert.deepEqual(desk.parse(ask('the first one').ask),{intent:'versus',market:'xau',other:'eurusd'});
});
test('repeating the original market does not lose the comparison request',()=>{
  const {ask}=fixture(false);
  ask('compare them');
  assert.match(ask('gold').text,/same market/);
  assert.equal(ask('sorry, silver').ask,'gold versus silver');
});
test('expired, cancelled, reset and mixed replies cannot trigger a pending lookup',()=>{
  for(const mode of ['expired','cancelled','reset','mixed']){
    const {ask,expire,t}=fixture();
    ask('news for the other one');
    if(mode==='expired'){ask('which markets again?');expire();}
    if(mode==='cancelled')ask('neither');
    if(mode==='reset')t.reset();
    assert.equal(ask(mode==='mixed'?'the second one and approve':'the second one')?.ask,undefined);
  }
});
