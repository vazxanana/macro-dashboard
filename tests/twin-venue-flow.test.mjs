import test from 'node:test';
import assert from 'node:assert/strict';
import {pressure,snapshot} from '../scripts/twin-venue-flow.mjs';
const book={T:121000,bids:[['12','7']],asks:[['13','2']]};
const trades=[59999,60000,119999,120000].map((T,a)=>({T,a,m:a===1,q:String(a+1)}));
test('buyer maker is aggressive selling, boundaries exclude adjoining minutes',()=>{
  assert.deepEqual(snapshot(trades,book,122000),{start:60000,buy:3,sell:2,delta:1,bid:12,ask:13,bookTime:121000});
});
test('missing evidence does not become a neutral reading',()=>{
  for(const list of [trades.slice(1),trades.slice(0,-1),trades.filter(t=>t.a!==2),[...trades,trades[3]]])
    assert.equal(snapshot(list,book,122000),null);
  assert.equal(snapshot(trades,book,132000),null);
  assert.equal(snapshot(trades,{...book,bids:book.asks},122000),null);
});
test('stall requires opposing volume and lack of progress on that venue',()=>{
  const index=new Map(Array.from({length:21},(_,n)=>[n*60,[n*60,10,5,15]]));
  index.set(1200,[1200,20,6,15]);
  assert.ok(pressure(index,1200,1).stalled);
  assert.ok(!pressure(index,1200,-1).stalled);
  index.set(1200,[1200,20,6,14]);
  assert.ok(!pressure(index,1200,1).stalled);
  index.delete(60);
  assert.equal(pressure(index,1200,1),null);
});
