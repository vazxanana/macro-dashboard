'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {runChartStrategy}=require('../assets/cp-core.js');
const Engine=require('../assets/ms-script.js');
const HTF=require('../assets/astraea-htf.js');
const ST=require('../assets/cp-strategy.js');

test('opening-range levels, next-open fills and net P&L match checked-in synthetic CSV',()=>{
  // 22:00 UTC = 17:00 EST. The session samples bars 1–4, so its high is
  // max(104,106,107,110)=110 and low is min(99,102,104,105)=99.
  // Market fills use next open ± one 0.25 tick. One contract is worth
  // 2 per price unit and pays 0.25 per side: (0.50 * 2) - 0.50 = 0.50,
  // then (3.50 * 2) - 0.50 = 6.50. No real feed or TradingView capture.
  const raw=fs.readFileSync(path.join(__dirname,'fixtures/pine/opening-range-csv-baseline.csv'),'utf8');
  const rows=raw.trimEnd().split(/\r?\n/).slice(1).map(row=>row.split(','));
  assert.ok(rows.every((row,i)=>row.length===13&&Number(row[0])===i));
  const start=Date.parse('2025-01-07T22:00:00Z')/1000;
  const bars=rows.map(([i,o,h,l,c])=>({time:start+3600*Number(i),open:+o,high:+h,low:+l,close:+c}));
  const fixture=fs.readFileSync(path.join(__dirname,'fixtures/obs-opening-range-mechanics.pine'),'utf8');
  const source=fixture.replace(/^indicator\(.*\)$/m,'strategy("Synthetic opening-range baseline", overlay=true, max_lines_count=4, max_labels_count=2, initial_capital=25000, slippage=1, commission_type=strategy.commission.cash_per_order, commission_value=0.25)')+`
plot(rangeHigh, "Range upper")
plot(rangeLow, "Range lower")
if bar_index == 5 and close > rangeHigh
    strategy.entry("A", strategy.long)
if bar_index == 7
    strategy.close("A")
if bar_index == 8 and close == rangeHigh
    strategy.entry("B", strategy.short)
if bar_index == 10
    strategy.close("B")
`;
  const output=runChartStrategy(Engine,HTF,{lang:'pine',code:source},bars,3600,{mintick:0.25,pointValue:2});
  for(const [title,col] of [['Range upper',5],['Range lower',6]]){
    assert.deepEqual(output.plots.find(p=>p.title===title)?.v,rows.map(r=>r[col]===''?null:Number(r[col])),title);
  }
  const expected=rows.filter(r=>r[7]).map(r=>({id:r[7],dir:r[8]==='long'?1:-1,i:+r[9],j:+r[0],entry:+r[10],exit:+r[11],pnl:+r[12]}));
  assert.equal(expected.length,2,'fixture must contain both closed trades');
  assert.deepEqual(output.strategy.trades.map(({id,dir,i,j,entry,exit,pnl})=>({id,dir,i,j,entry,exit,pnl})),expected);
  assert.deepEqual(output.drawings.filter(d=>d.drawing==='line').map(d=>[d.x1,d.x2,d.y1,d.y2]),[[1,4,110,110],[1,4,99,99]]);
  const expectedNet=expected.reduce((sum,t)=>sum+t.pnl,0);
  assert.equal(output.strategy.terminal.netProfit,expectedNet);
  assert.deepEqual(output.strategy.terminal.openTrades,[]);
  const report=ST.report(ST.fromScript(bars,{rule:'signals'},output));
  assert.equal(report.summary.trades,expected.length);
  assert.equal(report.summary.endEquity-report.summary.startBal,expectedNet);
  assert.deepEqual(report.rows.map(r=>r.money),expected.map(r=>r.pnl));
  const exported=ST.reportCsv(report).split('\n');
  assert.ok(exported.includes('trades,'+expected.length));
  assert.ok(exported.includes('endEquity,'+(25000+expectedNet)));
  const ledgerHeader=exported.findIndex(row=>row.startsWith('n,side,entry time,entry,'));
  assert.ok(ledgerHeader>0);
  assert.deepEqual(exported.slice(ledgerHeader+1,-1).map(row=>{const f=row.split(',');return [f[2],Number(f[10])];}),expected.map(t=>[new Date(bars[t.i].time*1000).toISOString(),t.pnl]));
});
