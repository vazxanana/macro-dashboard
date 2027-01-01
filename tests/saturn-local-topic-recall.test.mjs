import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const need=createRequire(import.meta.url);
const S=need('../assets/saturn-talk.js'),desk=need('../assets/pet-desk.js');

function fixture(){
  const t=S.create({desk});
  const record=(q,intent,market)=>{t.hear();t.did(q,'read',{intent,market});};
  record('gold price','price','xau');
  record('trend on gold','trend','xau');
  record('trend on silver','trend','xag');
  record('levels for gold','levels','xau');
  return {t,record,ask(q){t.hear();return t.rewrite(q);}};
}
test('recaps group recent readings by market or topic without reissuing them',()=>{
  const {ask}=fixture();
  assert.match(ask('What did we check on gold?').text,/levels, trend, price/);
  assert.match(ask('Which markets did we check trend for?').text,/silver, gold/);
  assert.equal(ask('Back to the trend on gold').ask,'trend on gold');
});
test('history does not reuse private wording or replay a command',()=>{
  const {t,record,ask}=fixture();
  record('gold trend private text','trend','xau');
  t.hear();t.did('add a gold alert','do');
  assert.equal(ask('revisit trend for gold').ask,'trend on gold');
  assert.doesNotMatch(ask('what did we check for gold').text,/private|alert/);
  for(const q of ['back to trend on gold and silver','revisit trend for gold cancel that','return to price on silver','do not revisit trend for gold'])
    assert.equal(ask(q)?.ask,undefined);
});
test('reset removes the recent topic index',()=>{
  const {t,ask}=fixture();
  t.reset();
  assert.equal(ask('return to trend on gold').ask,undefined);
  assert.match(ask('what did we check for gold').text,/don’t see/);
});
