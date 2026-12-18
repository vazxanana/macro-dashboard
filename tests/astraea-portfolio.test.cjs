'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const P=require('../assets/astraea-portfolio.js');
function plan(){return P.snapshot(['xau','nas100'],'15m','1000',{riskPct:.25,p:{fast:20}},1700000000000);}
const result={stats:{n:2}};
test('portfolio freezes independent settings and preserves requested market order through failures',async()=>{
 const p={markets:['xau','nas100'],spec:{riskPct:.25,p:{fast:20}}};
 const s=P.snapshot(p.markets,'15m','1000',p.spec,1700000000000);
 p.markets.reverse();p.spec.riskPct=5;p.spec.p.fast=200;
 const calls=[];
 const rows=await P.run(s,{load:async(key,ctx)=>{calls.push([key,ctx.timeframe,ctx.range]);if(key==='nas100')throw Error('Missing data');return [{time:11},{time:12}];},
 evaluate:(bars,spec)=>{assert.deepEqual(spec,{riskPct:.25,p:{fast:20}});return result;}});
 assert.deepEqual(calls,[['xau','15m','1000'],['nas100','15m','1000']]);
 assert.equal(rows[0].candles,2);assert.equal(rows[1].run.error,'Missing data');
 assert.ok(Object.isFrozen(s.spec.p));
});
test('cancellation stops after in-flight request and never evaluates returned data',async()=>{
 const signaler=new AbortController(),calls=[];
 await assert.rejects(P.run(plan(),{load:async(key)=>{calls.push(key);signaler.abort();return [{time:1}];},evaluate:()=>assert.fail('cancelled evaluation'),signal:signaler.signal}),{name:'AbortError'});
 assert.deepEqual(calls,['xau']);
});
test('the exported receipt has verified coverage and withholds combined metrics for a partial run',()=>{
 const rows=[{market:'xau',candles:2,first:11,last:12},{market:'nas100',candles:2,first:21,last:22}];
 const stats={per:[{market:'xau',n:2,total:5,mean:2.5,pf:Infinity,oosN:0},{market:'nas100',error:'Missing data'}],all:{n:2,total:5},account:{ret:.01,maxDD:.005}};
 const s=plan(),r=P.report(s,rows,stats);
 assert.equal(r.combined,null);assert.equal(r.completed,1);assert.equal(r.marketsReport[0].firstOpenUTC,11);
 assert.equal(r.marketsReport[0].profitFactorState,'no-losses');
 assert.equal(r.marketsReport[0].holdoutMeanR,null);
 stats.per[1]={...stats.per[0],market:'nas100'};
 assert.equal(P.report(s,rows,stats).combined.sharedMarginSimulated,false);
});
