import test from 'node:test';
import assert from 'node:assert/strict';
import V from '../assets/saturn-voice.js';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

test('spoken candle questions use intervals recognized by the recorded comparison',()=>{
  for(const [q,want] of [
    ['Saturn, how many new haitch four candles have closed since then?', 'how many new h4 candles closed'],
    ['How many bars finished on em fifteen?', 'how many new m15 candles closed'],
    ['Did the four hour candle close yet?', 'did h4 close'],
    ['Check the gaps between candles on dee one', 'show d1 candle gaps'],
    ['Show me the completed candles for double you one', 'show w1 closed candles']
  ])assert.equal(V.fix(q),want,q);
});
test('repaired visit questions resolve against a real recorded setup',async()=>{
  const p=historyPage();p.bars[190].low=7;
  await p.ask('show a trade opportunity');
  for(const [q,want] of [
    ['What happened after the first dee mand re test over the next five completed candles?', 'explain demand visit 1 over 5 closed candles'],
    ['Show the next six completed bars after this touch','review the next 6 candles after that visit'],
    ['Walk me through demand visit number two', 'explain demand visit 2'],
    ['Compare the first versus the last sup ply zone re-tests after three bars','compare first and last supply visits after 3 bars']
  ]){
    const fixed=V.fix(q);assert.equal(fixed,want,q);
    const steps=tasks.setupReviewTurn(fixed,p.env);
    assert.equal(steps[0].walk,'visits');
    assert.equal(steps[0].audit,'detail');
    await tasks.run(steps,p.env);
  }
  assert.deepEqual(p.layers,[]);
});
test('spoken follow-up windows respect separate bounds for indicators and visits',()=>{
  assert.equal(V.fix('What followed the shared signals in the next twenty five completed bars?'),'what happened after shared signals over 25 candles');
  assert.equal(V.fix('Show me outcomes for new signals after five closed candles'),'what happened after new signals over 5 candles');
  for(const q of ['Show demand visit one over twenty five bars','What followed the shared signals over 101 bars',
    'Show demand visit number too','Explain the second supply visit number three','How many haitch for candles closed?',
    'What happened after demand or supply retests?','Explain the demand visit then buy','Approve supply visit two',
    'Did the shop close yet?','Do not explain the first demand visit','Show me demand visit history'])
    assert.equal(V.fix(q),q,q);
});
