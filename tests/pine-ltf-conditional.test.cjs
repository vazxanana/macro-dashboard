'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),P=require('../assets/ms-script');
const candle=(time,open)=>({time,open,high:open+2,low:open-2,close:open+1});
const bars=Array.from({length:12},(_,i)=>candle(300*i,100+i));
const forms={
 branch:'    if close>open\n        [open,close,time]\n    else\n        [close,open,time]',
 select:'    switch\n        close>open => [open,close,time]\n        => [close,open,time]',
 nested:'    if close>open\n        switch\n            high>low => [open,close,time]\n            => [close,open,time]\n    else\n        [low,high,time]'
};
function run(v,form,rows,ids='[a,b,t]'){
 const src='//@version='+v+'\nstrategy("Sparse",commission_type=strategy.commission.cash_per_contract,commission_value=0.25)\nvalues3()=>\n'+form+'\n'+ids+'=request.security_lower_tf("","1",values3())\n'+
 'n=array.size(a)\nplot(n)\nif n==3 and strategy.position_size==0\n    strategy.entry("L",strategy.long,qty=4)\nif n==2 and strategy.position_size==4\n    strategy.close("L",qty=1)\nif n==1 and strategy.position_size>0\n    strategy.close("L")';
 return P.run('pine',src,bars,{baseSec:300,scriptFirst:true,openScripts:true,security:{rows:{'self:60':rows}},executionModel:'tradingview-ohlc',pointValue:1,quantityStep:1,mintick:.01,preserveOpenPositions:true});
}
for(const v of [5,6])for(const [name,form] of Object.entries(forms)){
 test('empty conditional tuple width '+name+' v'+v,()=>{
  assert.throws(()=>run(v,form,[],'[a,b]'),/Tuple arity/);
  assert.deepEqual(run(v,form,[]).plots[0].v,bars.map(()=>0));
 });
 test('sparse intrabar partial closes '+name+' v'+v,()=>{
  let seed=712;
  for(let trial=0;trial<8;trial++){
   const gap=()=>1+((seed=Math.imul(seed,1664525)+1013904223>>>0)%3);
   const start=trial%3,part=start+gap(),end=part+gap(),counts=bars.map(()=>0);
   counts[start]=3;counts[part]=2;counts[end]=1;
   const rows=counts.flatMap((n,i)=>Array.from({length:n},(_,j)=>candle(i*300+60*j,20+i+j)));
   const r=run(v,form,rows);
   assert.deepEqual(r.plots[0].v,counts);
   assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.qty,t.entry,t.exit,t.pnl]),
    [[part,1],[end,3]].map(([exit,q])=>[start+1,exit+1,q,101+start,101+exit,q*(exit-start-.5)]));
  }
 });
}
for(const v of [5,6])for(const name of ['branch','select']){
 test('unselected arm has different tuple arity '+name+' v'+v,()=>{
  const bad=forms[name].replace('[close,open,time]','[close,open]');
  for(const rows of [[],[bars[0]]])assert.throws(()=>run(v,bad,rows),/Tuple arity/);
 });
}
