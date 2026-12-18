'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const R=require('../assets/charts-pro-research');
const hr={id:'1h',sec:3600},bar=(time,close=1.234567890123)=>({time,open:1.123456789,high:2,low:1,close,volume:0.004242,private:'forbidden'});
const ts=s=>Date.parse(s)/1000;

test('elapsed candles use real month and year boundaries, including leap day',()=>{
 assert.equal(R.closeAt(ts('2024-02-01Z'),{id:'1M',sec:2678400}),ts('2024-03-01Z'));
 assert.equal(R.closeAt(ts('2024-01-01Z'),{id:'1Y',sec:31536000}),ts('2025-01-01Z'));
 assert.equal(R.closeAt(0,hr),3600);
 assert.deepEqual(R.capture([bar(0),bar(3600)],hr,3600).map(b=>b.time),[0]);
});

test('coverage distinguishes unsettled intervals, breaks and overlaps, without inventing candles',()=>{
 const x=R.coverage([bar(0),bar(3600),bar(10800),bar(12600)],hr,14400);
 assert.deepEqual(x,{count:4,elapsed:3,stillOpen:1,first:0,last:12600,lastElapsed:10800,breaks:1,spacing:1,gaps:[{expected:7200,actual:10800}]});
});

test('JSON evidence captures exact source-price precision, elapsed replay data and canonical SHA only',async()=>{
 const source=[bar(0),bar(3600)],task=R.evidence(source,hr,3600,'xau','OANDA','OANDA',true);
 source[0].close=99;
 const p=await task;
 assert.equal(p.bars[0][4],1.234567890123);assert.equal(p.bars[0][5],0.004242);
 assert.equal(p.count,1);assert.equal(p.scope,'replay-visible elapsed candles');
 assert.equal(p.feed.reported,'OANDA');assert.equal(p.sha256,createHash('sha256').update(JSON.stringify(p.bars)).digest('hex'));
 assert.doesNotMatch(JSON.stringify(p),/forbidden/);
 assert.equal(await R.evidence(source,hr,100,'xau','OANDA',null,false),null);
});

test('provenance does not infer a provider from arbitrary response text',()=>{
 assert.equal(R.feedSource('OANDA'),'OANDA');assert.equal(R.feedSource('Kraken'),'Kraken');
 assert.equal(R.feedSource('external-unknown'),null);assert.equal(R.feedSource(null),null);
});

test('Go to a date verifies real Gregorian dates and handles UTC epoch/time exactly',()=>{
 assert.equal(R.utcDate('2024-02-29 12:45:05'),ts('2024-02-29T12:45:05Z'));
 assert.equal(R.utcDate('1970-01-01'),0);assert.equal(R.utcDate('2024-02-29T12:45Z'),ts('2024-02-29T12:45Z'));
 for(const invalid of ['2025-02-29','2026-02-30','2026-04-31','2026-12-01 24:00','2026-01-01 15:90','2026-01-01T10:00+01:00','04/05/2026'])assert.equal(R.utcDate(invalid),null,invalid);
});

test('historical navigation centers the containing candle and distinguishes gaps and out-of-range times',()=>{
 const rows=[bar(3600),bar(7200),bar(14400)];
 for(const [t,i,k] of [[2500,0,'before'],[3600,0,'within'],[8200,1,'within'],[10800,2,'break'],[14401,2,'within'],[18000,2,'after']]){
  assert.deepEqual(R.locate(rows,hr,t),{index:i,kind:k});
 }
 assert.equal(R.locate([],hr,1),null);
});
