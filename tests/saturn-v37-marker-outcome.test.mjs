import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {markerOutcome}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const point=Object.freeze({time:2,price:30,side:'down'});
const data=[[20,21,22,19],[20,30,90,1],[30,32,35,29],[32,29,33,26],[29,31,50,10]]
  .map(([open,close,high,low],i)=>Object.freeze({time:i+1,open,close,high,low}));
test('Marker outcomes exclude marker and live extremes and retain the raw signed percentage',()=>{
  assert.deepEqual(markerOutcome(data,point,2),{close:29,high:35,low:26,change:-1/30*100});
  assert.deepEqual(markerOutcome(data,point,1),{close:32,high:35,low:29,change:2/30*100});
  assert.deepEqual(markerOutcome(data,{...point,side:'up'},2),markerOutcome(data,point,2));
  assert.equal(markerOutcome(data,point,3),null);
});
test('Exactly 100 completed candles are supported',()=>{
  const bars=Array.from({length:102},(_,i)=>({...data[1],time:i+2}));
  assert.equal(markerOutcome(bars,point,100).change,0);
  for(const n of [0,101,1.5,'1'])assert.equal(markerOutcome(bars,point,n),null);
});
test('Marker data, matching close and the entire evaluation window must be valid',()=>{
  for(const patch of [{side:'buy'},{price:29},{price:NaN},{time:6},{time:2.5}]){
    assert.equal(markerOutcome(data,{...point,...patch},2),null);
  }
  for(const [i,patch] of [[1,{high:25}],[2,{time:2}],[2,{open:Infinity}],[3,{low:0}],[3,{low:30}],[3,{time:3}]]){
    const bars=data.slice();
    bars[i]={...bars[i],...patch};
    assert.equal(markerOutcome(bars,point,2),null);
  }
  assert.equal(markerOutcome(null,point,1),null);
});
