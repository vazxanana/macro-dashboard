import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {drawingGeometry}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const time=i=>1700000000+i*60;
const series=values=>Object.freeze(values.map((n,i)=>Object.freeze({time:time(i),open:20,close:20,high:20+n,low:20-n})));
const candles=series([1,1,5,1,1,7,1,1,4,1,1,9]);
test('Boxes and ranges use exactly the trailing window with both endpoints',()=>{
  const bars=series([18,1,3,2,1,1]);
  for(const kind of ['box','range']){
    assert.deepEqual(drawingGeometry(kind,bars,5),{from:time(1),to:time(5),high:23,low:17});
    assert.ok(drawingGeometry(kind,series(Array(300).fill(1)),300));
  }
});
test('Trend lines select the last two confirmed swings in chronological order',()=>{
  assert.deepEqual(drawingGeometry('highTrend',candles,12),{from:time(5),to:time(8),start:27,end:24});
  assert.deepEqual(drawingGeometry('lowTrend',candles,10),{from:time(5),to:time(8),start:13,end:16});
  assert.equal(drawingGeometry('highTrend',candles,9),null);
});
test('Equal neighbors, unconfirmed endpoints and earlier candles cannot supply missing anchors',()=>{
  const tied=series([1,1,6,1,6,1,1,4,1,1,8,1]);
  for(const kind of ['highTrend','lowTrend']){
    assert.equal(drawingGeometry(kind,tied,12),null);
    assert.equal(drawingGeometry(kind,series([1,1,6,1,1,1,1,4,1,1,8,1]),10),null);
  }
});
test('Reject invalid candle windows, ordering, timestamps, malformed ranges and unsafe prices',()=>{
  for(const patch of [{time:time(3)},{time:time(1)},{time:time(4)*1000},{time:1.2},{open:25},
    {low:0},{close:18},{high:Infinity},{low:NaN},{close:'20'}]){
    const bars=candles.slice(0,5);
    bars[4]={...bars[4],...patch};
    assert.equal(drawingGeometry('range',bars,5),null);
  }
  for(const count of [4,5.5,13,301,'5'])assert.equal(drawingGeometry('box',candles,count),null);
  assert.equal(drawingGeometry('box',series(Array(301).fill(1)),301),null);
  assert.equal(drawingGeometry('box',series(Array(5).fill(0)),5),null);
  assert.equal(drawingGeometry('other',candles,10),null);
  assert.equal(drawingGeometry('range',null,5),null);
});
