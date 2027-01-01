import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const S=require('../assets/saturn-talk.js'),desk=require('../assets/pet-desk.js');
function fixture(){
 let time=1000;
 const talk=S.create({desk,now:()=>time});
 function read(market,intent){
  talk.hear();talk.did((market==='xau'?'gold':'silver')+' '+intent+' private detail','read',{market,intent});
  time+=10000;
 }
 function ask(q){
  talk.hear();
  const reply=talk.rewrite(q);
  assert.doesNotMatch(JSON.stringify(reply??{}),/private detail/);
  return reply;
 }
 read('xau','trend');read('xag','levels');read('xau','trend');read('xag','price');
 return {ask,read,talk,advance(ms){time+=ms;}};
}
test('step through repeat readings by actual occurrence with named or relative filters',()=>{
 const {ask}=fixture();
 assert.match(ask('what did we check first?').text,/trend for gold 40 seconds/);
 assert.match(ask('next one with the same market and topic').text,/trend for gold 20 seconds/);
 assert.match(ask('previous reading for silver').text,/levels for silver/);
 assert.match(ask('no, I meant the next one with a different market').text,/trend for gold 20 seconds/);
 assert.match(ask('first one for levels').text,/levels for silver/);
 assert.match(ask('last reading for trend on gold').text,/trend for gold 20 seconds/);
 assert.match(ask('where am I in the history?').text,/Reading 3 of 4/);
});
test('return to starting point, traverse selection history, discard redo branch only on a new move',()=>{
 const {ask}=fixture();
 ask('what did I check last');
 ask('previous one');ask('previous one');
 assert.match(ask('return to the reading we started from').text,/price for silver/);
 assert.match(ask('undo history move').text,/levels for silver/);
 assert.match(ask('how long ago was that?').text,/30 seconds/);
 assert.match(ask('redo history move').text,/price for silver/);
 ask('undo reading selection');
 ask('previous one');
 assert.match(ask('redo history move').text,/No history move/);
 assert.match(ask('previous one').text,/kept trend for gold/);
 assert.match(ask('refresh that reading').ask,/^trend on gold$/);
});
test('compare only the questions and recombine canonical fields on explicit request',()=>{
 for(const [q,target] of [['check that for silver','trend on silver'],['refresh it with the latest topic','gold price'],['revisit that one with the last market','trend on silver'],['refresh this reading using levels','levels for gold']]){
  const {ask}=fixture();
  ask('what did we check first');
  assert.match(ask('compare that with the latest reading').text,/Different market and topic.*requests only/);
  assert.equal(ask(q).ask,target);
 }
});
test('no hidden actions in replacements, no stale reference after expiry, cancellation or interruption',()=>{
 const {ask,advance,read,talk}=fixture();
 ask('what did we check first');
 assert.equal(ask('refresh it with silver and delete my notes')?.ask,undefined);
 ask('what did we check first');
 advance(260000);
 assert.match(ask('check that again').text,/expired/);
 ask('what did we check first');
 assert.match(ask('drop the history selection').text,/dropped/);
 assert.equal(ask('refresh that reading')?.ask,undefined);
 ask('what did we check first');
 read('xau','news');
 assert.equal(ask('refresh that reading')?.ask,undefined);
 ask('what did we check first');
 talk.reset();
 assert.equal(ask('refresh that reading')?.ask,undefined);
});
