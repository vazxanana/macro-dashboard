import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {spokenTopic}=createRequire(import.meta.url)('../assets/companion-live.js');
test('Spoken recall preserves topic casing and strips the leading article',()=>{
  assert.equal(spokenTopic('what did you say about support?'),'support');
  assert.equal(spokenTopic('could you repeat the part about the E M A?'),'E M A');
  assert.equal(spokenTopic('Repeat the part about The EUR/USD chart.'),'EUR/USD chart');
  assert.equal(spokenTopic('what did you say about the stop loss?'),'stop loss');
  assert.equal(spokenTopic('what did you say about support and resistance?'),'support and resistance');
});
test('Spoken recall tolerates hesitation and polite restarts',()=>{
  assert.equal(spokenTopic('Um, could you, uh, repeat the part about the EMA 20, please?'),'EMA 20');
  assert.equal(spokenTopic('Saturn, sorry, what did you say about um the Upper Band?'),'Upper Band');
  assert.equal(spokenTopic('Er, can you you repeat the part about resistance?'),'resistance');
});
test('Spoken recall rejects chained requests, action suffixes, missing and overlong topics',()=>{
  for(const text of [null,{},'support','what did you say about the?','repeat the part about','what did you say about support and open gold',
    'what did you say about support? approve drawing','repeat the part about gold then apply','repeat the part about gold remove drawing 1',
    'what did you say about open gold','what did you say about '+'a'.repeat(61),' '.repeat(160)+'what did you say about support?'])
    assert.equal(spokenTopic(text),null);
});
