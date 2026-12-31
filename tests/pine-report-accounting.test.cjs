'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const MS = require('../assets/ms-script.js');
const ST = require('../assets/cp-strategy.js');

const bars = Array.from({length: 70}, (_, i) => ({
  time: 1791153000 + 900*i, open: 100+i, high: 102+i, low: 99+i, close: 101+i
}));
const start = 25000;
const source = `//@version=6
strategy("Synthetic mixed exits", initial_capital=25000, commission_type=strategy.commission.cash_per_contract, commission_value=1, slippage=2)
if bar_index==0
    strategy.entry("A", strategy.long, qty=2)
if bar_index==3
    strategy.close("A")
if bar_index==5
    strategy.entry("B", strategy.long, qty=1)
    strategy.exit("X", "B", stop=100, limit=109)
plot(strategy.position_size)`;
const options = {scriptFirst:true, pointValue:2, mintick:0.25, executionModel:'tradingview-ohlc'};
const spec = {rule:'signals',startBal:10000,costPct:17,slipPct:13};
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} vs ${expected}`);

test('script-first HTML and CSV use broker capital and include all fills, actual quantities and effective costs', () => {
  const broker = MS.run('pine', source, bars, options);
  assert.deepEqual(broker.strategy.costs, {commissionType:'strategy.commission.cash_per_contract',commissionValue:1,slippageTicks:2,tickSize:0.25});
  assert.equal(broker.strategy.trades.length,2);
  assert.deepEqual(broker.strategy.trades.map(t=>t.pnl), [4,3]);
  const run = ST.fromScript(bars, spec, broker);
  const rep = ST.report(run);
  assert.deepEqual([rep.summary.trades, rep.summary.rRatedTrades, rep.summary.unratedTrades], [2,1,1]);
  assert.equal(rep.summary.startBal,start);
  close(rep.summary.endEquity,25007);
  close(rep.summary.returnPct,0.028);
  assert.deepEqual(rep.rows.map(t=>[t.units,t.money,t.equity]), [[2,4,25004],[1,3,25007]]);
  assert.equal(rep.rows[0].R,null);
  assert.ok(rep.rows[1].R>0);
  assert.equal(rep.months[0].n,2);
  assert.equal(rep.months[0].money,7);
  const csv=ST.reportCsv(rep),html=ST.reportHtml(rep);
  for (const output of [csv,html]) {
    assert.match(output,/commission 1 per contract per order side/);
    assert.match(output,/slippage 2 ticks on eligible fills/);
    assert.doesNotMatch(output,/17%|13%|10000/);
  }
  assert.match(csv,/startBal,25000\nendEquity,25007/);
  assert.match(csv,/,2\.0000,,4\.00,25004\.00,/);
  assert.match(html,/Account from 25000 to 25007/);
  assert.match(html,/R and win statistics cover 1 of 2 closed fills/);
});

test('missing verified point value leaves money and equity unavailable, not a fictional workspace balance', () => {
  const noFees=source.replace(', commission_type=strategy.commission.cash_per_contract, commission_value=1, slippage=2','');
  const run=ST.fromScript(bars,spec,MS.run('pine',noFees,bars,{scriptFirst:true}));
  const r=ST.report(run);
  assert.equal(r.summary.startBal,null);
  assert.equal(r.summary.endEquity,null);
  assert.equal(r.summary.returnPct,null);
  assert.ok(r.rows.every(t=>t.equity===null && t.money==null));
  assert.equal(r.months[0].money,null);
  assert.match(ST.reportCsv(r),/startBal,\nendEquity,\n/);
  assert.match(ST.reportHtml(r),/Money equity is not available/);
  assert.doesNotMatch(ST.reportHtml(r),/<polyline/);
});

test('monetary drawdown is measured from the real peak, not estimated from starting capital', () => {
  const fill=(i,pnl)=>({i,j:i+1,t0:bars[i].time,t1:bars[i+1].time,dir:1,entry:100,exit:100+pnl,risk:1,stop:99,qty:1,pnl});
  const run=ST.fromScript(bars,spec,{strategy:{scriptFirst:true,initialCapital:start,pointValue:1,trades:[fill(0,5000),fill(2,-3000)]}});
  close(run.account.maxDD,0.10);
  close(run.account.money,3000);
  assert.equal(ST.report(run).summary.worstFallMoney,3000);
  assert.match(ST.executionCostText({spec}),/17% and slippage of 13% of the stop/);
});
test('mixed stop coverage retains the broker sequence for a shared exit time',()=>{
 const fills=[-100,200,-50].map((pnl,i)=>({i,j:4,t0:bars[i].time,t1:bars[4].time,dir:1,entry:100,exit:100+pnl,risk:i===1?1:null,qty:1,pnl}));
 const run=ST.fromScript(bars,spec,{strategy:{scriptFirst:true,initialCapital:start,pointValue:1,trades:fills}});
 assert.deepEqual(ST.report(run).rows.map(t=>t.equity),[24900,25100,25050]);
 assert.equal(run.account.money,100);
});
for(const version of [5,6])for(const rule of ['ANY','FIFO']){
 test('Pine '+version+' '+rule+' exports actual ticket IDs and groups by UTC entry session and exit month',()=>{
  const candles=[100,100,105,110,90,90].map((open,i)=>({time:Date.UTC(2026,0,31,i*6)/1000,open,high:open+1,low:open-1,close:open}));
  const src=['//@version='+version,'strategy("Attribution",initial_capital=25000,pyramiding=2,close_entries_rule="'+rule+'",commission_type=strategy.commission.cash_per_contract,commission_value=0.5)',
   'if bar_index==0','    strategy.entry("A",strategy.long,qty=1,comment="Old <lot>")',
   'if bar_index==1','    strategy.entry("B",strategy.long,qty=1,comment="New, lot")',
   '    strategy.exit("Take","B",stop=50,limit=110,comment_profit="Target, hit")',
   'if bar_index==3','    strategy.close_all(comment="=flat")','plot(strategy.netprofit)',
   'plot(strategy.closedtrades.entry_id(0)=="B"?1:0)',
   'plot(strategy.closedtrades.entry_comment(0)=="New, lot"?1:0)',
   'plot(strategy.closedtrades.exit_id(0)=="Take"?1:0)',
   'plot(strategy.closedtrades.exit_comment(0)=="Target, hit"?1:0)',
   'plot(strategy.closedtrades.commission(0))'].join('\n');
  const broker=MS.run('pine',src,candles,{...options,pointValue:1,baseSec:21600,preserveOpenPositions:true});
  const rep=ST.report(ST.fromScript(candles,spec,broker)),any=rule==='ANY';
  assert.deepEqual(broker.plots.map(p=>p.v.at(-1)),[-7,any?1:0,any?1:0,1,1,1]);
  assert.deepEqual(rep.months.map(m=>[m.key,m.money]),[['2026-01',any?4:9],['2026-02',any?-11:-16]]);
  assert.deepEqual(rep.sessions.map(s=>s.money),any?[-11,4,0,0]:[9,-16,0,0]);
  assert.equal(rep.summary.endEquity,24993);
  assert.deepEqual(rep.rows.map(t=>[t.entryId,t.exitId,t.fees,t.entryComment,t.exitComment]),[
   [any?'B':'A','Take',1,any?'New, lot':'Old <lot>','Target, hit'],
   [any?'A':'B','Close position order',1,any?'Old <lot>':'New, lot','=flat']]);
  const csv=ST.reportCsv(rep),html=ST.reportHtml(rep);
  assert.match(csv,/entry ID,exit ID,entry comment,exit comment,fees/);
  assert.ok(csv.includes('"Target, hit"'));
  assert.ok(csv.includes("'=flat"));
  assert.match(html,/Old &lt;lot&gt;/);
  assert.doesNotMatch(html,/Old <lot>/);
  assert.match(html,/Close position order/);
 });
}
