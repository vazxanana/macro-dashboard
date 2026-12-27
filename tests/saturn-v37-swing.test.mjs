import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {swingChannel}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const sample=()=>[10,10,20,10,10,17,10,10,10,10,50].map((close,i)=>({
  time:1+i+(i>3?50:0),close,open:close,high:close,low:close
}));
test('A channel projects high pivots by bar index, using the widest opposing wick after the anchor',()=>{
  const data=sample();
  data[0].low=1;
  data[3].low=9;
  assert.deepEqual(swingChannel(data,10,'high'),{from:3,to:60,start:15,end:8,width:5,slope:-1});
});
test('A channel from low pivots translates the upper rail and ignores the live bar',()=>{
  const data=sample().map(({time,close})=>({time,open:60-close,close:60-close,high:60-close,low:60-close}));
  data[3].high=51;
  assert.deepEqual(swingChannel(data,10,'low'),{from:3,to:60,start:45,end:52,width:5,slope:1});
});
test('A piercing wick or nonpositive opposite rail invalidates the channel',()=>{
  const data=sample();
  data[9].high=13+Number.EPSILON*8;
  assert.ok(swingChannel(data,10,'high'));
  data[9].high=13.01;
  assert.equal(swingChannel(data,10,'high'),null);
  data[9].high=13;
  data[3].low=6;
  assert.equal(swingChannel(data,10,'high'),null);
});
test('Both pivots require valid completed history and supported settings',()=>{
  const data=sample();
  for(const count of [9,301,'10',10.5,11])assert.equal(swingChannel(data,count,'high'),null);
  assert.equal(swingChannel(data,10,'upper'),null);
  assert.equal(swingChannel(data,10,'low'),null);
  data[1].time=data[0].time;
  assert.equal(swingChannel(data,10,'high'),null);
});
