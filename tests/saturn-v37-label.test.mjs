import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {drawingLabel}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Drawing labels use known names and validated numeric details only',()=>{
  assert.equal(drawingLabel({kind:'deviation',count:5,multiplier:0.5}),'Volatility bands, 5 candles, multiplier 0.5');
  assert.equal(drawingLabel({kind:'regression',count:300,multiplier:4}),'Regression channel, 300 candles, multiplier 4');
  assert.equal(drawingLabel({kind:'blend',count:20,multiplier:2,formula:'private'}),'Moving average blend, 20 candles');
});
test('All overlay varieties have concise labels without echoing user fields',()=>{
  for(const kind of ['range','box','highTrend','lowTrend','mid','channel','sr','fib','supply','demand','zones','zoneMap',
    'sharedZones','markConsensus','zoneFibMark','markRetests','markCross','markBands','markTrend','markBox','markReturns','markSweeps','markGaps']){
    assert.doesNotMatch(drawingLabel({kind,title:'private',count:'private'}),/Overlay|private/);
  }
});
test('Unknown kinds and malformed details cannot leak into labels',()=>{
  for(const kind of ['private','constructor','__proto__',['box'],undefined])assert.equal(drawingLabel({kind,count:10}),'Overlay');
  assert.equal(drawingLabel(null),'Overlay');
  for(const [count,multiplier] of [[4,0],[301,5],[5.5,1.25],['20','1'],[Infinity,NaN]]){
    assert.equal(drawingLabel({kind:'deviation',count,multiplier}),'Volatility bands');
  }
});
