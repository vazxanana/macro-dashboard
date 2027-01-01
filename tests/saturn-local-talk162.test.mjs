import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const S=require('../assets/saturn-talk.js'),desk=require('../assets/pet-desk.js');
function fixture(){
 let time=1000;
 const talk=S.create({desk,now:()=>time});
 const read=(intent='trend')=>{
  talk.hear();
  talk.did(intent==='versus'?'gold vs silver private note':'gold private note','read',{market:'xau',intent,other:'xag'});
 };
 const ask=q=>{
  talk.hear();
  const r=talk.rewrite(q);
  assert.doesNotMatch(JSON.stringify(r??{}),/private note/);
  return r;
 };
 return {talk,ask,read,advance:ms=>time+=ms};
}
test('informal market questions route to canonical readings with no transcript replay',()=>{
 const {ask,read}=fixture();
 for(const [q,expected] of [
  ["Saturn, so where’s it sitting right now?",'gold price'],
  ["what's moving it?",'why is gold moving'],
  ['which way is it headed?', 'trend on gold'],
  ["how wide is its range?",'daily range of gold'],
  ['where are the key levels on that one?', 'levels for gold'],
  ['anything new on it?', 'news for gold']
 ]){
  read();assert.equal(ask(q)?.ask,expected,q);
 }
 assert.equal(ask("what's silver going for?")?.ask,'silver price');
});
test('ambiguous overview keeps known fields and resolves a corrected request',()=>{
 const {ask}=fixture();
 assert.match(ask("how’s gold doing?").text,/For gold.*price, trend/);
 assert.match(ask('not sure').text,/For gold/);
 assert.equal(ask('no, I meant silver, trend').ask,'trend on silver');
 assert.match(ask('what is silver doing?').text,/For silver/);
 assert.equal(ask('just the direction').ask,'trend on silver');
});
test('comparison pronouns can be resolved in either order without favoring the first side',()=>{
 const {ask,read}=fixture();
 read('versus');
 assert.match(ask('what is driving it?').text,/Which market.*gold.*silver/);
 assert.equal(ask('the latter').ask,'why is silver moving');
 read('versus');
 assert.match(ask('how does it look?').text,/Which market/);
 assert.match(ask('trend').text,/Which market for trend/);
 assert.equal(ask('first').ask,'trend on gold');
 read('versus');
 assert.match(ask('how is it doing?').text,/Which market/);
 assert.equal(ask('second one, price').ask,'silver price');
 read('versus');
 assert.equal(ask('which way is the other one going?').ask,'trend on silver');
});
test('menus have an absolute expiry, support cancellation and cannot forward hidden actions',()=>{
 const {ask,read,talk,advance}=fixture();
 read();advance(295000);
 assert.match(ask('how is it looking?').text,/For gold/);
 advance(5000);assert.match(ask('trend').text,/expired/);
 ask("how's gold looking?");assert.match(ask('never mind').text,/dropped/);
 ask("how's gold looking?");talk.reset();
 assert.notEqual(ask('trend')?.ask,'trend on gold');
 for(const q of ["what's gold going for then buy silver","how is gold and silver doing","where is gold at then draw demand"])
  assert.equal(ask(q)?.ask,undefined);
});
