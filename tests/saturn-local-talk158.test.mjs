import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const S=require('../assets/saturn-talk.js'),desk=require('../assets/pet-desk.js');
function fixture(){
  let time=5000;
  const talk=S.create({desk,now:()=>time});
  function read(q,market,intent){
    talk.hear();talk.did(q,'read',{market,intent});
  }
  function ask(q){
    talk.hear();
    const reply=talk.rewrite(q);
    assert.deepEqual(Object.keys(reply),['text']);
    assert.doesNotMatch(reply.text,/private detail/);
    return reply.text;
  }
  read('gold trend private detail','xau','trend');
  time+=61000;
  read('silver levels','xag','levels');
  time+=2000;
  read('gold trend private detail','xau','trend');
  return {ask,read,talk,advance(ms){time+=ms;}};
}
test('walk the reading history in both directions and keep the selected timestamp',()=>{
  const {ask}=fixture();
  assert.match(ask('what did we check before gold?'),/levels for silver 2 seconds ago/);
  assert.match(ask('and before that?'),/trend for gold 1 minute 3 seconds ago/);
  assert.match(ask('how long ago was that?'),/1 minute 3 seconds ago/);
  assert.match(ask('after that'),/levels for silver/);
  assert.match(ask('what did I look at after that?'),/trend for gold just now/);
  assert.match(ask('and after that'),/no later/);
});
test('history retains repeated questions and counts exact topics separately',()=>{
  const {ask,read}=fixture();
  read('gold price','xau','price');
  assert.match(ask('what did we review in order?'),/trend for gold → levels for silver → trend for gold → price for gold/);
  assert.match(ask('how many times did we check gold'),/count 3/);
  assert.match(ask('how many times did we check trend on gold'),/count 2/);
  assert.match(ask('what did we check first'),/trend for gold/);
  assert.match(ask('how many times did we check that'),/count 2/);
  assert.match(ask('what did we check last'),/price for gold/);
  assert.match(ask('which market did we check most often'),/gold 3 times/);
});
test('expiry never shifts a conversation pointer onto a different reading',()=>{
  const {ask,advance,talk}=fixture();
  ask('what did we check first');
  advance(237000);
  assert.match(ask('after that'),/expired/);
  assert.match(ask('which market did we check most'),/tie/);
  assert.match(ask('when did we check silver'),/3 minutes 59 seconds/);
  talk.reset();
  assert.match(ask('how long ago did we check gold'),/no single-market/);
});
test('exclude alerts and conflicting targets, cap retained readings and discard future timestamps',()=>{
  const {ask,read,advance}=fixture();
  read('set an alert for silver','xag','price');
  assert.match(ask('how many times did we check silver'),/count 1/);
  assert.match(ask('when did we check gold and silver'),/single market/);
  for(let i=0;i<15;i++)read('silver levels','xag','levels');
  assert.match(ask('how many times did we check silver'),/count 12/);
  advance(-1000);
  assert.match(ask('when did we check silver'),/no single-market/);
});
