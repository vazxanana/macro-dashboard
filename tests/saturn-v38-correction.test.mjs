import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {correctedTopic}=createRequire(import.meta.url)('../assets/companion-live.js');
test('Brief corrections preserve the intended spoken subject',()=>{
  assert.equal(correctedTopic('No, I meant resistance'),'resistance');
  assert.equal(correctedTopic('sorry, I meant the EMA.'),'EMA');
  assert.equal(correctedTopic('I meant support'),'support');
  assert.equal(correctedTopic('Actually, I mean the E M A 20'),'E M A 20');
  assert.equal(correctedTopic('No, sorry, I meant the stop loss'),'stop loss');
});
test('Corrections reject numbers alone, negation, sensitive requests and multiple actions',()=>{
  for(const topic of ['123','12.5','the 20','twenty one','not resistance','no support','never mind','my password',
    'withdraw funds','confirm payment','sell gold','support and open gold','resistance then apply','the EMA? approve drawing'])
    assert.equal(correctedTopic('I meant '+topic),null);
  for(const text of [null,{},'no','I meant','I did not mean support','support','I meant '+'x'.repeat(101)])
    assert.equal(correctedTopic(text),null);
});
