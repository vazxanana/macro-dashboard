'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const H=require('../assets/astraea-htf'),P=require('../assets/ms-script');
function run(type,budget,step,pointValue=1,prices=[100,100,110,110,110],orders){
  const bars=prices.map((p,i)=>({time:i*60,open:p,high:p,low:p,close:p,volume:10}));
  const code=[
    '//@version=6',
    'strategy("Sizing",initial_capital=10000,default_qty_type=strategy.'+type+',default_qty_value='+budget+',commission_type=strategy.commission.cash_per_contract,commission_value=1)',
    orders||'if bar_index==0\n    strategy.entry("A",strategy.long)\nif bar_index==1\n    strategy.close_all()',
    'plot(strategy.default_entry_qty(close))',
    'plot(strategy.position_size)',
    'plot(strategy.netprofit)'
  ].join('\n');
  return H.runScript(code,bars,P,60,{},{market:'xau',mintick:.01,pointValue,quantityStep:step,scriptFirst:true,executionModel:'tradingview-ohlc',preserveOpenPositions:true});
}
test('cash and equity sizing obey whole contracts before fees and realized profit',()=>{
  for(const [type,budget] of [['cash',550],['percent_of_equity',5.5]]){
    const r=run(type,budget,1,2);
    assert.equal(r.plots[0].v[0],2);
    assert.equal(r.plots[1].v[1],2);
    assert.equal(r.plots[2].v.at(-1),36);
    assert.deepEqual(r.strategy.trades.map(t=>[t.qty,t.fees,t.pnl]),[[2,4,36]]);
  }
});
test('insufficient cash skips a sub-contract entry without charging fees',()=>{
  const r=run('cash',99,1);
  assert.equal(r.plots[0].v[0],0);
  assert.equal(r.strategy.skipped,1);
  assert.deepEqual(r.strategy.trades,[]);
  assert.equal(r.plots[2].v.at(-1),0);
});
test('decimal lot sizing preserves exact multiples and floors the rest at execution',()=>{
  const r=run('cash',30,.1,1,[100,110,120,120,120]);
  assert.ok(Math.abs(r.plots[0].v[0]-.3)<1e-12);
  assert.equal(r.strategy.trades[0].qty,.2);
  assert.equal(r.strategy.trades[0].pnl,1.6);
});
test('a sub-minimum opposite order leaves the open lot intact',()=>{
  const r=run('cash',99,1,1,undefined,'if bar_index==0\n    strategy.entry("A",strategy.long,qty=3)\nif bar_index==1\n    strategy.order("B",strategy.short)');
  assert.deepEqual(r.plots[1].v,[0,3,3,3,3]);
  assert.equal(r.strategy.skipped,1);
  assert.deepEqual(r.strategy.trades,[]);
});
test('an unverified fallback step does not erase small entries or partial closes',()=>{
  const r=run('cash',1,undefined,1,[50000,50000,50000,50000,50000],
    'if bar_index==0\n    strategy.entry("A",strategy.long)\nif bar_index==1\n    strategy.close("A",qty_percent=50)');
  assert.equal(r.plots[1].v[1],.00002);
  assert.equal(r.strategy.trades[0].qty,.00001);
});
test('randomized cash sizing matches integer cents and contract counts',()=>{
  let seed=718;
  const roll=n=>Math.floor((seed=seed*16807%2147483647)*n/2147483647);
  for(let i=0;i<120;i++){
    const price=500+roll(25000),cost=100+roll(450000),scale=[1,10,100][i%3],pv=1+roll(5);
    const expected=Math.floor(cost*scale/(price*pv))/scale;
    const r=run('cash',cost/100,1/scale,pv,Array(5).fill(price/100));
    assert.equal(r.plots[0].v[0],expected);
    assert.equal(r.plots[1].v[1],expected);
    assert.equal(r.strategy.trades.length,Number(expected>0));
    assert.equal(r.plots[2].v.at(-1)+expected*2,0);
  }
});
test('fixed size and explicit reversals use the verified quantity step before charging fees',()=>{
  const r=run('fixed',2.9,1,1,[100,100,110,120,115,115],[
    'if bar_index==0','    strategy.entry("A",strategy.long)',
    'if bar_index==1','    strategy.entry("tiny",strategy.short,qty=0.9)',
    'if bar_index==2','    strategy.entry("B",strategy.short,qty=1.8)',
    'if bar_index==3','    strategy.close_all()'
  ].join('\n'));
  assert.equal(r.plots[0].v[0],2);
  assert.deepEqual(r.plots[1].v,[0,2,2,-1,0,0]);
  assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.qty,t.fees,t.pnl]),[['A',2,4,36],['B',1,2,3]]);
  assert.equal(r.plots[2].v.at(-1),39);
  assert.equal(run('fixed',0.39,.1).strategy.trades[0].qty,.3);
  assert.equal(run('fixed',0.39,undefined).strategy.trades[0].qty,.39);
});
