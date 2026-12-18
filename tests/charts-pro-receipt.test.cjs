'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const C = require('../assets/cp-core');
const candles = [
 {time:0,open:12,high:15,low:11,close:14,volume:9},
 {time:900,open:14,high:17,low:13,close:16,volume:12}
];
const context={runAtUtc:'2026-03-02T00:30:00.000Z',market:'xau',interval:'15m',frameSeconds:900,
 feed:'AureumDesk chart candle service',replay:false,mode:'script',language:'pine',lowerInterval:'5m',private:'not-exported'};
const result={source:'private-script',name:'private-name',spec:{rule:'cross',costPct:2,p:{fast:8},private:'not-exported'},
 trades:[{price:17,private:'trade-row'}],unratedTrades:[{private:'unrated-row'}],executionCount:2,
 stats:{n:1,winRate:1,total:1,mean:1,pf:Infinity},outSample:{n:0,mean:null}};
test('receipt keeps simulation assumptions, UTC coverage and summaries but no source or ledger',async()=>{
 const out=await C.runReceipt(result,candles,context,candles);
 assert.deepEqual(out.chartCandles,{count:2,firstOpenUtc:'1970-01-01T00:00:00.000Z',lastOpenUtc:'1970-01-01T00:15:00.000Z',
  sha256:'14d7eb868c3dd9f0b3ee97198c7a13be8e86810fd54b35c0ea76d0024ef9988d'});
 assert.equal(out.magnifierCandles.sha256,out.chartCandles.sha256);
 assert.equal(out.execution.magnifierInterval,'5m');
 assert.equal(out.summary.executions,2);assert.equal(out.summary.withoutDefinedRisk,1);
 assert.equal(out.summary.holdout.averageR,null);assert.equal(out.summary.account,null);
 assert.deepEqual(out.settings,{costPct:2,rule:'cross',parameters:{fast:8}});
 assert.doesNotMatch(JSON.stringify(out),/private-|not-exported|trade-row|unrated-row/);
});
test('receipt fingerprints a captured candle sequence while hashing asynchronously',async()=>{
 const input=candles.map(b=>({...b}));
 const pending=C.runReceipt(result,input,context);
 input[1].close++;
 const original=await pending, revised=await C.runReceipt(result,input,context);
 assert.notEqual(original.chartCandles.sha256,revised.chartCandles.sha256);
 assert.equal(original.magnifierCandles,null);
});
