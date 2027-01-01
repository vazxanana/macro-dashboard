import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const S=require('../assets/saturn-recover.js');
const desk=require('../assets/pet-desk.js');

function failed(request,reason,reading){
  const talk=S.create({desk});
  talk.hear();
  talk.did(request,reading?'read':'do',reading);
  talk.outcome(false,reason);
  return q=>{talk.hear();return talk.rewrite(q,'');};
}

test('an interrupted command gives checks for each affected control without a second execution',()=>{
  const ask=failed('split chart and add RSI and draw a demand box and set an alert','No confirmation.');
  for(const q of ['why did that fail?', 'so, what now?', 'retry']){
    const result=ask(q);
    assert.equal(result.ask,undefined);
    assert.match(result.text,/reminders/);
    assert.match(result.text,/show me chart layout/);
    assert.match(result.text,/show me chart indicators/);
    assert.match(result.text,/drawings/);
  }
});
test('after troubleshooting, retry reads only the original data request',()=>{
  for(const [reason,hint] of [['Calendar unavailable',/time zone/],['No headlines',/headline feed/],['No candles',/recent candles/],['Access denied',/account/],['No quote',/latest quote/]]){
    const ask=failed('gold price',reason,{intent:'price',market:'gold'});
    assert.match(ask('How do we fix this?').text,hint);
    assert.equal(ask('try again').ask,'gold price');
  }
});
test('private note content is not repeated in failure explanations or retry refusals',()=>{
  const ask=failed('remember my private phrase redstone','failed to save redstone');
  for(const q of ['did you do it?', 'what should i check first?', 'retry']){
    const result=ask(q);
    assert.doesNotMatch(result.text,/redstone/);
    assert.equal(result.ask,undefined);
  }
});
test('a planner outage cannot restore a stale command through status follow-ups',()=>{
  const t=S.create({desk});
  t.hear();t.did('open gold 5m and add RSI','do');
  t.hear();t.outcome(false,'helper unavailable','explain the setup');
  t.hear();assert.match(t.rewrite('what next?').text,/one step at a time/);
  t.hear();assert.notEqual(t.rewrite('on h4 instead')?.ask,'open gold h4 and add RSI');
});
