import test from 'node:test';
import assert from 'node:assert/strict';
import api from '../assets/pet-tasks.js';

const base={market:null,frame:'4h',drawing:'mark a and v levels',track:true};
test('a first or next event is one-shot, while every, all and plain plurals repeat',()=>{
  for(const [phrase,trigger,once] of [
    ['Track A and V on H4 and mark the first retest','retest',true],
    ['track A and V levels on H4 then mark the next sweep','sweep',true],
    ['keep A and V levels updated on H4 and mark the first break','break',true],
    ['go H four then track A and V levels, mark every retest','retest',false],
    ['track A and V levels on H4 and then mark all sweeps','sweep',false],
    ['track A and V levels on H4 and mark breaks','break',false]
  ]){
    const expected={...base,trigger,once};
    assert.deepEqual(api.swingChartRequest(phrase),expected,phrase);
    assert.deepEqual(api.chartMarkupIntent(phrase),expected,phrase);
    assert.equal(api.chartBatchIntent(phrase),null,phrase);
    assert.equal(api.chartRoutineIntent(phrase),null,phrase);
  }
});

test('retargeting preserves the event, repetition, filter, side and lookback',()=>{
  for(const once of [true,false]){
    const phrase='Track only intact V levels over 80 candles on Gold H4 and mark '+(once?'the next sweep':'every sweep');
    const prior=Object.freeze(api.swingChartRequest(phrase));
    const expected={...base,market:'xau',drawing:'mark v levels over the last 80 candles',filter:'intact',trigger:'sweep',once};
    assert.deepEqual(prior,expected);
    assert.deepEqual(api.swingRetarget('same on NQ',prior),{...expected,market:'nq'});
    assert.deepEqual(api.swingRetarget('now H one',prior),{...expected,market:null,frame:'1h'});
    assert.deepEqual(prior,expected);
  }
});

test('ordinary tracking stays unconditional, invalid prior conditions are never replayed',()=>{
  assert.deepEqual(api.swingChartRequest('track A and V levels on H4'),base);
  assert.deepEqual(api.swingRetarget('Gold',base),{...base,market:'xau'});
  for(const condition of [{trigger:'break'},{once:false},{trigger:'unknown',once:true},
    {trigger:'retest',once:'false'},{track:false,trigger:'sweep',once:true}])
    assert.equal(api.swingRetarget('Gold',{...base,...condition}),null);
});

test('reject incomplete, ambiguous, negated or non-tracking marker requests',()=>{
  for(const phrase of [
    'mark A and V levels and mark the first retest',
    'do not track A and V levels and mark breaks',
    'track A and V levels and mark the next sweep?',
    'track A and V levels and mark first',
    'track A and V levels and mark the first bounce',
    'track A and V levels and mark every sweeps',
    'track A and V levels and mark breaks and mark all sweeps',
    'track A and V on H4 and mark the first retest then buy gold',
    'track A and V levels then cancel orders then mark all sweeps'
  ])assert.equal(api.swingChartRequest(phrase),null,phrase);
});
