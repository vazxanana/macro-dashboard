import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {boxBreaks}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const box={from:1,to:3,high:12,low:10};
const bars=(...values)=>[10,12,11,...values].map((close,i)=>({time:i+1,open:close,high:close,low:close,close}));
test('Box breaks and first returns use completed closes and inclusive boundaries',()=>{
  assert.deepEqual(boxBreaks(bars(13,14,12,11,9,8,10,13),box),{
    breaks:[{time:4,price:13,side:'up'},{time:8,price:9,side:'down'}],
    returns:[{time:6,price:12,side:'down'},{time:10,price:10,side:'up'}],state:'inside'
  });
});
test('A jump across the box is a new break without a return and wicks alone do not break it',()=>{
  const data=bars(11,13,8,11);
  Object.assign(data[3],{high:14,low:7});
  assert.deepEqual(boxBreaks(data,box),{breaks:[{time:5,price:13,side:'up'},{time:6,price:8,side:'down'}],returns:[],state:'below'});
  assert.equal(boxBreaks(bars(13,9),box).state,'above');
});
test('Box review requires exact anchors, a completed follow-up and ordered valid candles',()=>{
  assert.equal(boxBreaks(bars(13),box),null);
  for(const patch of [{from:0},{from:3},{to:99},{high:10},{low:0},{high:NaN}]){
    assert.equal(boxBreaks(bars(11,12),{...box,...patch}),null);
  }
  assert.equal(boxBreaks(bars(11,12).slice(1),box),null);
  for(const [i,patch] of [[1,{high:10}],[3,{time:3}],[3,{low:-1}],[3,{open:Infinity}]]){
    const data=bars(11,12);
    Object.assign(data[i],patch);
    assert.equal(boxBreaks(data,box),null);
  }
});
