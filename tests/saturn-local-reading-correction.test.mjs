import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const S=require('../assets/saturn-talk.js'),desk=require('../assets/pet-desk.js');

function after(raw='levels for gold',intent='levels',market='xau'){
  const t=S.create({desk});
  t.hear();t.did(raw,'read',{intent,market});
  return q=>{t.hear();return t.rewrite(q);};
}
test('market contrasts accept either ordering and exact spoken pair aliases',()=>{
  for(const q of ['sorry I meant silver not gold','not gold, I meant silver','silver instead of XAUUSD','actually silver, not gold']){
    assert.equal(after()(q).ask,'levels for silver',q);
  }
  assert.equal(after()('euro yen rather than gold').ask,'levels for EUR/JPY');
  assert.equal(after()('I meant Nasdaq 100 not gold').ask,'levels for nasdaq 100');
});
test('topic corrections and combined repairs rebuild a canonical reading only',()=>{
  const ask=after('levels for gold, private reference 847');
  assert.equal(ask('I meant the daily range not levels').ask,'daily range of gold');
  const revised=after('levels for gold, private reference 847')('trend on silver instead of levels for gold');
  assert.equal(revised.ask,'trend on silver');
  assert.doesNotMatch(JSON.stringify(revised),/private|847/);
  assert.equal(after('levels for gold, private reference 847')('sorry I meant silver').ask,'levels for silver');
});
test('contrasting an unrelated prior value or combining actions must not create another task',()=>{
  for(const q of ['I meant silver not oil','silver not gold and approve','silver or oil not gold',
    'news not trend','silver not levels','not gold, buy silver','gold not XAUUSD','silver not gold cancel']){
    assert.equal(after()(q)?.ask,undefined,q);
  }
  assert.equal(after('gold and silver levels')('silver not gold')?.ask,undefined);
  assert.equal(after('set an alert for gold')('I meant silver not gold')?.ask,undefined);
  const t=S.create({desk});
  t.hear();t.did('open gold and add rsi','do');t.hear();
  assert.match(t.rewrite('not gold, I meant silver').text,/did not repeat/);
});
test('a correction is local to the adjacent reading and allows a clarified answer',()=>{
  const ask=after();
  assert.match(ask('silver not oil').text,/Which market/);
  assert.equal(ask('I meant silver not gold').ask,'levels for silver');
  const stale=after();
  stale('something else entirely');
  assert.equal(stale('silver not gold'),null);
});
