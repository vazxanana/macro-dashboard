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
test('a wrong symbol prompts for just the market and reuses the reading',()=>{
  const {ask}=fixture();
  assert.match(ask('No, wrong symbol').text,/market.*trend.*gold/);
  assert.match(ask('which market again?').text,/market.*trend.*gold/);
  assert.equal(ask('silver').ask,'trend on silver');
});
test('a wrong topic keeps the original instrument',()=>{
  const {ask}=fixture();
  assert.match(ask('you picked the wrong topic').text,/gold instead of trend/);
  assert.match(ask('what were my options?').text,/daily range/);
  assert.equal(ask('daily range please').ask,'daily range of gold');
});
test('changing the field under discussion replaces an unanswered clarification',()=>{
  const {ask}=fixture();
  ask('wrong market');
  ask('actually wrong reading');
  assert.equal(ask('headlines').ask,'gold headlines');
});
test('ambiguous answers, duplicate fields and unrelated fields leave correction open',()=>{
  for(const answer of ['silver or gold','gold','levels','silver and approve','both']){
    const {ask}=fixture();
    ask('wrong instrument');
    assert.match(ask(answer).text,/Which market/);
    assert.equal(ask('silver').ask,'trend on silver');
  }
});
test('direct substitutions and retained fields use canonical wording',()=>{
  for(const [q,expected] of [
    ['change gold to silver','trend on silver'],
    ['replace trend with levels','levels for gold'],
    ['keep gold but show me headlines instead','gold headlines'],
    ['keep the trend and use silver','trend on silver']
  ])assert.equal(fixture().ask(q).ask,expected);
});
test('mixed approvals, absent references and inconsistent field types cannot substitute',()=>{
  for(const q of ['change silver to gold','replace gold with levels','change trend to price and approve','keep gold and use silver'])
    assert.equal(fixture().ask(q)?.ask,undefined);
});
test('the original deadline, reset, cancellation and unrelated detours invalidate the prompt',()=>{
  for(const mode of ['expired','clock','reset','cancel','detour']){
    const {talk,ask,advance}=fixture();
    ask('wrong market');
    if(mode==='expired'){advance(299999);ask('which market again?');advance(1);}
    if(mode==='clock')advance(-1);
    if(mode==='reset')talk.reset();
    if(mode==='cancel')ask('I changed my mind');
    if(mode==='detour')ask('hello');
    assert.equal(ask('silver')?.ask,undefined);
  }
});
