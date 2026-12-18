'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {run}=require('../scripts/pine-reference-gate.cjs');
const first=1700006400;
const values=[100,101,103,105,107,108];
const bars=values.map((p,i)=>[first+i*60,p,p+1,p-1,p,20]);
const csv=(rows,columns,withPlots,override={})=>[columns.join(','),...rows.map((r,i)=>{
 const b=r.slice(0,columns.length-Number(withPlots));if(withPlots)b.push(override[i]??r[4]);return b.join(',');
})].join('\n');
const headers=['time','open','high','low','close','volume'];
const market=csv(bars,headers,false),ref=csv(bars,[...headers,'close plot'],true);
const source='//@version=6\nstrategy("Gate")\nif bar_index==0\n    strategy.entry("long",strategy.long,qty=1)\nif bar_index==2\n    strategy.close("long")\nplot(close,"close plot")';
const spec={id:'synthetic-gate',origin:'Hand-calculated synthetic closes',baseSec:60,plots:['close plot'],
 options:{pointValue:1,mintick:1},volumePolicy:'required',chartWindow:{firstTime:first,lastTime:first+300,rows:6},
 feedContract:{referenceFeed:'fixture A',candidateFeed:'fixture B',instrument:'fixture',session:'UTC 24h',timezone:'UTC',chartType:'standard'}};
const fills=JSON.stringify([{t0:first+60,t1:first+180,dir:1,entry:101,exit:105,qty:1,pnl:4}]);
const input={referenceCSV:ref,candidateCSV:market,source,spec,fills};
test('same-feed gate detects first candle divergence before evaluating Pine or fill assertions',()=>{
 const changed=bars.map(x=>x.slice());changed[1][2]+=1;changed[3][2]+=5;
 const r=run({...input,source:'invalid intentionally',fills:'bad JSON',candidateCSV:csv(changed,headers,false)});
 assert.equal(r.stage,'candles');assert.equal(r.engineRan,false);assert.equal(r.feed.differingCandles,2);
 assert.equal(r.firstDifference.time,first+60);assert.deepEqual(r.firstDifference.differingFields,['high']);
});
test('same-feed gate rejects two mutually clipped exports and unavailable required volume',()=>{
 const partial=run({...input,referenceCSV:csv(bars.slice(1),[...headers,'close plot'],true),candidateCSV:csv(bars.slice(1),headers,false)});
 assert.equal(partial.stage,'window');assert.equal(partial.firstDifference.field,'firstTime');assert.equal(partial.engineRan,false);
 const omitted=run({...input,candidateCSV:csv(bars,headers.slice(0,-1),false)});
 assert.equal(omitted.stage,'volume');assert.equal(omitted.engineRan,false);
});
test('aligned data checks independently calculated plots and fills, never claims total parity',()=>{
 const r=run(input);assert.equal(r.stage,'asserted-agreement');assert.equal(r.execution.passed,true);
 assert.equal(r.referenceParityVerified,false);assert.equal(r.hashes.closedFills.length,64);
 const difference=run({...input,referenceCSV:csv(bars,[...headers,'close plot'],true,{2:99})});
 assert.equal(difference.stage,'plots-or-closed-fills');assert.equal(difference.firstDifference.time,first+120);
 const wrong=run({...input,fills:fills.replace('"exit":105','"exit":104')});
 assert.equal(wrong.firstDifference.path,'trade 0 exit');
 assert.throws(()=>run({...input,spec:{...spec,chartWindow:null}}),/independently/);
});
