'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../assets/cp-core.js');
const start=Date.UTC(2026,7,3)/1000;
const bar=(minutes,price,volume)=>({time:start+minutes*60,open:price,low:price-3,high:price+3,close:price,volume});
test('daily VWAP resets at UTC midnight, leaves intra-day gaps absent, and resumes from real weights',()=>{
 const data=[bar(1436,80,0),bar(1437,90,200),bar(1438,140,undefined),bar(1439,110,200),bar(1440,190,0),bar(1441,200,5),bar(1442,500,-3),bar(1443,220,15),bar(2881,99,Infinity)];
 const result=C.vwap(data);
 assert.deepEqual(result,[null,90,null,100,null,200,null,215,null]);
 assert.deepEqual(C.IND.vwap.out(data)[0].v,result);
});
test('daily VWAP accepts only valid values and stays numerically finite at large weights',()=>{
 const clean=[bar(0,100,Number.MAX_VALUE),bar(1,120,Number.MAX_VALUE)];
 assert.deepEqual(C.vwap(clean),[100,110]);
 const gaps=[bar(0,100,'10'),bar(1,100,0),bar(2,100,null),{...bar(3,100,10),high:Infinity},bar(4,100,undefined)];
 assert.deepEqual(C.vwap(gaps),[null,null,null,null,null]);
 assert.deepEqual(C.vwap([]),[]);
});
