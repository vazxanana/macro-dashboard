import test from 'node:test';
import assert from 'node:assert/strict';
import api from '../assets/pet-tasks.js';

const base={market:null,frame:null,drawing:'mark a and v levels',track:true};

test('live A and V requests retain the tracking flag outside the one-off batch route',()=>{
  for(const [phrase,overrides] of [
    ['track A and V levels on H4',{frame:'4h'}],
    ['go H four and track A & V levels',{frame:'4h'}],
    ['keep A and V levels updated',{}],
    ['keep A and V levels updated on H four',{frame:'4h'}],
    ['keep A and V levels on H4 updated',{frame:'4h'}],
    ['open Gold and track A and V levels on H4',{market:'xau',frame:'4h'}],
    ['track only intact A and V levels on Gold 4h',{market:'xau',frame:'4h',filter:'intact'}],
    ['track only swept V levels over 60 candles on M fifteen',
      {drawing:'mark v levels over the last 60 candles',frame:'15m',filter:'swept'}],
    ['track A levels then show only broken levels',{drawing:'mark a levels',filter:'broken'}]
  ]){
    assert.deepEqual(api.swingChartRequest(phrase),{...base,...overrides},phrase);
    assert.deepEqual(api.chartMarkupIntent(phrase),{...base,...overrides},phrase);
    assert.equal(api.chartBatchIntent(phrase,{nativeEdits:true}),null,phrase);
    assert.equal(api.chartRoutineIntent(phrase),null,phrase);
  }
});

test('retargeting keeps the confirmed tracking mode, filter and candle count',()=>{
  const prior=Object.freeze(api.swingChartRequest('track only intact V levels over 80 candles on H4'));
  assert.deepEqual(api.swingRetarget('same on Gold',prior),{
    ...base,market:'xau',frame:'4h',drawing:'mark v levels over the last 80 candles',filter:'intact'
  });
  assert.deepEqual(api.swingRetarget('now H one',prior),{...prior,frame:'1h'});
  assert.equal(prior.frame,'4h');
});

test('ordinary drawings and filter-only instructions never opt into tracking',()=>{
  const plain={market:null,frame:null,drawing:base.drawing};
  assert.deepEqual(api.swingChartRequest('mark A and V levels'),plain);
  assert.deepEqual(api.swingRetarget('now H4',plain),{...plain,frame:'4h'});
  assert.deepEqual(api.swingChartRequest('mark A and V levels then keep only intact levels'),{...plain,filter:'intact'});
  assert.equal(api.swingChartRequest('keep only intact levels'),null);
  assert.equal(api.swingChartRequest('keep A and V levels'),null);
});

test('tracking rejects ambiguous, partial, negated and mixed commands',()=>{
  for(const phrase of [
    'track A and V levels on H4?', 'do not track A and V levels',
    'track A and V levels on Gold and NQ', 'go H4 and track A and V levels on H1',
    'open Gold then track A levels on NQ', 'track V levels over 301 candles',
    'track only intact and broken A and V levels', 'track only intact A levels then show only swept levels',
    'track A levels on H4 then buy Gold', 'keep A and V levels updated and cancel orders',
    'keep A and V levels updated on Gold then add EMA 20'
  ]){
    assert.equal(api.swingChartRequest(phrase),null,phrase);
    assert.equal(api.chartBatchIntent(phrase,{nativeEdits:true}),null,phrase);
  }
});
