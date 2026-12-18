'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../assets/cp-core.js');
const candles=[{time:1772409600,open:100,high:101,low:99,close:100,volume:8},{time:1772410500,open:100,high:103,low:99,close:102,volume:9}];
const lower=[...candles];
const context={runAtUtc:'2026-03-03T00:00:00Z',market:'xau',interval:'15m',frameSeconds:900,feed:'fixture',replay:false,openCandleMayBeIncluded:false,language:'pine',mode:'script',minTick:.01,pointValue:1};
const base={executionCount:4,scriptFirst:false,spec:{oos:20,startBal:1000,riskPct:1,p:{v:1}},unratedTrades:[],
 stats:{n:4,total:3,maxDD:1.5},outSample:{n:2,mean:.25},account:{startBal:1000,riskPct:1,ret:.03}};
const pick=(result,label)=>result.rows.find(row=>row.label===label);
const run=(result=base,bars=candles,extra={},l)=>C.runReceipt(result,bars,{...context,...extra},l);

test('same ordered candle fingerprints and execution assumptions permit arithmetic, not forecasts',async()=>{
 const before=await run(),after=await run({...base,spec:{...base.spec,p:{v:2}},stats:{n:4,total:5,maxDD:1.25},account:{...base.account,ret:.05}});
 assert.equal(C.runCanPin(before),true);
 const comparison=C.compareRunReceipts(before,after);
 assert.equal(comparison.matched,true);assert.equal(comparison.settingsChanged,true);
 assert.equal(pick(comparison,'Total rated R').delta,2);
 assert.equal(pick(comparison,'Worst rated drawdown').delta,-.25);
 assert.ok(Math.abs(pick(comparison,'Account return').delta-.02)<1e-12);
});

test('same date and bar count is insufficient; change one candle, feed, replay, or contract and suppress every delta',async()=>{
 const before=await run();
 const runs=[await run(base,[...candles.slice(0,1),{...candles[1],volume:29}]),await run(base,candles,{feed:'different'}),
  await run(base,candles,{replay:true}),await run(base,candles,{pointValue:2}),
  await run(base,candles,{openCandleMayBeIncluded:true})];
 assert.deepEqual(runs.slice(0,1).map(r=>r.chartCandles.count),[before.chartCandles.count]);
 assert.equal(runs[0].chartCandles.firstOpenUtc,before.chartCandles.firstOpenUtc);
 assert.equal(runs[0].chartCandles.lastOpenUtc,before.chartCandles.lastOpenUtc);
 for(const latest of runs){
  const c=C.compareRunReceipts(before,latest);assert.equal(c.matched,false);assert.ok(c.rows.every(r=>r.delta===null));
 }
 assert.equal(C.runCanPin(runs.at(-1)),false);
 const noHash=structuredClone(before);noHash.chartCandles.sha256=null;
 assert.equal(C.runCanPin(noHash),false);assert.equal(C.compareRunReceipts(before,noHash).matched,false);
});

test('matching lower input fingerprint is required when the magnifier is used',async()=>{
 const before=await run(base,candles,{lowerInterval:'5m'},lower);
 const changed=await run(base,candles,{lowerInterval:'5m'},[{...lower[0],high:102},lower[1]]);
 const off=await run();const missing=await run(base,candles,{lowerInterval:'5m'});
 assert.equal(C.compareRunReceipts(before,before).matched,true);
 for(const latest of [changed,off,missing]){
  const c=C.compareRunReceipts(before,latest);assert.equal(c.matched,false);assert.match(c.reasons.join(' '),/lower candles differ/);
 }
 assert.equal(C.runCanPin(missing),false);
});

test('different holdout split, unrated fills, and account assumptions suppress only affected metrics',async()=>{
 const before=await run();
 const after=await run({...base,spec:{...base.spec,oos:25},unratedTrades:[{}],account:{...base.account,riskPct:2}});
 const c=C.compareRunReceipts(before,after);
 assert.equal(c.matched,true);assert.equal(c.sameHoldout,false);assert.equal(c.allRated,false);assert.equal(c.sameAccount,false);
 assert.equal(pick(c,'Executions').delta,0);
 for(const row of ['Holdout avg R','Total rated R','Worst rated drawdown','Account return'])assert.equal(pick(c,row).delta,null);
});
