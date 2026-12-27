import test from 'node:test';
import assert from 'node:assert/strict';
import {normalise,candles,stats,replay,parallel,dna,review,echoes,fan,calibration,evolution} from '../assets/aureum-twin.mjs';
const start=1750000020;
const trade={at:start,end:start+1800,entry:100,stop:99,side:1,risk:1,r:1.5,key:'xau'};
const bar=(i,low,high,open=100,close=100)=>({time:start+i*60,low,high,open,close});
test('Only completed, supported journal entries with valid directional risk qualify',()=>{
  const x={symbol:'XAU/USD',side:'buy',entry:100,exit:102,stop:99,openedAt:new Date(start*1000).toISOString(),closedAt:new Date((start+1800)*1000).toISOString(),notes:'private'};
  const rows=normalise([x,null,{...x,stop:null},{...x,stop:101},{...x,symbol:'unknown'},{...x,pending:true}],start+1801);
  assert.equal(rows.length,1);
  assert.equal(rows[0].r,2);
  assert.ok(!('notes' in rows[0]));
  assert.equal(normalise([x],start+60).length,0);
});
test('Candle adapter excludes partial, malformed and duplicate candles',()=>{
  const b=bar(0,99,101);
  assert.deepEqual(candles([b,b,bar(1,99,101),bar(0,102,103),null],60,start+90),[b]);
});
test('Stop takes priority in ambiguous candles and gap losses can exceed 1R',()=>{
  assert.equal(replay(trade,[bar(0,98,105)]).value,-1);
  assert.equal(replay(trade,[bar(0,99.5,101),bar(1,96,100,97)]).value,-3);
  assert.equal(replay({...trade,side:-1,stop:101},[bar(0,96,100.9)],{target:3,cost:.1}).value,2.9);
});
test('Breakeven moves on the next bar only and omitted intervals are never filled',()=>{
  assert.equal(replay(trade,[bar(0,99.1,101),bar(1,99.3,104)],{be:true}).value,0);
  assert.equal(replay(trade,[bar(0,99.1,101),bar(2,99.3,104)]),null);
  assert.equal(replay({...trade,at:start+2},[bar(0,99,101)]),null);
  assert.equal(replay(trade,[bar(15,100,108,101)],{delay:15,target:3}).value,6);
});
test('Comparisons only use the matched baseline and omit missing plan labels',()=>{
  const p=parallel([trade,{...trade,r:4}],new Map([[trade,[bar(0,99.5,104)]]]),.1);
  assert.equal(p[0].recorded.n,1);assert.equal(p[0].recorded.total,1.4);
  assert.equal(p[6].rows.length,0);assert.equal(stats([1,-2,1,-2]).dd,3);
});
test('Guardian and DNA never count future or concurrent exits in a streak',()=>{
  const rows=[{...trade,r:-1,end:start+50},{...trade,r:-1,end:start+100},{...trade,at:start+60,end:start+200}];
  assert.equal(review(rows,0,'xau',1,start+60,false).streak,false);
  assert.equal(review(rows,0,'xau',1,start+110,true).streak,true);
  assert.equal(dna(rows,0)[1].a.n,0);
});
const series=Array.from({length:1200},(_,i)=>{
 const open=100+Math.cos(i/5),close=100+Math.cos((i+1)/5);
 return {time:1700000000+i*3600,open,close,low:Math.min(open,close)-.02,high:Math.max(open,close)+.02};
});
test('Analogues exclude the reference pattern and use disjoint windows',()=>{
 const rows=echoes(series,6);
 assert.ok(rows.length>=10);
 for(const m of rows){
  assert.ok(m.i+6<series.length-24);
  for(const n of rows)if(n!==m)assert.ok(Math.abs(m.i-n.i)>=30);
 }
 assert.equal(fan(rows).length,7);
 assert.ok(calibration(series,6).length>0);
});
test('Changing held-out bars cannot affect selection or training scores',()=>{
 const rank=b=>evolution(b,.05).map(r=>[r.family,r.hold,r.look,r.train.avg]);
 const modified=series.map((x,i)=>i<840?x:{...x,close:x.close*1.3,high:x.high*1.3});
 assert.ok(rank(series).length>0);assert.deepEqual(rank(series),rank(modified));
 for(const r of evolution(series,.05))if(r.test.n) assert.ok(r.test.avg>r.stress.avg);
});
