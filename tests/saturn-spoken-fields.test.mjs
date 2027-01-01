// Exercise both transcript repair and conversation routing. Only parse plans, never run them.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const need=createRequire(import.meta.url);
const voice=need('../assets/saturn-voice.js'),talk=need('../assets/saturn-talk.js');
const desk=need('../assets/pet-desk.js'),tasks=need('../assets/pet-tasks.js');

function speaker(){
  const chat=talk.conversation({desk,tasks});
  return heard=>chat.say(voice.fix(heard));
}

for(const [heard,market,frame] of [
  ['actually, silver please','xag','5m'],
  ['wait, I meant silver','xag','5m'],
  ['sorry, make that four hours','xau','4h'],
  ['no, I meant fifteen minutes','xau','15m'],
  ['no, I meant 1h','xau','1h'],
]){
  test('correct just one chart field with “'+heard+'”',()=>{
    const say=speaker();
    assert.deepEqual(say('open gold 5m').steps,[{do:'chart',market:'xau',frame:'5m'}]);
    assert.deepEqual(say(heard).steps,[{do:'chart',market,frame}]);
  });
}

for(const heard of [
  'show gold fife minutes',
  'add ema 20 or 50',
  'set an alert on gold at 2300 or 2400',
  'set an alert on gold at around 2300',
  'set an alert on gold at 2300 maybe',
  'set an alert on gold at 23..50',
]){
  test('ask for clarification without a plan for “'+heard+'”',()=>{
    const result=speaker()(heard);
    assert.equal(result.kind,'words');
    assert.ok(result.text?.trim());
    assert.equal(result.steps,undefined);
  });
}

test('clear timeframe, paired periods and exact price still reach their parsers',()=>{
  const say=speaker();
  assert.deepEqual(say('open gold on h four').steps,[{do:'chart',market:'xau',frame:'4h'}]);
  assert.deepEqual(say('add EMA 20 and 50').steps,[{do:'ind',list:[{t:'ema',n:20},{t:'ema',n:50}]}]);
  assert.deepEqual(say('set an alert on gold at 2300').steps,[{do:'alert',market:'xau',price:2300,dir:null}]);
});

for(const [heard,market,frame] of [
  ['could we show nas deck m fifteen','nas100','15m'],
  ['let’s open silwer chart','xag',null],
  ['can we open gold h four','xau','4h'],
  ['show me gold m fifteen please','xau','15m'],
  ['show nas deck h four','nas100','4h'],
]){
  test('spoken chart request “'+heard+'” reaches the task reader',()=>{
    assert.deepEqual(speaker()(heard).steps,[{do:'chart',market,frame}]);
  });
}

for(const heard of [
  'show gold h 4.5','show nas deck 15.5 minutes','add r s i 1 4',
  'show gold m fifteen or m thirty','alert me when gold hits 2300 and confirm',
  'add ema to hundred and fifty','show gold five or fifteen minutes',
  'alert me when gold hits $-3000','alert me when gold hits 3e5',
  'alert me if gold hits 3100, cancel that','alert me when gold hits 3000-ish',
  'alert me when gold hits three thousand or 3100',
]){
  test('leave questionable speech intact and ask again for “'+heard+'”',()=>{
    assert.equal(voice.fix(heard),heard);
    assert.equal(speaker()(heard).kind,'words');
  });
}

test('exact decimal prices and two explicit directions remain usable',()=>{
  assert.equal(speaker()('set an alert on gold at $2,300.50').steps[0].price,2300.5);
  assert.deepEqual(speaker()('alert me if gold goes below 2400 or above 2600').steps,
    [{do:'alert',market:'xau',price:2400,dir:'b',and:{price:2600,dir:'a'}}]);
});

test('do not infer a market or a price from competing values',()=>{
  const say=speaker();
  say('open gold 5m and silver 1h');
  assert.equal(say('actually, bitcoin').kind,'words');
  for(const q of ['same for silver at 3..4','actually 2400 or 2500']){
    const alert=speaker();
    alert('set an alert for gold at 2300');
    assert.equal(alert(q).kind,'words');
  }
});

test('read corrections preserve the market and expire on an unrelated turn',()=>{
  const say=speaker();
  say('gold price');
  const r=say('I meant news');
  assert.equal(r.intent.intent,'news');
  assert.equal(r.intent.market,'xau');
  say('tell me a story about the sea');
  assert.equal(say('actually, silver please').ask,undefined);
});
