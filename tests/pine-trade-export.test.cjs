'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {normalizeTradeExport}=require('../scripts/pine-trade-export.cjs');
const {checkChart}=require('../scripts/pine-chart-export.cjs');

const header='Trade #,Type,Date and time,"Price USD",Position size (qty),Signal';
const cfg={columns:{price:'Price USD'},zone:'UTC'};
const entry='1,Entry long,2023-11-15 00:01,101,1,"Entry, ""quoted"""';
const exit='1,Exit long,2023-11-15T00:03:00Z,103,1,close';
const csv=[header,exit,entry].join('\r\n');
const stamp=1700006400;
const source='//@version=6\nstrategy("Trade export test")\nif bar_index==0\n    strategy.entry("E",strategy.long)\nif bar_index==2\n    strategy.close("E")\nplot(strategy.position_size,"Position")';
const chart=['time,open,high,low,close,Position',...[0,1,1,0,0].map((pos,i)=>[stamp+i*60,100+i,102+i,99+i,101+i,pos].join(','))].join('\n');

test('offline CSV normalizer checks plotted positions and independently specified trade fills end to end',()=>{
 const config={id:'synthetic-trade-export-shape',origin:'Manual next-open fills; this CSV shape is synthetic',baseSec:60,plots:['Position'],options:{pointValue:1}};
 const {fills,csvSHA256}=normalizeTradeExport('\uFEFF'+csv,cfg);
 assert.match(csvSHA256,/^[a-f0-9]{64}$/);
 assert.deepEqual(fills,[{t0:stamp+60,t1:stamp+180,dir:1,entry:101,exit:103,qty:1}]);
 const ok=checkChart(chart,source,config,JSON.stringify(fills));
 assert.equal(ok.passed,true);
 assert.equal(ok.referenceParityVerified,false);
 const wrong=normalizeTradeExport(csv.replace(',103,',',104,'),cfg);
 const diff=checkChart(chart,source,config,JSON.stringify(wrong.fills));
 assert.equal(diff.passed,false);
 assert.equal(diff.firstMismatch.path,'trade 0 exit');
 assert.equal(diff.firstMismatch.time,stamp+180);
});
test('pairs by trade number and outputs stable ascending order independent of row order',()=>{
 const second=['2,Exit short,2023-11-15T01:06:00+01:00,100,2,x','2,Entry short,2023-11-15T00:05:00Z,101,2,y'];
 const {fills}=normalizeTradeExport([header,...second,entry,exit].join('\n'),cfg);
 assert.deepEqual(fills[1],{t0:stamp+300,t1:stamp+360,dir:-1,entry:101,exit:100,qty:2});
 assert.equal(fills[0].dir,1);
});
test('does not silently fix ambiguous, incomplete, duplicate, inconsistent or malformed exports',()=>{
 const withRows=(...rows)=>[header,...rows].join('\n');
 assert.throws(()=>normalizeTradeExport(csv,{columns:cfg.columns}),/explicit zone/);
 assert.throws(()=>normalizeTradeExport(csv,{...cfg,zone:'Europe/London'}),/UTC/);
 assert.throws(()=>normalizeTradeExport(csv,{...cfg,columns:{price:'Trade #'}}),/distinct/);
 assert.throws(()=>normalizeTradeExport(withRows(entry),cfg),/missing an entry or exit/);
 assert.throws(()=>normalizeTradeExport(withRows(entry,exit,exit),cfg),/Duplicate exit/);
 assert.throws(()=>normalizeTradeExport(withRows(entry,exit.replace('Exit long','Exit short')),cfg),/direction/);
 assert.throws(()=>normalizeTradeExport(withRows(entry,exit.replace(',1,close',',2,close')),cfg),/quantity/);
 assert.throws(()=>normalizeTradeExport(withRows(entry,exit.replace('00:03','00:00')),cfg),/chronology/);
 assert.throws(()=>normalizeTradeExport(withRows(entry.replace('11-15','11-31'),exit),cfg),/Invalid trade date/);
 assert.throws(()=>normalizeTradeExport(withRows(entry,exit.replace('Exit long','Open')),cfg),/closed trades only/);
 assert.throws(()=>normalizeTradeExport(withRows(entry+',',exit),cfg),/Wrong field count/);
 assert.deepEqual(normalizeTradeExport(header,cfg).fills,[]);
});
