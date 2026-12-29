'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),P=require('../assets/ms-script');
function run(version,count,plots){
 const bars=Array.from({length:count+1},(_,i)=>({time:i*60,open:100,high:101,low:99,close:100,volume:1}));
 const src=['//@version='+version,'strategy("Window",initial_capital=100000,commission_type=strategy.commission.cash_per_contract,commission_value=0.5)',
 'if bar_index%2==0','    strategy.entry("L",strategy.long,qty=1)','else','    strategy.entry("S",strategy.short,qty=1)',...plots.map(p=>'plot('+p+')')].join('\n');
 return P.run('pine',src,bars,{baseSec:60,scriptFirst:true,executionModel:'tradingview-ohlc',pointValue:1,mintick:1,preserveOpenPositions:true});
}
test('v5 accepts 9000 fills and stops on the next reversal',()=>{
 assert.equal(run(5,9000,['strategy.closedtrades']).plots[0].v.at(-1),8999);
 assert.throws(()=>run(5,9001,['strategy.closedtrades']),/9000.*order|order.*9000/i);
});
test('v6 trims past exit fills without renumbering trades or losing cumulative fees',()=>{
 const r=run(6,9004,['strategy.closedtrades.first_index','strategy.closedtrades','strategy.closedtrades.entry_price(0)',
  'strategy.closedtrades.exit_bar_index(strategy.closedtrades.first_index)','strategy.closedtrades.commission(2)','strategy.netprofit']);
 assert.deepEqual(r.plots[0].v.slice(-5),[0,0,1,2,3]);
 assert.deepEqual(r.plots.slice(1,5).map(p=>p.v.at(-1)),[9003,null,5,null]);
 assert.equal(r.strategy.terminal.closedNetProfit,-9003);
 assert.equal(r.plots[5].v.at(-1),-9003.5);
 assert.equal(r.strategy.firstClosedIndex,3);
 assert.equal(r.strategy.trades.length,9000);
 assert.equal(r.strategy.trades[0].j,5);
 const report=require('../assets/cp-strategy').fromScript(Array(9005).fill({close:100}),{},r);
 assert.equal(report.executionCount,9000);
 assert.equal(Math.round(report.account.ret*100000),-9003);
});
for(const openScripts of [false,true]){
 test('first_index is v6-only even in inactive branches, editor='+openScripts,()=>{
  const bars=Array.from({length:6},(_,i)=>({time:i*60,open:100,high:101,low:99,close:100}));
  const check=v=>P.run('pine','//@version='+v+'\nstrategy("Index")\nif false\n    x=strategy.closedtrades.first_index\nplot(strategy.closedtrades)',bars,{openScripts,baseSec:60});
  for(const v of [4,5])assert.throws(()=>check(v),/first_index.*v6.*line 4/i);
  assert.doesNotThrow(()=>check(6));
  assert.throws(()=>P.run('pine','//@version=6\nstrategy("Index")\nif false\n    x=strategy.closedtrades.first_index()\nplot(close)',bars,{openScripts,baseSec:60}),/first_index.*variable.*line 4/i);
 });
}
test('partial closes retain original indices and fees across the v6 order window',()=>{
 const bars=Array.from({length:9007},(_,i)=>({time:i*60,open:100,high:101,low:99,close:100,volume:1}));
 const src=['//@version=6','strategy("Partials",initial_capital=100000,commission_type=strategy.commission.cash_per_contract,commission_value=0.5)',
 'if bar_index%3==0','    strategy.entry("L",strategy.long,qty=3)',
 'if bar_index%3==1','    strategy.close("L",qty=1)',
 'if bar_index%3==2','    strategy.close("L")',
 'oldest=strategy.closedtrades.first_index','plot(oldest)','plot(strategy.closedtrades.first_index[1])',
 'plot(strategy.closedtrades.size(oldest))','plot(strategy.closedtrades.entry_bar_index(oldest))',
 'plot(strategy.closedtrades.commission(oldest))','plot(strategy.closedtrades.profit(oldest-1))','plot(strategy.closedtrades)'].join('\n');
 const r=P.run('pine',src,bars,{baseSec:60,scriptFirst:true,executionModel:'tradingview-ohlc',pointValue:1,mintick:1,preserveOpenPositions:true});
 assert.deepEqual(r.plots[0].v.slice(-7),[0,0,1,2,2,3,4]);
 assert.deepEqual(r.plots[1].v.slice(-6),[0,0,1,2,2,3]);
 assert.deepEqual(r.plots.slice(2).map(p=>p.v.at(-1)),[1,7,1,null,6004]);
 assert.equal(r.strategy.trades.length,6000);
 assert.equal(r.strategy.terminal.closedNetProfit,-9006);
});
test('a single close_all fill trims both tickets and carries earlier fees into exported equity',()=>{
 const ST=require('../assets/cp-strategy');
 const bars=Array.from({length:9007},(_,i)=>({time:i*60,open:100,high:101,low:99,close:100,volume:1}));
 const src=['//@version=6','strategy("Two tickets",pyramiding=2,initial_capital=100000,commission_type=strategy.commission.cash_per_order,commission_value=2)',
  'if bar_index%3==0','    strategy.entry("A",strategy.long,qty=1)',
  'if bar_index%3==1','    strategy.entry("B",strategy.long,qty=3)',
  'if bar_index%3==2','    strategy.close_all()',
  'plot(strategy.closedtrades.first_index)','plot(strategy.closedtrades)','plot(strategy.netprofit)'].join('\n');
 const r=P.run('pine',src,bars,{baseSec:60,scriptFirst:true,executionModel:'tradingview-ohlc',pointValue:1,mintick:1,preserveOpenPositions:true});
 assert.deepEqual(r.plots[0].v.slice(-7),[0,0,0,2,2,2,4]);
 assert.deepEqual(r.plots.slice(1).map(p=>p.v.at(-1)),[6004,-18012]);
 assert.deepEqual(r.strategy.trades.slice(0,2).map(t=>[t.id,t.j,t.fees]),[['A',9,2.5],['B',9,3.5]]);
 const run=ST.fromScript(bars,{},r),rep=ST.report(run);
 assert.equal(rep.summary.endEquity,81988);
 assert.equal(rep.summary.trades,6000);
 assert.equal(rep.summary.trimmedTrades,4);
 assert.equal(rep.summary.retainedStartEquity,99988);
 assert.deepEqual(rep.rows.slice(0,2).map(t=>[t.n,t.equity]),[[5,99985.5],[6,99982]]);
 assert.equal(rep.rows.at(-1).equity,81988);
 assert.match(ST.reportCsv(rep),/endEquity,81988/);
 assert.match(ST.reportHtml(rep),/4 earlier trades/);
 assert.ok(r.strategy.trimmedTrades.every(t=>!Object.hasOwn(t,'money')));
});
