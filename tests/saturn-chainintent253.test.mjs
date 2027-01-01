import test from 'node:test';
import assert from 'node:assert/strict';
import api from '../assets/pet-tasks.js';

const base={market:null,frame:'4h',drawing:'mark a and v levels',track:true,trigger:'break',then:'retest'};

test('a first or next break followed by its retest stays one conditional tracking request',()=>{
  for(const q of [
    'Track A and V on H4 and mark the next break then mark its retest',
    'Track A and V levels on H four then mark the first break and its retest',
    'Go H4 then track A and V levels, mark the first break, then mark its retest'
  ]){
    assert.deepEqual(api.swingChartRequest(q),{...base,once:true},q);
    assert.deepEqual(api.chartMarkupIntent(q),{...base,once:true},q);
    assert.equal(api.chartBatchIntent(q),null,q);
    assert.equal(api.chartRoutineIntent(q),null,q);
  }
});

test('repeating break and retest pairs retain the tracking cadence',()=>{
  for(const q of [
    'track A and V on H4 and mark every break and its retest',
    'track A and V levels on H4 then mark breaks and retests',
    'keep A and V levels updated on H4 and mark each break then mark its retest'
  ])assert.deepEqual(api.swingChartRequest(q),{...base,once:false},q);
});

test('changing the market retains the original chain, side, window and filter',()=>{
  for(const once of [true,false]){
    const q='track only intact V levels over 80 candles on Gold H4 and mark '+(once?'the first':'every')+' break and its retest';
    const prior=Object.freeze(api.swingChartRequest(q));
    const expected={...base,once,market:'xau',drawing:'mark v levels over the last 80 candles',filter:'intact'};
    assert.deepEqual(prior,expected);
    assert.deepEqual(api.swingRetarget('same on NQ',prior),{...expected,market:'nq'});
    assert.deepEqual(api.swingRetarget('now H1',prior),{...expected,market:null,frame:'1h'});
  }
});

test('unrelated or incomplete conditions cannot become break and retest chains',()=>{
  for(const q of [
    'draw A and V on H4 and mark the first break and its retest',
    'track A and V on H4 and mark the first sweep and its retest',
    'track A and V on H4 and mark the next break then mark a sweep',
    'track A and V on H4 and mark breaks and mark all retests',
    'track A and V on H4 and mark the first break and its retest then buy gold',
    'track A and V on H4 and mark the next break then mark its retest?',
    'do not track A and V on H4 and mark breaks and retests'
  ])assert.equal(api.swingChartRequest(q),null,q);
  for(const bad of [{trigger:'sweep'},{then:'sweep'},{trigger:undefined},{track:false}])
    assert.equal(api.swingRetarget('Gold',{...base,once:true,...bad}),null);
  const single=api.swingChartRequest('track A and V on H4 and mark every break');
  assert.equal(Object.hasOwn(single,'then'),false);
});
