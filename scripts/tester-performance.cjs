'use strict';
const S=require('../assets/cp-strategy.js'),assert=require('node:assert/strict');
for(const n of [50000,250000,1000000]){
 const bars=Array.from({length:n},(_,i)=>{const c=100+Math.sin(i/16)*3;return {time:1700000040+i*60,open:c,high:c+.5,low:c-.5,close:c};});
 const spec={rule:'cross',p:{fast:9,slow:21},side:'both',startBal:10000,riskPct:.25,stopK:1.5,targetR:2,maxBars:50,leverage:100};
 const start=performance.now(),r=S.run(bars,spec),ms=performance.now()-start;
 assert.ok(!r.error,r.error);assert.equal(r.n,n);assert.ok(r.trades.length>0);
 console.log(JSON.stringify({candles:n,elapsedMs:Math.round(ms),trades:r.trades.length,heapMiB:Math.round(process.memoryUsage().heapUsed/1048576),fixture:'synthetic EMA cross, not real market data'}));
}
