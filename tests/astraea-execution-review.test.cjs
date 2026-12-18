'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../assets/astraea-execution-review.js');
function t(R,dir,t1,why){return {R,dir,t0:t1-1,t1,why,entry:10,exit:10};}
test('break-even and unscored executions are distinct from losses',()=>{
  const rows=E.rowsOf({trades:[t(0,1,1,'end'),t(-0.3,-1,2,'stop'),t(2,1,3,'target')],unratedTrades:[t(undefined,1,4,'script')]});
  assert.deepEqual(rows.map(x=>x.outcome),['flat','loss','win','unrated']);
});
test('side, R outcome and exit reason intersect rather than resetting each other',()=>{
  const rows=E.rowsOf({trades:[t(-1,1,1,'stop'),t(-1,1,2,'script'),t(-1,-1,3,'stop'),t(1,1,4,'stop')]});
  assert.deepEqual(E.filter(rows,{side:'buy',outcome:'loss',reason:'stop'}).map(x=>x.key),['rated-0']);
  assert.deepEqual(E.filter(rows,{side:'sell',outcome:'win'}),[]);
});
test('sorting by exit time and net R keeps missing R last in both R sorts',()=>{
  const rows=E.rowsOf({trades:[t(1,1,2,'target'),t(-1,1,3,'stop')],unratedTrades:[t(undefined,-1,1,'script')]});
  const result=sort=>E.filter(rows,{sort}).map(x=>x.key);
  assert.deepEqual(result('latest'),['rated-1','rated-0','unrated-0']);
  assert.deepEqual(result('oldest'),['unrated-0','rated-0','rated-1']);
  assert.deepEqual(result('best'),['rated-0','rated-1','unrated-0']);
  assert.deepEqual(result('worst'),['rated-1','rated-0','unrated-0']);
});
test('pagination can see all closed records with fixed-size pages',()=>{
  const rows=E.rowsOf({trades:Array.from({length:151},(_,i)=>t(i,1,i,'target'))});
  const last=E.page(rows,5);
  assert.equal(last.current,5);assert.equal(last.pages,5);assert.equal(last.shown.length,11);assert.equal(last.total,151);
  assert.deepEqual([...Array(5)].flatMap((_,i)=>E.page(rows,i+1).shown),rows);
  assert.equal(E.page([],3).current,1);
});
test('matching-only CSV preserves timestamps and valid zeroes, never inserts a missing R or formula',()=>{
  const rows=E.rowsOf({trades:[t(0,1,20,'stop')],unratedTrades:[{...t(undefined,-1,30,'=SIMULATION("fixture")'),qty:4,money:0,source:'DO NOT EXPORT'}]});
  const selected=E.filter(rows,{side:'sell'});
  const csv=E.csv(selected);
  assert.match(csv,/unrated-0,sell,1970-01-01T00:00:29.000Z,1970-01-01T00:00:30.000Z,10,10,4,unrated,,0,"'=SIMULATION\(""fixture""\)"/);
  assert.doesNotMatch(csv,/rated-0,buy|DO NOT EXPORT/);
  assert.match(E.csv(rows),/buy,.*flat,0,,/);
});
test('coverage reports observed timestamp gaps without inventing their cause or interpolating candles',()=>{
  const bars=[{time:100},{time:160},{time:280},{time:340},{time:700}];
  assert.deepEqual(E.coverage(bars,60),{gaps:2,maxSeconds:360});
  assert.deepEqual(E.coverage(bars,360),{gaps:0,maxSeconds:0});
  assert.equal(E.coverage(bars,undefined),null);
});
