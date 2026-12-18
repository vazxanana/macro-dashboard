'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {anchoredVWAP}=require('../assets/backtest-engine.js');
const bars=(...weights)=>weights.map((volume,i)=>({time:10+i*10,high:12+6*i,low:6+6*i,close:9+6*i,volume}));
test('anchored HLC3 weights exclude missing, zero, negative and non-finite samples',()=>{
 const rows=bars(undefined,2,0,-4,NaN,3,Infinity);
 const out=anchoredVWAP(rows,10);
 assert.deepEqual({...out,points:out.points.map(([i,v])=>[i,+v.toFixed(12)])},{points:[[1,15],[5,29.4]],skipped:5,reason:null});
 assert.deepEqual(anchoredVWAP(rows,25),{points:[[5,39]],skipped:4,reason:null});
 assert.deepEqual(anchoredVWAP([{time:10,high:NaN,low:1,close:1,volume:10}],10),{points:[],skipped:1,reason:'no-volume'});
 assert.deepEqual(anchoredVWAP(bars('4',0,null),10),{points:[],skipped:3,reason:'no-volume'});
});
test('refuses missing anchored history instead of silently restarting at loaded data',()=>{
 assert.deepEqual(anchoredVWAP(bars(2,4),9),{points:[],skipped:0,reason:'before-history'});
 assert.deepEqual(anchoredVWAP(bars(2,4),21),{points:[],skipped:0,reason:'after-history'});
 assert.deepEqual(anchoredVWAP([],12),{points:[],skipped:0,reason:'no-history'});
});
test('normalizes extreme finite weights without overflow or synthetic values',()=>{
 const rows=bars(Number.MAX_VALUE,Number.MAX_VALUE);
 assert.deepEqual(anchoredVWAP(rows,10),{points:[[0,9],[1,12]],skipped:0,reason:null});
});
