'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script');

// Hand-calculated local conformance cases, not TradingView exports.
// Settings and index/timing are explicit; no fixture relies on random candles.
const candle=(time,[open,high,low,close])=>({time,open,high,low,close});
function data(...candles){
 return Array.from({length:6},(_,i)=>candle(i*60,candles[i]||[100,100,100,100]));
}
function run(bars,body,settings='',options={}){
 return MS.run('pine','//@version=6\nstrategy("Roadmap broker"'+settings+')\n'+body,bars,{
  baseSec:60,scriptFirst:true,executionModel:'tradingview-ohlc',mintick:1,pointValue:1,...options,
 });
}
const start='if bar_index==0\n    strategy.entry("E",strategy.long)';
const at=(n,body)=>'\nif bar_index=='+n+'\n    '+body;
const positions='\nplot(strategy.position_size)';
const execution=t=>[t.i,t.j,t.entry,t.exit,t.qty,t.why];

test('T01: a market order fills next open at 103; a final-bar order has no fill',()=>{
 const bars=data([100,100,100,100],[103,106,102,105],[104,104,104,104]);
 const result=run(bars,start+at(1,'strategy.close("E")')+positions);
 assert.deepEqual(result.strategy.trades.map(execution),[[1,2,103,104,1,'script']]);
 assert.equal(result.plots[0].v[0],0);
 assert.equal(result.plots[0].v[1],1);
 const end=run(bars,at(5,'strategy.entry("Late",strategy.long)')+positions);
 assert.equal(end.strategy.trades.length,0);
 assert.equal(end.plots[0].v.at(-1),0);
 // Result does not expose a pending-order ledger; no fill is all we can assert here.
});

test('T04: a protective stop gapped through at 90 executes at 90 rather than the 95 stop',()=>{
 const bars=data([100,100,100,100],[100,103,99,102],[90,93,88,91]);
 const result=run(bars,start+at(1,'strategy.exit("Stop","E",stop=95)'));
 assert.deepEqual(result.strategy.trades.map(execution),[[1,2,100,90,1,'stop']]);
 assert.equal(result.strategy.trades[0].exitId,'Stop');
});

test('T05: reversing long 2 to short 3 sends 5 units with matching fees',()=>{
 const r=run(data(),start.replace('strategy.long)','strategy.long,qty=2)')+
  at(1,'strategy.entry("S",strategy.short,qty=3)')+at(2,'strategy.close("S")')+positions,
  ',commission_type=strategy.commission.cash_per_contract,commission_value=1');
 assert.deepEqual(r.plots[0].v,[0,2,-3,0,0,0]);
 assert.deepEqual(r.strategy.trades.map(t=>[t.qty,t.fees,t.pnl]),[[2,4,-4],[3,6,-6]]);
 // This reconstructs the five reversing units from the two fees/lots.
 // The returned ledger does not expose a distinct gross order event.
});

test('T06: partial wins and losses cancel; six units each cost one in fees',()=>{
 const bars=data([100,100,100,100],[100,100,100,100],[106,106,106,106],
  [97,97,97,97],[97,97,97,97],[97,97,97,97]);
 const result=run(bars,start.replace('strategy.long)','strategy.long,qty=3)')+
  at(1,'strategy.close("E",qty=1)')+at(2,'strategy.close("E",qty=2)'),
  ',commission_type=strategy.commission.cash_per_contract,commission_value=1');
 const t=result.strategy.trades;
 assert.deepEqual(t.map(x=>[x.j,x.qty,x.entry,x.exit,x.fees,x.pnl]),[[2,1,100,106,2,4],[3,2,100,97,4,-10]]);
 assert.equal(t.reduce((sum,x)=>sum+(x.exit-x.entry)*x.qty,0),0);
 assert.equal(t.reduce((sum,x)=>sum+x.pnl,0),-6);
});

test('T07: one adverse .25 tick each way at point value 20 yields gross 90 and net 86',()=>{
 const bars=data([20000,20000,20000,20000],[20000,20001,19999,20001],[20005,20006,20004,20005],
  [20005,20005,20005,20005],[20005,20005,20005,20005],[20005,20005,20005,20005]);
 const result=run(bars,start+at(1,'strategy.close("E")')+'\nplot(strategy.equity)',
  ',initial_capital=10000,slippage=1,commission_type=strategy.commission.cash_per_order,commission_value=2',
  {mintick:.25,pointValue:20});
 const [t]=result.strategy.trades;
 assert.deepEqual(execution(t),[1,2,20000.25,20004.75,1,'script']);
 assert.equal((t.exit-t.entry)*20,90);
 assert.equal(t.fees,4);
 assert.equal(t.pnl,86);
 assert.equal(result.plots[0].v.at(-1),10086);
});

function t13(options){
 const bars=data([100,100,100,100],[100,101,99,100],[100,104,100,104],[104,104,104,104],
  [104,106,104,106],[106,107,106,107]);
 return run(bars,start+'\nplot(strategy.openprofit)\nplot(strategy.closedtrades)', '',options);
}
test('T13: the final script calculation sees open profit 7 and zero closed trades',()=>{
 const r=t13();
 assert.deepEqual(r.plots.map(p=>p.v.at(-1)),[7,0]);
});
test('T13 reference terminal ledger preserves open trades and unrealized P&L without changing legacy reports',()=>{
 const r=t13({preserveOpenPositions:true});
 assert.deepEqual(r.strategy.trades,[]);
 const {openTrades,openProfit,positionSize,markPrice}=r.strategy.terminal;
 assert.deepEqual([openProfit,positionSize,markPrice],[7,1,107]);
 assert.deepEqual(openTrades.map(t=>[t.id,t.qty,t.entry,t.i,t.t0]),[['E',1,100,1,60]]);
 const legacy=t13();
 assert.deepEqual(legacy.strategy.trades.map(execution),[[1,5,100,107,1,'end']]);
 assert.equal(legacy.strategy.terminal,undefined);
});

test('T15: stop-limit fills on a post-activation touch, not on a pre-activation low',()=>{
 const body=start.replace('strategy.long)','strategy.long,stop=104,limit=96)')+at(2,'strategy.close("E")')+positions;
 const highFirst=run(data([100,100,100,100],[103,105,95,100],[100,100,100,100]),body);
 const lowFirst=run(data([100,100,100,100],[97,105,95,100],[100,100,100,100]),body);
 const laterRetest=run(data([100,100,100,100],[97,105,95,100],[100,101,95,100]),body);
 assert.deepEqual(highFirst.strategy.trades.map(execution),[[1,3,96,100,1,'script']]);
 assert.deepEqual(lowFirst.strategy.trades.map(execution),[]);
 assert.deepEqual(laterRetest.strategy.trades.map(execution),[[2,3,96,100,1,'script']]);
});

function t19(version,margins,options={},side="long"){
 return MS.run('pine','//@version='+version+'\nstrategy("Margin default",initial_capital=100'+margins+')\n'+
  'if bar_index==0\n    strategy.entry("E",strategy.'+side+',qty=3)\nplot(strategy.position_size)',
  Array.from({length:6},(_,i)=>candle(i*60,[50,50,50,50])),
  {baseSec:60,scriptFirst:true,executionModel:'tradingview-ohlc',mintick:1,pointValue:1,quantityStep:1,...options});
}
test('T19 explicit 100% margin rejects a 150-notional position on 100 capital in both versions',()=>{
 for(const v of [5,6])assert.equal(t19(v,',margin_long=100,margin_short=100').plots[0].v[1],0);
 assert.equal(t19(5,'').plots[0].v[1],3);
});
test('T19 opt-in default margins follow Pine v5 (0%) and v6 (100%) on both sides',()=>{
 const ref={versionedMarginDefaults:true};
 for(const [side,sign] of [['long',1],['short',-1]]){
  assert.equal(t19(5,'',ref,side).plots[0].v[1],sign*3);
  assert.equal(t19(6,'',ref,side).plots[0].v[1],0);
  assert.equal(t19(6,'',{},side).plots[0].v[1],sign*3); // legacy omitted margin
  assert.equal(t19(6,',margin_long=0,margin_short=0',ref,side).plots[0].v[1],sign*3);
  assert.equal(t19(5,',margin_long=100,margin_short=100',ref,side).plots[0].v[1],0);
 }
 assert.throws(()=>t19(6,'',{...ref,quantityStep:undefined}),/verified point value and minimum quantity increment/);
});

test('T26: immediate close_all closes both lots at the signal close, not the next open or the control entry',()=>{
 const bars=data([100,100,100,100],[101,103,101,103],[104,110,104,109],[120,120,120,120],[125,125,125,125]);
 for(const immediate of [true,false]){
  const body=start+at(1,'strategy.entry("B",strategy.long)')+
   at(2,'strategy.close_all(immediately='+immediate+')\n    strategy.entry("Control",strategy.long)')+
   at(3,'strategy.close("Control")')+positions;
  const r=run(bars,body,',pyramiding=2',{preserveOpenPositions:true});
  assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.i,t.j,t.entry,t.exit,t.qty]),
   [['E',1,immediate?2:3,101,immediate?109:120,1],['B',2,immediate?2:3,104,immediate?109:120,1],['Control',3,4,120,125,1]]);
  assert.equal(r.strategy.terminal.positionSize,0);
 }
});

test('T26: immediate named close reduces only the named lot under ANY and leaves a regular close pending',()=>{
 const bars=data([100,100,100,100],[101,103,101,103],[104,110,104,109],[120,120,120,120]);
 const body=start+at(1,'strategy.entry("B",strategy.long,qty=2)')+
  at(2,'strategy.close("B",qty=1,immediately=true)\n    strategy.close("E")')+positions;
 const r=run(bars,body,',pyramiding=2,close_entries_rule="ANY"',{preserveOpenPositions:true});
 assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.i,t.j,t.entry,t.exit,t.qty]),[['B',2,2,104,109,1],['E',1,3,101,120,1]]);
 assert.equal(r.strategy.terminal.positionSize,1);
});

for(const side of ['long','short'])for(const kind of ['target','stop'])test('T21: '+side+' '+kind+' selects the version-specific paired level',()=>{
 const sign=(side==='long'?1:-1)*(kind==='target'?1:-1);
 const p=x=>100+sign*x;
 const reach=x=>[100,Math.max(100,p(x)),Math.min(100,p(x)),100];
 for(const absDist of [2,8])for(const version of [5,6]){
  const body='if bar_index==0\n    strategy.entry("E",strategy.'+side+')'+
   at(1,'strategy.exit("X","E",'+(kind==='target'?'profit=4,limit=':'loss=4,stop=')+p(absDist)+')');
  const r=MS.run('pine','//@version='+version+'\nstrategy("T21")\n'+body,
    data(reach(0),reach(0),reach(5),reach(9)),
    {baseSec:60,scriptFirst:true,executionModel:'tradingview-ohlc',mintick:1,pointValue:1,preserveOpenPositions:true});
  const dist=version===5?absDist:Math.min(4,absDist);
  assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.entry,t.exit,t.qty]),[[1,dist>5?3:2,100,p(dist),1]],'v'+version+', absolute distance '+absDist);
 }
});
