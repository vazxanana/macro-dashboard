import test from 'node:test';
import assert from 'node:assert/strict';
import {walk,late} from '../research/edge/v3-late-limit/run.mjs';
const b=(k,open,high,low,close=open)=>({time:k*300,open,high,low,close});
const r={side:1,entry:100,stop:90,target:120,until:3000};
test('the later entry keeps the stop and target distances and uses only the next opening',()=>{
  assert.equal(late([b(0,101,102,99),b(1,102,121.9,95),b(2,110,122,109)],0,r).R,2);
  assert.equal(late([b(0,101,102,99),b(1,102,123,92)],0,r).R,-1);
});
test('a decided or far-moved trade is skipped',()=>{
  assert.equal(late([b(0,101,102,90),b(1,95,96,94)],0,r).skip,'already-decided');
  assert.equal(late([b(0,101,102,99),b(1,103,104,102)],0,r).skip,'moved-too-far');
  assert.equal(late([b(0,101,102,99)],0,r).skip,'no-next-candle');
});
test('an opening beyond the stop fills there, and the time limit closes at the opening',()=>{
  assert.equal(walk([b(0,100,101,99),b(1,85,86,84)],0,{...r,fill:100}),-1.5);
  assert.equal(walk([b(9,100,101,99),b(10,105,130,80)],0,{...r,fill:100}),0.5);
});
