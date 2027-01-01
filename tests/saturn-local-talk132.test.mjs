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
test('an explicit correction changes one market and preserves the position of the other',()=>{
  for(const q of ['replace the first one with EUR/USD','sorry, EUR/USD instead of gold','not gold, EUR/USD','keep silver and compare it against EUR/USD'])
    comparison(pair().ask(q),'eurusd','xag');
  comparison(pair().ask('change the latter to EUR/USD'),'xau','eurusd');
  comparison(pair().ask('reverse the comparison'),'xag','xau');
});
test('an incomplete correction asks which side to replace and preserves the new market',()=>{
  const {ask}=pair();
  assert.match(ask('actually EUR/USD').text,/replace.*gold or silver/);
  assert.match(ask('which markets again?').text,/replace/);
  comparison(ask('the former'),'eurusd','xag');
});
test('a paused replacement remembers the difference between replacing and comparing',()=>{
  const {ask}=pair();
  ask('I meant EUR/USD');
  assert.match(ask('pause this comparison').text,/replace/);
  assert.match(ask('resume the paused comparison').text,/replace/);
  comparison(ask('silver'),'xau','eurusd');
});
test('duplicates, absent references, mixed actions and withdrawals cannot launch a comparison',()=>{
  for(const q of ['replace gold with silver','replace gold with gold','swap EUR/USD for silver',
    'replace the first one with silver and approve','do not reverse the comparison','replace silver with EUR/USD or Nasdaq'])
    assert.equal(pair().ask(q)?.ask,undefined,q);
});
test('clarifying a correction cannot extend the source deadline or cross a reset',()=>{
  for(const mode of ['expire','reset','cancel']){
    const p=pair();
    p.ask('EUR/USD instead');
    if(mode==='expire')p.expire();
    else if(mode==='reset')p.talk.reset();
    else p.ask('neither');
    assert.equal(p.ask('the first one')?.ask,undefined);
  }
});
