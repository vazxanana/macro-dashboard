import {test} from 'node:test';
import assert from 'node:assert/strict';
import {snapshots,completeBuckets} from './ema-review.mjs';

const bars=a=>a.map((c,i)=>[300*i,c]);
test('The closing tick makes a new cross available, never earlier',()=>{
  const s=snapshots(bars([10,9,8,15,16,2]),[899,900,1199,1200,1500,1800],5,2,3);
  assert.ok(!s.has(899));
  assert.equal(s.get(900).sign,-1);
  assert.deepEqual(s.get(1199),s.get(900));
  assert.deepEqual(s.get(1200),{sign:1,age:0,price:1,end:1200});
  assert.equal(s.get(1500).age,1);
  assert.deepEqual(s.get(1800),{sign:-1,age:0,price:-1,end:1800});
});
test('M15 uses the closing M5 price and ignores the forming bucket',()=>{
  const input=bars([1,2,10,1,2,9,1,2,8,200,200,15]);
  const s=snapshots(input,[2700,3599,3600],15,2,3);
  assert.deepEqual(s.get(2700),s.get(3599));
  assert.equal(s.get(2700).sign,-1);
  assert.equal(s.get(3600).age,0);
});
test('The real 90/200 crossover requires 200 completed bars and is prefix invariant',()=>{
  const a=bars([...Array(200).fill(10),11,1,100]);
  const s=snapshots(a,[59999,60000,60300,60600],5);
  assert.ok(!s.has(59999));
  assert.equal(s.get(60000).sign,0);
  assert.equal(s.get(60300).age,0);
  assert.deepEqual(s.get(60300),snapshots(a.slice(0,201),[60300],5).get(60300));
  assert.equal(s.get(60600).sign,-1);
});
test('Gaps in M5 coverage exclude a partial M15 candle',()=>{
  const prices=bars([8,9,10,11,12,13,14,15,16]);
  prices.splice(4,1);
  assert.deepEqual(completeBuckets(prices,15),[[600,10],[2400,16]]);
});
