import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {regressionChannel}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const bars=values=>values.map((close,i)=>({time:100+i+(i>=3?60:0),close}));
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-12);
test('Regression fits candle indices across time gaps using only the selected completed closes',()=>{
  const result=regressionChannel(bars([900,10,8,6,4,2,800]),5,0.5);
  assert.deepEqual(result,{from:101,to:165,start:10,end:2,slope:-2,width:0,r2:1});
});
test('Band half-width uses population RMS error and R squared uses total centered variation',()=>{
  const result=regressionChannel(bars([1,2,1,2,4,10]),5,1.5);
  near(result.start,0.8);
  near(result.end,3.2);
  near(result.slope,0.6);
  near(result.r2,0.6);
  near(result.width,1.5*Math.sqrt(2.4/5));
});
test('Flat fits with nonconstant prices remain valid, including large price offsets',()=>{
  const data=bars([1,2,3,2,1,4].map(n=>1e12+n));
  const result=regressionChannel(data,5,4);
  near(result.slope,0);
  near(result.r2,0);
  near(result.width,4*Math.sqrt(2.8/5));
  assert.equal(regressionChannel(bars(Array(301).fill(5)),300,4),null);
});
test('Insufficient or unordered history, invalid prices and unsupported settings fail safely',()=>{
  const data=bars(Array.from({length:302},(_,i)=>i+1));
  assert.equal(regressionChannel(data,300,4).slope,1);
  for(const n of [4,301,5.5,'5'])assert.equal(regressionChannel(data,n,1),null);
  for(const m of [0,4.5,1.25,'1',Infinity])assert.equal(regressionChannel(data,5,m),null);
  assert.equal(regressionChannel(data.slice(0,5),5,1),null);
  for(const patch of [{time:100},{time:0},{time:101.5},{close:0},{close:Infinity}]){
    const bad=data.slice(0,6);
    bad[1]={...bad[1],...patch};
    assert.equal(regressionChannel(bad,5,1),null);
  }
});
