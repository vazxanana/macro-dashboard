'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script.js');
const bars=Array.from({length:7},(_,i)=>({time:i*60,open:100,high:101,low:i===1?85:99,close:100}));
function run(src){return MS.run('pine','//@version=6\n'+src,bars,{baseSec:60,scriptFirst:true,pointValue:1,executionModel:'tradingview-ohlc'});}
function closed(rule,qty=''){
 return run('strategy("Attribution",pyramiding=2'+rule+')\nif bar_index==0\n    strategy.entry("Old",strategy.long,qty=5)\nif bar_index==1\n    strategy.entry("New",strategy.long,qty=10)\nif bar_index==2\n    strategy.close("New"'+qty+')\nplot(strategy.position_size)').strategy.trades.filter(t=>t.why==='script').map(t=>[t.id,t.qty,t.j]);
}
test('default market close quantity comes from the requested ID but FIFO starts with the oldest trade',()=>{
 assert.deepEqual(closed(''),[['Old',5,3],['New',5,3]]);
 assert.deepEqual(closed(',close_entries_rule="FIFO"',',qty=2'),[['Old',2,3]]);
 assert.deepEqual(closed('',',qty_percent=50'),[['Old',5,3]]);
});
test('ANY targets the requested trade and caps a quantity exceeding it',()=>{
 assert.deepEqual(closed(',close_entries_rule="ANY"'),[['New',10,3]]);
 assert.deepEqual(closed(',close_entries_rule="ANY"',',qty=12'),[['New',10,3]]);
 assert.throws(()=>closed(',close_entries_rule="bad"'),/close_entries_rule/);
});
test('same-name OCA cancel and reduce groups remain independent',()=>{
 const r=run('strategy("OCA")\nif bar_index==0\n    strategy.order("CancelHigh",strategy.long,qty=1,limit=98,oca_name="G",oca_type=strategy.oca.cancel)\n    strategy.order("CancelLow",strategy.long,qty=1,limit=94,oca_name="G",oca_type=strategy.oca.cancel)\n    strategy.order("ReduceHigh",strategy.long,qty=2,limit=96,oca_name="G",oca_type=strategy.oca.reduce)\n    strategy.order("ReduceLow",strategy.long,qty=4,limit=92,oca_name="G",oca_type=strategy.oca.reduce)\nplot(strategy.position_size)');
 assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.qty]),[['CancelHigh',1],['ReduceHigh',2],['ReduceLow',2]]);
});
function bracket(rule,leg,executionModel){
 const candles=Array.from({length:7},(_,i)=>({time:i*60,open:100,high:i>=3&&leg==='target'?112:101,low:i>=3&&leg==='stop'?88:99,close:100}));
 const src='//@version=6\nstrategy("Bracket",pyramiding=2,commission_type=strategy.commission.cash_per_order,commission_value=2'+rule+')\nif bar_index==0\n    strategy.entry("Old",strategy.long,qty=5)\nif bar_index==1\n    strategy.entry("New",strategy.long,qty=10)\nif bar_index==2\n    strategy.exit("Bracket","New",qty=8,limit=110,stop=90)\nplot(strategy.position_size)';
 return MS.run('pine',src,candles,{baseSec:60,scriptFirst:true,pointValue:1,executionModel}).strategy.trades;
}
test('a later lot triggers its bracket, but FIFO attributes the price fill oldest-first only once',()=>{
 for(const executionModel of ['tradingview-ohlc',undefined]){
  for(const [leg,price] of [['target',110],['stop',90]]){
   const trades=bracket('',leg,executionModel);
   assert.deepEqual(trades.map(t=>[t.id,t.qty,t.exit,t.exitId,t.why]),[['Old',5,price,'Bracket',leg],['New',3,price,'Bracket',leg],['New',7,100,null,'end']]);
   const bracketTrades=trades.slice(0,2);
   assert.ok(Math.abs(bracketTrades.reduce((n,t)=>n+t.fees,0)-(2+0.6+2))<1e-10);
  }
 }
});
test('ANY attributes a named price bracket only to its own trade',()=>{
 const trades=bracket(',close_entries_rule="ANY"','target','tradingview-ohlc');
 assert.deepEqual(trades.map(t=>[t.id,t.qty,t.why]),[['New',8,'target'],['Old',5,'end'],['New',2,'end']]);
});
test('a single FIFO market close pays a cash-per-order execution fee once across split trade rows',()=>{
 const r=run('strategy("Commission",pyramiding=2,commission_type=strategy.commission.cash_per_order,commission_value=2)\nif bar_index==0\n    strategy.entry("Old",strategy.long,qty=5)\nif bar_index==1\n    strategy.entry("New",strategy.long,qty=10)\nif bar_index==2\n    strategy.close("New")\nplot(strategy.position_size)');
 assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.qty,t.fees,t.pnl]),[['Old',5,3,-3],['New',5,2,-2],['New',5,3,-3]]);
});
test('close_all charges one exit fee for multiple trades; per-contract fees are not prorated',()=>{
 for(const [type,fees] of [['cash_per_order',[2.5,3.5]],['cash_per_contract',[4,12]]]){
  const r=run('strategy("Close all",pyramiding=2,commission_type=strategy.commission.'+type+',commission_value=2)\nif bar_index==0\n    strategy.entry("A",strategy.long,qty=1)\nif bar_index==1\n    strategy.entry("B",strategy.long,qty=3)\nif bar_index==2\n    strategy.close_all()\nplot(strategy.position_size)');
  assert.deepEqual(r.strategy.trades.map(t=>t.fees),fees);
 }
});
test('fractional FIFO closes never create a third trade from subtraction residue',()=>{
  let seed=903;
  const roll=()=>1+(seed=seed*16807%2147483647)%30;
  for(let i=0;i<80;i++){
    const a=i?roll():1,b=i?roll():3,extra=i%2;
    const source=[
      '//@version=6','strategy("Decimal FIFO",pyramiding=3,commission_type=strategy.commission.cash_per_order,commission_value=1)',
      'if bar_index==0','    strategy.entry("A",strategy.long,qty='+a/10+')',
      'if bar_index==1','    strategy.entry("B",strategy.long,qty='+b/10+')',
      'if bar_index==2','    strategy.entry("C",strategy.long,qty='+(a+b+1)/10+')',
      'if bar_index==3','    strategy.close("C",qty='+(a+b+extra)/10+')',
      'plot(strategy.closedtrades)','plot(strategy.position_size)','plot(strategy.netprofit)'
    ].join('\n');
    const r=MS.run('pine',source,bars,{baseSec:60,scriptFirst:true,pointValue:1,quantityStep:.1,executionModel:'tradingview-ohlc',preserveOpenPositions:true});
    const rows=r.strategy.trades.map(t=>[t.id,Math.round(t.qty*10)]);
    assert.deepEqual(rows,[['A',a],['B',b],...(extra?[['C',1]]:[])],'case '+i);
    assert.equal(r.plots[0].v[4],2+extra);
    assert.equal(Math.round(r.plots[1].v[4]*10),a+b+1-extra);
    assert.ok(Math.abs(r.plots[2].v[4]+4)<1e-10);
  }
});
test('fully reserved decimal lots cannot pay for an extra bracket or consume a fill limit',()=>{
  let seed=9421;
  const roll=()=>1+(seed=seed*16807%2147483647)%30;
  for(let i=0;i<100;i++){
    const a=i<4?1:roll(),b=i<4?3:roll(),extra=i%4>=2?1:0;
    const rule=i%2?'FIFO':'ANY',qty=(a+b+extra)/10;
    const source=[
      '//@version=6','strategy("Reserved",close_entries_rule="'+rule+'",commission_type=strategy.commission.cash_per_order,commission_value=1)',
      extra?'':'strategy.risk.max_intraday_filled_orders(2)',
      'if bar_index==0','    strategy.entry("L",strategy.long,qty='+qty+')',
      '    strategy.exit("A","L",qty='+a/10+',limit=105)',
      '    strategy.exit("B","L",qty='+b/10+',limit=106)',
      '    strategy.exit("rest","L",limit=101)',
      'plot(strategy.closedtrades)','plot(strategy.position_size)','plot(strategy.netprofit)'
    ].join('\n');
    const r=MS.run('pine',source,bars,{baseSec:60,scriptFirst:true,pointValue:1,mintick:.01,quantityStep:.1,executionModel:'tradingview-ohlc',preserveOpenPositions:true});
    const rows=r.strategy.trades.map(t=>[t.exitId,Math.round(t.qty*10)]);
    assert.deepEqual(rows,extra?[['rest',1]]:[],'case '+i+' '+rule);
    assert.equal(r.plots[0].v.at(-1),extra);
    assert.equal(Math.round(r.plots[1].v.at(-1)*10),a+b);
    assert.ok(Math.abs(r.plots[2].v.at(-1)+1+extra*.9)<1e-10);
  }
});
test('OCA reductions keep the final decimal contracts and their fees on either side',()=>{
  let seed=8401;
  const roll=n=>Math.floor((seed=seed*16807%2147483647)*n/2147483647);
  for(let i=0;i<100;i++){
    const scale=[10,100,1000][i%3],near=i?20+roll(500):40,rest=i?1+roll(6):1;
    const d=i%2?-1:1,side=d>0?'long':'short';
    const order=(id,n,delta)=>'    strategy.order("'+id+'",strategy.'+side+',qty='+n/scale+',limit='+(100-d*delta)+',oca_name="Scale",oca_type=strategy.oca.reduce)';
    const source=['//@version=6','strategy("OCA",commission_type=strategy.commission.cash_per_contract,commission_value=1)',
      'if bar_index==0',order('Far',near+rest,8),order('Near',near,2),
      'if bar_index==1','    strategy.close_all()','plot(strategy.netprofit)'].join('\n');
    const input=bars.map((b,j)=>j===1?{...b,high:110,low:90}:b);
    const r=MS.run('pine',source,input,{baseSec:60,scriptFirst:true,executionModel:'tradingview-ohlc',quantityStep:1/scale,pointValue:1});
    const units=q=>Math.round(q*scale);
    assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.i,t.j,units(t.qty),units(t.fees)]),
      [['Near',1,2,near,2*near],['Far',1,2,rest,2*rest]],'case '+i);
    assert.equal(units(r.plots[0].v.at(-1)),6*rest);
  }
});
test('half of the remaining two contracts closes after a large reduction or net reversal',()=>{
  for(const [initial,amount,id] of [[4.1,3.9,'A'],[3.9,4.1,'B']]){
    const source=['//@version=6','strategy("Residual")','if bar_index==0','    strategy.entry("A",strategy.long,qty='+initial+')',
      'if bar_index==1','    strategy.order("B",strategy.short,qty='+amount+')',
      'if bar_index==2','    strategy.close("'+id+'",qty_percent=50)','plot(strategy.position_size)'].join('\n');
    const r=MS.run('pine',source,bars,{baseSec:60,scriptFirst:true,executionModel:'tradingview-ohlc',quantityStep:.1,pointValue:1,preserveOpenPositions:true});
    assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.j,t.qty]),[['A',2,3.9],[id,3,.1]]);
    assert.equal(r.plots[0].v[3],id==='A'?.1:-.1);
  }
});
