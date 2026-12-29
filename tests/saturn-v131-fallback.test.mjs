import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const S=createRequire(import.meta.url)('../assets/saturn-talk.js');

test('an ordinary unread message gets no crisis lines',()=>{
  for(const q of ['whats the time','no','cancel','b','scroll back a week','put it on the 4 hour','be shorter','why?','load morning'])
    assert.equal(S.fallback(q),S.PLAIN,q);
  assert.doesNotMatch(S.PLAIN,/Samaritans|116 123|999/);
});
test('any sign of trouble keeps them',()=>{
  for(const q of ['i have the pills counted out','nobody at home knows','i have been so alone lately','goodbye everyone','the rope is ready','so done with it all','i cant do this anymore'])
    assert.equal(S.fallback(q),S.UNSURE,q);
});
