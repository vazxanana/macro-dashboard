'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {checkChart}=require('../scripts/pine-chart-export.cjs');

const source='//@version=6\nstrategy("Reference shape")\nif bar_index==0\n    strategy.entry("E",strategy.long)\nif bar_index==2\n    strategy.close("E")\nplot(strategy.position_size,"Position")';
const spec={id:'paired-analytic',origin:'Manual next-open fills, not TradingView',baseSec:60,plots:['Position'],options:{pointValue:1}};
const stamp=1700006400;
const csv=['time,open,high,low,close,Position',...[0,1,1,0,0].map((pos,i)=>[stamp+i*60,100+i,102+i,99+i,101+i,pos].join(','))].join('\n');
const fill={t0:stamp+60,t1:stamp+180,dir:1,entry:101,exit:103,qty:1,fees:0,pnl:2};

test('paired evidence checks ordered sizes, prices, timestamps and P/L in the same run as chart plots',()=>{
 const raw=JSON.stringify([fill]), report=checkChart(csv,source,spec,raw);
 assert.equal(report.passed,true);
 assert.equal(report.fills,1);
 assert.equal(report.referenceKind,'chart-csv-and-normalized-fills');
 assert.equal(report.referenceParityVerified,false);
 assert.match(report.fillsSHA256,/^[0-9a-f]{64}$/);
 const wrong=checkChart(csv,source,spec,JSON.stringify([{...fill,t1:fill.t1+1}]));
 assert.equal(wrong.mismatches,1);
 assert.equal(wrong.diffs[0].path,'trade 0 t1');
 assert.equal(wrong.firstMismatch.time,fill.t1);
 assert.equal(checkChart(csv,source,spec,'[]').passed,false);
});
test('paired evidence rejects invalid records instead of performing a count-only check',()=>{
 for(const bad of [{},{...fill,unknown:1},{...fill,qty:0},{...fill,t1:fill.t0-1},{...fill,entry:'101'},{...fill,dir:0}]){
  assert.throws(()=>checkChart(csv,source,spec,JSON.stringify([bad])),/Invalid normalized fill/);
 }
});

test('chart comparison uses supplied lower timeframe data and identifies changed evidence',()=>{
 const script='//@version=6\nindicator("Independent candles")\nplot(request.security(syminfo.tickerid,"1",close),"Lower")';
 const chart=['time,open,high,low,close,Lower',...Array.from({length:5},(_,i)=>[stamp+i*300,100,150,90,100,105+5*i].join(','))].join('\n');
 const lower=Array.from({length:25},(_,i)=>({time:stamp+i*60,open:100+i,high:102+i,low:99+i,close:101+i}));
 const config={...spec,baseSec:300,plots:['Lower'],external:{'self:60':lower}};
 const ok=checkChart(chart,script,config);
 assert.equal(ok.passed,true);
 lower[4].close=104;
 const wrong=checkChart(chart,script,config);
 assert.equal(wrong.mismatches,1);
 assert.equal(wrong.firstMismatch.time,stamp);
 assert.notEqual(wrong.configSHA256,ok.configSHA256);
 assert.throws(()=>checkChart(chart,script,{...config,external:undefined}),/Load comparison candles/);
});
