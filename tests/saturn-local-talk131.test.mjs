import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const S=require('../assets/saturn-talk.js'),desk=require('../assets/pet-desk.js');
function fixture(){
  let time=1000;
  const talk=S.create({desk,now:()=>time});
  const read=(market='xau',intent='trend',other)=>{talk.hear();talk.did('private note','read',{market,intent,other});};
  const ask=q=>{talk.hear();return talk.rewrite(q);};
  return {talk,read,ask,advance:ms=>{time+=ms;}};
}
test('an interrupted reading returns only a canonical fresh lookup after a detour',()=>{
  const {ask,read}=fixture();
  read();
  assert.doesNotMatch(ask('pause this reading').text,/private/);
  read('xag','price');
  assert.match(ask('what did we pause?').text,/trend for gold/);
  assert.equal(ask('back to the paused reading').ask,'trend on gold');
  assert.equal(ask('resume the paused reading').ask,undefined);
});
test('an unanswered choice survives an unrelated reading without guessing an answer',()=>{
  const {ask,read}=fixture();
  read('xau','versus','xag');
  ask('compare it with EUR/USD');
  ask('park this comparison');
  read('xag','levels');
  assert.match(ask('continue the parked comparison').text,/gold or silver/);
  assert.deepEqual(desk.parse(ask('the second one').ask),{intent:'versus',market:'xag',other:'eurusd'});
});
test('the selected topic survives a pause before a market clarification',()=>{
  const {ask,read}=fixture();
  read('xau','versus','xag');
  ask('trend for the other one');
  ask('pause the market question');
  read('xag','news');
  assert.match(ask('resume the interrupted question').text,/trend.*gold or silver/);
  assert.equal(ask('the first one').ask,'trend on gold');
});
test('replacing a paused reading requires a separate request',()=>{
  const {ask,read}=fixture();
  read();ask('pause this reading');read('xag','price');
  assert.match(ask('pause this reading').text,/holding trend for gold/);
  ask('replace the paused reading');
  assert.equal(ask('resume the paused reading').ask,'silver price');
});
test('the source deadline survives inspection, and reset or cancellation clears the bookmark',()=>{
  for(const mode of ['expired','reset','cancel','clock']){
    const {talk,ask,advance,read}=fixture();
    read();ask('pause this reading');
    advance(299999);ask('where did we pause?');
    if(mode==='expired')advance(1);
    if(mode==='clock')advance(-300000);
    if(mode==='reset')talk.reset();
    if(mode==='cancel')ask('discard the paused reading');
    assert.equal(ask('resume the paused reading').ask,undefined);
  }
});
test('commands cannot be bookmarked as market readings',()=>{
  const {talk,ask}=fixture();
  talk.hear();talk.did('set an alert for gold at 2300','do');
  assert.match(ask('pause this reading').text,/no recent market reading/);
  assert.equal(ask('resume the paused reading').ask,undefined);
});
