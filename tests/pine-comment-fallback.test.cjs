'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../assets/ms-script'),ST=require('../assets/cp-strategy'),H=require('../assets/astraea-htf'),gate=require('../assets/astraea-pine-preflight');
const bars=Array.from({length:7},(_,i)=>({time:i*60,open:100,high:106,low:94,close:100,volume:1}));
for(const v of [5,6]){
 const prefix='//@version='+v+'\nstrategy("Text",initial_capital=10000)\nif bar_index==0\n    ';
 const code=(entry,exit)=>prefix+'strategy.entry("Buy",strategy.long,qty=1'+entry+')\n    '+exit;
 const run=(src,openScripts=false)=>P.run('pine',src,bars,{baseSec:60,scriptFirst:true,executionModel:'tradingview-ohlc',pointValue:1,mintick:1,openScripts});
 const getters='\nplot(strategy.closedtrades.entry_comment(0)=="Buy"?1:0)\nplot(strategy.closedtrades.exit_comment(0)=="Fallback"?1:0)';
 test('v'+v+' empty order text preserves ID and leg fallback in the editor and report',()=>{
  for(const [level,key] of [['profit=5','profit'],['loss=5','loss'],['trail_points=3,trail_offset=2','trailing']]){
   const src=code(',comment=""','strategy.exit("Guard","Buy",'+level+',comment="Fallback",comment_'+key+'="")')+getters;
   for(const editor of [false,true]){
    const data=run(src,editor),row=ST.report(ST.fromScript(bars,{},data)).rows[0];
    assert.deepEqual(data.plots.map(p=>p.v.at(-1)),[1,1]);
    assert.deepEqual([row.entryComment,row.exitComment],['Buy','Fallback']);
   }
  }
 });
 test('v'+v+' omitted, empty and na comments agree for market closes',()=>{
  for(const comment of ['',',comment=""',',comment=na']){
   const src=code(comment,'strategy.close("Buy"'+comment+')').replace('    strategy.close','if bar_index==1\n    strategy.close');
   const row=ST.report(ST.fromScript(bars,{},run(src))).rows[0];
   assert.deepEqual([row.entryComment,row.exitComment],['Buy','Close entry(s) order Buy']);
  }
 });
 test('v'+v+' synthetic preflight rejects invalid order comments with a source line',()=>{
  for(const [src,key,line] of [[code(',comment=2','strategy.exit("X","Buy",profit=2)'),'comment',4],[code('','strategy.exit("X","Buy",profit=2,comment_profit=true)'),'comment_profit',5]]){
   const pattern=new RegExp('strategy.*'+key+'.*string.*line '+line,'i');
   assert.throws(()=>gate.check({code:src,kind:'strategy'},P,H),pattern);
   assert.throws(()=>run(src,true),pattern);
  }
  const src=code(',comment="Trade "+str.tostring(bar_index)','strategy.exit("X","Buy",profit=2,comment_profit="")');
  assert.equal(gate.check({code:src,kind:'strategy'},P,H).fills,2);
 });
}
