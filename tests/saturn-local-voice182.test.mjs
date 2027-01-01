import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
const hear=voice.fix;
test('one spoken correction retains omitted chart details and respects explicit replacements',()=>{
  for(const [spoken,expected] of [
    ['Mark the high, sorry I mean the low','mark the low'],
    ['Hey Saturn, mark the previous day high, actually the low instead.','mark the previous day low'],
    ['Mark the session high, I meant the previous week low','mark the previous week low'],
    ['Mark the swing lows, sorry, mark the highs','mark the swing highs'],
    ['Draw a sup ply zone, sorry, I meant de mand','draw demand zone'],
    ['Plot support levels, make that resistance','plot resistance levels'],
    ['Draw a trendline through the last two swing highs, actually the lows','draw a trend line through the last two swing lows'],
    ['Add EMA twenty, sorry fifty','add ema 50'],
    ['Plot RSI fourteen, I meant RSI twenty one','plot rsi 21'],
    ['Add SMA fifty, actually two hundred','add sma 200']
  ])assert.equal(hear(spoken),expected,spoken);
});
test('self corrections cannot approve, strip uncertainty, mix families or lose a second action',()=>{
  for(const spoken of [
    'Mark the high, sorry the low and approve','Mark the high, sorry the low?',
    'Never mark the high, sorry the low','Mark the high, sorry the low or the high',
    'Mark the high, sorry the low, actually the high','Mark the high, sorry demand',
    'Mark supply, sorry resistance','Mark supply, sorry demand then sell',
    'Mark supply, sorry demand\nthen draw a line','Add EMA twenty, sorry RSI fourteen',
    'Plot EMA ten, sorry two hundred and one','Add SMA fifty, sorry',
    '"Mark the high, sorry the low"'
  ])assert.equal(hear(spoken),spoken,spoken);
});

test('event explanations and comparison remain read-only',()=>{
  assert.equal(hear('Why did you choose those endpoints?'),'why these endpoints');
  assert.equal(hear('Hey Saturn, explain those event anchors'),'why these endpoints');
  assert.equal(hear('Please measure that event rectangle'),'review event drawing');
  assert.equal(hear('Contrast the event line against the initial version'),'compare this event drawing with the original');
  assert.equal(hear('Compare this event preview to the last one'),'compare this event drawing with the previous');
});
test('price re-entry and condition recovery have distinct endpoints',()=>{
  assert.equal(hear('Box the candles until my conditions recover.'),'draw a box from there to the next recovery');
  assert.equal(hear('Draw a rectangle around the bars from there till price comes back inside'),'draw a box from there to the next return');
  assert.equal(hear('Extend that event line to the third brake out'),'end at the third breakout');
  assert.equal(hear('Move this event end point to the most recent re-entry'),'end at the latest return');
});
test('price fields and tentative alternatives preserve preview intent',()=>{
  assert.equal(hear('Turn that event line into a box including the wicks'),'make it a wick box');
  assert.equal(hear('Could you change the event line to a box around the bodies'),'preview make it a body box');
  assert.equal(hear('Move the last event anchor to the closing price'),'use the second anchor close');
  assert.equal(hear('Connect the first event endpoint high to the second endpoint low'),'use high and low');
  assert.equal(hear('What if we extend that event box to the next recovery?'),'preview end at the next recovery');
});
test('back-to-back utterances keep their own wording and sensitive requests are untouched',()=>{
  const a='Move the first event anchor to the high',b='Move the second event anchor to the low?';
  assert.deepEqual([a,b,a].map(hear),['use the first anchor high','preview use the second anchor low','use the first anchor high']);
  for(const raw of ['Never change this event line to a box','Change the event line to a box and approve',
    'Move the event line to the next return or breakout','"Turn that event line into a marker"',
    'Delete the event box','Box the candles until my conditions recover and sell',
    'Move the event line to the next return\nthen confirm'])assert.equal(hear(raw),raw);
});
