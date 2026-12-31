import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {tightestBox}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const bars=prices=>prices.map((close,i)=>({time:i+1,open:close,high:close,low:close,close}));
test('Box width uses percent of midpoint, so a larger price range can still be tighter',()=>{
  const data=bars([10,11,10,11,10,100,102,100,102,100,100]);
  assert.deepEqual(tightestBox(data,5,10),{box:{from:6,to:10,high:102,low:100},width:2/101*100});
});
test('Only trailing completed bars qualify, latest ties win and zero-height windows are skipped',()=>{
  const data=bars([90,10,11,10,11,10,11,10.5]);
  assert.deepEqual(tightestBox(data,5,6).box,{from:3,to:7,low:10,high:11});
  assert.equal(tightestBox(bars([11,10,10,10,10,10,9]),5,6).box.from,1);
  assert.equal(tightestBox(bars([10,10,10,10,10,10,9]),5,6),null);
});
test('Invalid history or periods cannot yield a partial result',()=>{
  const data=bars(Array.from({length:302},(_,i)=>10+i%2));
  assert.equal(tightestBox(data,299,300).box.to,301);
  for(const args of [[4,10],[5,5],[6,5],[5,301],[5.5,10],[5,'10']])assert.equal(tightestBox(data,...args),null);
  assert.equal(tightestBox(data.slice(0,6),5,6),null);
  for(const patch of [{low:0},{open:Infinity},{time:data[1].time}]){
    const copy=data.slice(0,11);
    copy[0]={...copy[0],...patch};
    assert.equal(tightestBox(copy,5,10),null);
  }
});
