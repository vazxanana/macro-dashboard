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

import {reclaimReview,twinRead} from '../assets/aureum-twin.mjs';
test('historical review never fabricates live order flow or applies before its study',()=>{
  const response={side:1,state:'waiting'},monday=Date.UTC(2026,11,7)/1000;
  assert.equal(reclaimReview('xau',15,response,monday-30*86400),null);
  assert.equal(reclaimReview('xau',15,response,monday-86400),null);
  assert.equal(reclaimReview('xau',15,{...response,state:'failed'},monday),null);
  assert.equal(reclaimReview('eurusd',5,response,monday),null);
  assert.equal(reclaimReview('xau',3,response,monday),null);
  assert.equal(reclaimReview('xau',15,null,monday),null);
  const review=reclaimReview('xau',15,response,monday);
  assert.ok(review.n>=30 && review.check<0 && review.final<0 && review.weak);
  const x={review,calendar:true,better:true,tested:20,side:1,direction:1};
  assert.equal(twinRead(x)[0],'Reclaim unconfirmed');
  assert.equal(twinRead({...x,risk:0})[0],'Pause');
  assert.equal(twinRead({...x,wide:true})[0],'Wait');
  assert.equal(twinRead({...x,direction:-1})[0],'Downward lean');
  assert.equal(twinRead({...x,review:{...review,weak:false}})[0],'Upward lean');
});
