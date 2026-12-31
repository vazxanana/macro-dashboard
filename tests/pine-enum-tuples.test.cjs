'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script'),H=require('../assets/astraea-htf');
const bars=Array.from({length:12},(_,i)=>({time:i*60,open:100+i,high:101+i,low:99+i,close:100+i}));
const defs='enum Side\n    buy\n    sell\nenum Filter\n    buy\n    skip\n';
for(const version of [5,6])for(const openScripts of [false,true]){
 const suffix=' v'+version+' editor='+openScripts;
 const run=body=>MS.run('pine','//@version='+version+'\nindicator("Identity")\n'+defs+body+'\nplot(1)',bars,{baseSec:60,openScripts});
 test('destructured enum identity follows each returned position'+suffix,()=>{
  const pair='pair(Side s) => [Filter.buy, close, s]\n[filter, _, side]=pair(Side.sell)\n';
  assert.throws(()=>run(pair+'Filter bad=side'),/incompatible enum types/i);
  assert.throws(()=>run(pair+'filter:=Side.sell'),/incompatible enum types/i);
  assert.throws(()=>run(pair+'if false\n    side:=Filter.buy'),/incompatible enum types/i);
  assert.doesNotThrow(()=>run(pair+'Filter good=filter\nSide ok=side'));
 });
 test('tuple branch results compare corresponding enum positions'+suffix,()=>{
  const conditional='[first,_,last]=if true\n    [Filter.buy,0,Side.buy]\nelse\n    [Filter.skip,1,Side.sell]\n';
  assert.throws(()=>run(conditional+'Side bad=first'),/incompatible enum types/i);
  assert.throws(()=>run(conditional.replace('1,Side.sell','1,Filter.buy')),/incompatible enum types/i);
  assert.doesNotThrow(()=>run(conditional+'Filter f=first\nSide s=last'));
  assert.throws(()=>run('pair() => [Filter.buy,Side.sell]\n[x,_,y]=pair()'),/tuple.*(arity|length|values)/i);
 });
 test('selected enum controls confirmed three-minute entries and partial exits'+suffix,()=>{
  const src=['//@version='+version,'strategy("Tuple ledger",commission_type=strategy.commission.cash_per_contract,commission_value=0.25)',defs,
   'plan(Side s) => [s,4,1]','[direction,sz,part]=plan(input.enum(Side.buy,"Bias"))',
   'signal=request.security(syminfo.tickerid,"3",close,gaps=barmerge.gaps_on)',
   'if signal==102','    strategy.entry("E",direction==Side.buy?strategy.long:strategy.short,qty=sz)',
   'if signal==105','    strategy.close("E",qty=part)','if bar_index==7','    strategy.close_all()','plot(signal)'].join('\n');
  for(const [Bias,d] of [['buy',1],['sell',-1]]){
   const opts={inputs:{Bias},market:'btcusd',baseSec:60,scriptFirst:true,executionModel:'tradingview-ohlc',mintick:.01,pointValue:1};
   const p=openScripts?null:H.prepare(src,bars,MS,60);
   const r=openScripts?H.runScript(src,bars,MS,60,{},opts):MS.run('pine',p.source,p.bars,{...opts,externalSeries:p.externalSeries});
   assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.dir,t.qty,t.entry,t.exit,t.fees,t.pnl]),[[3,6,d,1,103,106,.5,d*3-.5],[3,8,d,3,103,108,1.5,d*15-1.5]]);
  }
 });
}
for(const openScripts of [false,true]){
 const run=body=>MS.run('pine','//@version=6\nindicator("Tuple")\npair() => [1,2]\n'+body,bars,{baseSec:60,openScripts});
 test('plain function tuple arity editor='+openScripts,()=>{
  assert.throws(()=>run('[a,b,c]=pair()\nplot(a)'),/tuple.*arity/i);
  assert.throws(()=>run('[a,b]=[1,2,3]\nplot(b)'),/tuple.*arity/i);
 });
 test('repeated discards cannot be read editor='+openScripts,()=>{
  assert.throws(()=>run('[_,b]=pair()\nplot(_)'),/discard|Unknown name/);
  assert.doesNotThrow(()=>run('[_,b]=pair()\n[a,_]=pair()\nplot(a+b)'));
 });
}
