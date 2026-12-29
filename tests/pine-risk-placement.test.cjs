'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script');
// https://www.tradingview.com/pine-script-docs/concepts/strategies/#risk-management
const long='strategy.entry("L",strategy.long,qty=4)',short='strategy.entry("S",strategy.short,qty=3)';
const script='if bar_index==0\n    '+long+'\nif bar_index==1\n    '+short+'\nif bar_index==3\n    '+long;
function replay(body,v,openScripts,daily=false,inputs){
 const step=daily?86400:60;
 const bars=Array.from({length:8},(_,i)=>({time:1704067200+i*step,open:100-i,high:101-i,low:98-i,close:99-i,volume:2}));
 const src='//@version='+v+'\nstrategy("Risk placement")\n'+body+'\nplot(strategy.position_size)';
 const r=MS.run('pine',src,bars,{baseSec:step,mintick:1,pointValue:1,scriptFirst:true,executionModel:'tradingview-ohlc',openScripts,preserveOpenPositions:true,inputs});
 return {positions:r.plots[0].v,rows:r.strategy.trades.map(t=>[t.id,t.qty,t.i,t.j,t.entry,t.exit,t.pnl])};
}
for(const [name,args] of [
 ['allow_entry_in','value=strategy.direction.long'],
 ['max_position_size','contracts=2'],
 ['max_intraday_filled_orders','count=1'],
 ['max_drawdown','value=2,type=strategy.cash'],
 ['max_intraday_loss','2,strategy.cash'],
 ['max_cons_loss_days','count=1']
])test(name+' applies from the start independent of branch and placement',()=>{
 const cmd='strategy.risk.'+name+'('+args+')';
 const daily=name==='max_cons_loss_days';
 for(const v of [5,6])for(const mode of [false,true]){
  const run=body=>replay(body,v,mode,daily);
  const control=run(cmd+'\n'+script);
  assert.notDeepEqual(control,run(script),'the example must actually exercise '+name);
  for(const place of ['if false','if bar_index==5','if bar_index<0\n    if false']){
   const indent=place.includes('\n')?'        ':'    ';
   assert.deepEqual(run(script+'\n'+place+'\n'+indent+cmd),control,place+' v'+v);
  }
 }
});
test('registering risk does not execute sibling statements or orders',()=>{
 const body='if false\n    runtime.error("must stay skipped")\n    '+short+'\n    strategy.risk.max_position_size(1+1)\nif bar_index==0\n    '+long;
 assert.deepEqual(replay(body,6,true).positions,[0,2,2,2,2,2,2,2]);
});
test('invalid inactive size reports its actual source line',()=>{
 assert.throws(()=>replay('if false\n    strategy.risk.max_position_size(-1)',6,false),/positive number.*line 4/);
});
test('a late declaration caps the first trade and its realized loss',()=>{
 const body='if bar_index==0\n    '+long+'\nif bar_index==2\n    strategy.close("L")\nif false\n    strategy.risk.max_position_size(2)';
 for(const v of [5,6])for(const mode of [false,true]){
  assert.deepEqual(replay(body,v,mode).rows,[['L',2,1,3,99,97,-4]]);
 }
});
for(const [kind,setup,expr,cap] of [
 ['typed constant','const int cap=2','cap',2],
 ['named input','cap=input.int(1,"Size",minval=1,maxval=3)','cap',3],
 ['alias arithmetic','base=input.float(1,"Size")\ncap=base-2','cap',2],
 ['input expression','base=input.int(1,"Size")','base/2',2],
 ['duplicate titles','first=input.int(1,"Size")\ncap=input.int(3,"Size")','cap',2]
])test('risk size uses '+kind+' even in inactive branches',()=>{
 const body=setup+'\nif false\n    strategy.risk.max_position_size('+expr+')\nif bar_index==0\n    '+long;
 for(const v of [5,6])for(const mode of [false,true]){
  assert.equal(replay(body,v,mode,false,{Size:4,'Size ':2}).positions[1],cap);
 }
});
test('a direction selected by an input applies before a reversal',()=>{
 const body='onlyLong=input.bool(false,"Long only")\nside=onlyLong ? strategy.direction.long : strategy.direction.all\n'+script+'\nif false\n    strategy.risk.allow_entry_in(side)';
 for(const mode of [false,true]){
  assert.equal(replay(body,6,mode,false,{'Long only':true}).positions[2],0);
  assert.equal(replay(body,6,mode).positions[2],-3);
 }
});
test('a skipped local variable is never resolved to an unrelated global input',()=>{
 const body='cap=input.int(1,"Size")\nif false\n    cap=ta.cum(1)\n    strategy.risk.max_position_size(cap)\nif bar_index==0\n    '+long;
 assert.equal(replay(body,6,true).positions[1],4);
});
test('a mutable size is not frozen at its initial value',()=>{
 const body='cap=2\nif bar_index==2\n    cap:=1\nstrategy.risk.max_position_size(cap)\n'+script;
 assert.throws(()=>replay(body,6,true),/maximum position size must not change/);
});
test('an input alias depending on a reassigned variable is not constant',()=>{
 const body='cap=input.int(2,"Size")\nif bar_index==2\n    cap:=1\nalias=cap+1\nstrategy.risk.max_position_size(alias)\n'+script;
 assert.throws(()=>replay(body,6,false),/maximum position size must not change/);
});
for(const [name,strong,weak] of [
 ['max_position_size','2','8'],
 ['max_intraday_filled_orders','1','10'],
 ['max_cons_loss_days','1','8'],
 ['max_intraday_loss','2,strategy.cash','50,strategy.cash'],
 ['max_intraday_loss','0.02,strategy.percent_of_equity','40,strategy.cash'],
 ['max_intraday_loss','2,strategy.cash','1,strategy.percent_of_equity'],
 ['max_drawdown','2,strategy.cash','50,strategy.cash'],
 ['max_drawdown','0.02,strategy.percent_of_equity','40,strategy.cash'],
 ['max_drawdown','2,strategy.cash','1,strategy.percent_of_equity']
])test('strictest '+name+' wins in either order with '+strong+' and '+weak,()=>{
 const call=args=>'strategy.risk.'+name+'('+args+')';
 for(const v of [5,6])for(const mode of [false,true]){
  const run=args=>replay(args.map(call).join('\n')+'\n'+script,v,mode,name==='max_cons_loss_days');
  const expected=run([strong]);
  assert.notDeepEqual(expected,run([weak]));
  assert.deepEqual(run([strong,weak]),expected);
  assert.deepEqual(run([weak,strong]),expected);
 }
});
for(const name of ['max_intraday_filled_orders','max_cons_loss_days']){
 test(name+' accepts integer count and optional message',()=>{
  const run=args=>replay('strategy.risk.'+name+'('+args+')\n'+script,6,true);
  assert.throws(()=>run('1.5'),/integer.*line 3/);
  assert.throws(()=>run('2,alert_message=123'),/alert_message.*line 3/);
  assert.throws(()=>run('2,count=3'),/Duplicate argument count/);
  assert.deepEqual(run('2,"halt"'),run('count=2,alert_message="halt"'));
 });
}
test('loss commands validate their third argument as a message',()=>{
 for(const name of ['max_drawdown','max_intraday_loss']){
  const run=args=>replay('strategy.risk.'+name+'(2,strategy.cash,'+args+')\n'+script,6,false);
  assert.throws(()=>run('false'),/alert_message.*line 3/);
  assert.deepEqual(run('"stop"'),run('alert_message="stop"'));
 }
});
