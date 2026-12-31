'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const H=require('../assets/astraea-htf'),P=require('../assets/ms-script');
for(const version of [5,6])for(const d of [1,-1]){
 const suffix=' v'+version+' dir='+d;
 const px=n=>100+d*n;
 const bars=Array.from({length:13},(_,i)=>{
  const a=px(i===7||i===10?6:1),b=px(i===9?-6:-1);
  return {time:i*60,open:100,high:Math.max(a,b),low:Math.min(a,b),close:i===4?px(1):100,volume:1};
 });
 function run(steps){
  const src=['//@version='+version,'strategy("Pending",pyramiding=2,close_entries_rule="ANY",commission_type=strategy.commission.cash_per_contract,commission_value=0.5)',
   '[o,c]=request.security(syminfo.tickerid,"5",[open,close])','var int bias=0','if bar_index==4','    bias:=c>o?1:-1'];
  for(const [index,lines] of Object.entries(steps))src.push('if bar_index=='+index,...lines.map(line=>'    '+line));
  src.push('if bar_index==11','    strategy.close_all()','plot(strategy.netprofit)');
  const r=H.runScript(src.join('\n'),bars,P,60,{},{market:'xau',scriptFirst:true,executionModel:'tradingview-ohlc',pointValue:1,quantityStep:1,mintick:1,preserveOpenPositions:true});
  return r.strategy.trades.map(t=>[t.i,t.j,t.qty,t.entry,t.exit,t.pnl]);
 }
 const entry=(limit='')=>'strategy.entry("A",bias>0?strategy.long:strategy.short,qty=2'+limit+')';
 const pending=entry(',limit='+px(-5)),guard='strategy.exit("T","A",profit=5)',all='strategy.exit("T",profit=5)';
 test('cancelled pending entry leaves no wildcard exit for the next position'+suffix,()=>{
  assert.deepEqual(run({4:[pending,all],5:['strategy.cancel("A")'],6:[entry()]}),[[7,12,2,100,100,-2]]);
  assert.deepEqual(run({4:[pending,all],6:['strategy.cancel("A")',entry()]}),[[7,12,2,100,100,-2]]);
  assert.deepEqual(run({4:[pending,all],6:['strategy.cancel("unknown")']}),[[9,9,2,px(-5),100,8]]);
 });
 test('flat wildcard without a matching order never attaches later'+suffix,()=>{
  assert.deepEqual(run({4:[all],6:[entry()]}),[[7,12,2,100,100,-2]]);
 });
 test('pending second ticket keeps its scoped exit after first closes'+suffix,()=>{
  assert.deepEqual(run({4:[entry()],5:[pending,guard]}),[[5,7,2,100,px(5),8],[9,9,2,px(-5),100,8]]);
 });
 test('cancel exit by ID across open and pending tickets'+suffix,()=>{
  assert.deepEqual(run({4:[entry()],5:[pending,guard],6:['strategy.cancel("T")']}),[[5,12,2,100,100,-2],[9,12,2,px(-5),100,8]]);
 });
 test('amendment applies to both tickets without changing entry prices'+suffix,()=>{
  assert.deepEqual(run({4:[entry()],5:[pending,guard],6:['strategy.exit("T","A",profit=9)']}),[[9,10,2,px(-5),px(4),16],[5,12,2,100,100,-2]]);
 });
}
for(const version of [5,6])for(const recalc of [false,true]){
 const suffix=' v'+version+' recalc='+recalc;
 const run=lines=>{
  const bars=Array.from({length:144},(_,i)=>({time:i*60,open:100,high:101,low:99,close:100,volume:1}));
  const src=['//@version='+version,'strategy("Mixed",initial_capital=100000,pyramiding=2,close_entries_rule="ANY",calc_on_order_fills='+recalc+')',
    'varip int last=-1','if bar_index!=last','    last:=bar_index','    if bar_index==0','        strategy.entry("anchor",strategy.long,qty=2)',
    '    if bar_index>0 and bar_index<=135','        id="pending"+str.tostring(bar_index)',
    ...lines.map(l=>'        '+l),'    if bar_index==138','        strategy.close_all()','plot(strategy.position_size)'].join('\n');
  return P.run('pine',src,bars,{baseSec:60,scriptFirst:true,executionModel:'tradingview-ohlc',mintick:1,quantityStep:1,pointValue:1,preserveOpenPositions:true});
 };
 const guard='strategy.exit("guard"+id,id,profit=5)';
 test('unmatched scoped exits do not accumulate beside an open trade'+suffix,()=>{
  const r=run([guard]);
  assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.j,t.qty]),[['anchor',139,2]]);
 });
 test('repeated explicit cancellations release only the cancelled brackets'+suffix,()=>{
  const r=run(['strategy.entry(id,strategy.long,qty=1,limit=90)',guard,'strategy.cancel(id)']);
  assert.deepEqual(r.strategy.trades.map(t=>[t.id,t.j,t.qty]),[['anchor',139,2]]);
 });
 test('OCA siblings release brackets while the winning position stays open'+suffix,()=>{
  const group=',oca_name=id,oca_type=strategy.oca.cancel)';
  // Two pending siblings per fill exercise more than 128 cancellations.
  const r=run(['if bar_index<=68',
   '    strategy.order(id,strategy.long,qty=1,limit=90'+group,'    '+guard,
   '    strategy.order("far"+id,strategy.long,qty=1,limit=80'+group,
   '    strategy.exit("farGuard"+id,"far"+id,profit=5)',
   '    strategy.order("win"+id,strategy.long,qty=1'+group]);
  assert.equal(r.strategy.trades.length,69);
  assert.equal(r.plots[0].v[137],70);
  assert.equal(r.plots[0].v.at(-1),0);
  // With fill callbacks the first winner is placed on the anchor's open
  // fill and executes at the low. The once-per-bar guard skips that close.
  for(const [i,t] of r.strategy.trades.entries()){
   const lowFill=recalc&&i%2===1;
   assert.deepEqual([t.i,t.j,t.entry,t.exit,t.pnl],[i+1-(lowFill?1:0),139,lowFill?99:100,100,lowFill?1:0]);
  }
 });
}
