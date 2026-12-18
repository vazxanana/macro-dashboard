'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {normalizeTradeExport}=require('../scripts/pine-trade-export.cjs');
const {checkChart}=require('../scripts/pine-chart-export.cjs');

const start=1700006400;
const source='//@version=6\nstrategy("Trade tick tolerance")\nif bar_index==0\n    strategy.entry("E",strategy.long)\nif bar_index==2\n    strategy.close("E")\nplot(strategy.position_size,"Position")';
const chart=['time,open,high,low,close,Position',...[0,1,1,0,0].map((pos,i)=>[start+i*60,100+i,102+i,99+i,101+i,pos].join(','))].join('\n');
const config={id:'tick-budget',origin:'Manual next-open fills, synthetic evidence',baseSec:60,plots:['Position'],options:{pointValue:1,mintick:0.01},tolerance:0.001};
function report(exitPrice){
 const csv=['Trade #,Type,Date and time,Price,Position size (qty)',
  '1,Entry long,2023-11-15T00:01:00Z,101,1',
  '1,Exit long,2023-11-15T00:03:00Z,'+exitPrice+',1'].join('\n');
 const {fills}=normalizeTradeExport(csv);
 return checkChart(chart,source,config,JSON.stringify(fills));
}
test('a configured relative tolerance cannot hide a one-tick closed-fill price change',()=>{
 const wrong=report(103.01);
 assert.equal(wrong.passed,false);
 assert.equal(wrong.mismatches,1);
 assert.equal(wrong.firstMismatch.path,'trade 0 exit');
 assert.equal(wrong.firstMismatch.time,start+180);
});
test('fill tick guard preserves sub-tick precision tolerance and exact matches',()=>{
 assert.equal(report(103).passed,true);
 assert.equal(report(103.000001).passed,true);
});
