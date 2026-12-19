import test from 'node:test';
import assert from 'node:assert/strict';
import BT from '../assets/backtest-engine.js';
const bar=(time,low,high,open,close,volume)=>({time,low,high,open,close,volume});
test('anchored profile conserves reported volume, excludes earlier and invalid candles, and reuses up/down for every row',()=>{
  const p=BT.anchoredProfile([bar(1,0,9,1,8,1000),bar(2,10,12,10,12,20),bar(3,11,12,12,11,30),bar(4,1,90,9,10,0),bar(5,10,11,10,11,NaN)],2,{rows:2,area:70});
  assert.deepEqual(p.buckets,[{low:10,high:11,up:10,down:0,sum:10},{low:11,high:12,up:10,down:30,sum:40}]);
  assert.equal(p.total,50);assert.equal(p.skipped,2);assert.equal(p.pocPrice,11.5);assert.equal(p.val,11);assert.equal(p.vah,12);
});
test('bounded normalized settings, time-only persistence, no-volume and history states',()=>{
  const b=[bar(3,10,10,10,10,2)];
  assert.equal(BT.anchoredProfile(b,3).buckets[0].down,2);
  assert.equal(BT.anchoredProfile(b,2).reason,'anchor precedes loaded candles');
  assert.equal(BT.anchoredProfile(b,4).reason,'anchor is after the last loaded candle');
  assert.equal(BT.anchoredProfile([bar(3,10,12,10,12,0)],3).reason,'no positive reported volume');
  assert.equal(BT.anchoredProfile([],3).reason,'no loaded candles');
  const [d]=BT.drawNorm([{type:'avp',t1:3,p1:123,avpSettings:{rows:999,width:50,mode:'delta',vah:true,up:'bad'}}]);
  assert.equal(d.p1,undefined);assert.equal(d.avpSettings.rows,24);assert.equal(d.avpSettings.width,50);assert.equal(d.avpSettings.mode,'delta');assert.equal(d.avpSettings.vah,true);assert.equal(d.avpSettings.up,'#2962ff');
  assert.deepEqual(BT.drawNorm([d]),[d]);
});

test('fixed range includes both ends and never consumes candles outside the selected replay prefix',()=>{
 const sample=[bar(1,1,50,2,3,1e6),bar(2,12,15,13,14,12),bar(3,13,16,14,13,24),bar(4,1,50,2,3,1e6)];
 const p=BT.fixedRangeProfile(sample,3,2,3,{rows:8,area:80});
 assert.equal(p.total,36);assert.equal(p.candleCount,2);assert.equal(p.buckets.length,8);
 assert.deepEqual(BT.fixedRangeProfile(sample,3,3,2,{rows:8,area:80}),p);
 assert.equal(BT.fixedRangeProfile(sample,3,2,2).total,12);
 assert.match(BT.fixedRangeProfile(sample,3,2,4).reason,/endpoints/);
 assert.match(BT.fixedRangeProfile(sample,4,1.5,2).reason,/endpoints/);
 const many=Array.from({length:5001},(_,i)=>bar(i,10,12,10,11,12));
 assert.match(BT.fixedRangeProfile(many,many.length,0,5000).reason,/5,000/);
 const [d]=BT.drawNorm([{type:'frvp',t1:30,t2:40,p1:100,hideOnIntervals:['2h'],avpSettings:{rows:30}}]);
 assert.deepEqual([d.t1,d.t2,d.p1,d.avpSettings.rows,d.hideOnIntervals],[30,40,undefined,30,['2h']]);
 assert.equal(BT.drawResize(d,'b',50,900).t2,50);
});
