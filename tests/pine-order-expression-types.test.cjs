'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),P=require('../assets/ms-script');
const bars=Array.from({length:6},(_,i)=>({time:i*60,open:100,high:101,low:99,close:100}));
for(const openScripts of [false,true]){
 const run=(body,v=6)=>P.run('pine','//@version='+v+'\nstrategy("Static")\n'+body+'\nplot(close)',bars,{baseSec:60,scriptFirst:true,openScripts});
 test('typed order expressions in inactive branches, editor='+openScripts,()=>{
  for(const [decl,call,key] of [
   ['int mute=0','strategy.entry("A",strategy.long,disable_alert=mute)','disable_alert'],
   ['float msg=close','strategy.order("B",strategy.short,alert_message=msg[1])','alert_message'],
   ['bool go=close>open','strategy.exit("X","A",profit=2,comment_loss=go)','comment_loss'],
   ['string now="later"','strategy.close("A","close",1,100,"",now)','immediately'],
   ['color text=color.blue','strategy.close_all(comment=text)','comment'],
   ['x=1','strategy.close_all(comment=#ffffff)','comment'],
   ['x=1','strategy.close_all(comment=color.red)','comment'],
   ['x=1','strategy.close_all(disable_alert=close+open)','disable_alert'],
   ['mute=bar_index%2==0?0:1','strategy.close_all(disable_alert=mute)','disable_alert'],
   ['x=1','strategy.close_all(disable_alert=close>open?false:x)','disable_alert'],
   ['bool mute=true','strategy.entry("A",strategy.long,comment=close>open?"go":mute)','comment'],
   ['string msg="ok"','strategy.close_all(disable_alert=msg+"!")','disable_alert']
  ])assert.throws(()=>run(decl+'\nif false\n    '+call),new RegExp(key+'.*line 5'),call);
 });
 test('local declarations shadow outer types in inactive calls, editor='+openScripts,()=>{
  const body='string flag="Label"\nif false\n    bool flag=barstate.islast\n    strategy.close_all(disable_alert=flag)\nstrategy.close_all(comment=flag)';
  assert.doesNotThrow(()=>run(body));
  assert.doesNotThrow(()=>run('strategy.close_all(comment="#ffffff",disable_alert=barstate.islast)'));
  assert.throws(()=>run(body.replace('disable_alert=flag','comment=flag')),/comment.*string.*line 6/i);
  assert.doesNotThrow(()=>run('float x=close\nstrategy.close_all(alert_message=str.tostring(x),disable_alert=x>open?true:false)'));
  assert.doesNotThrow(()=>run('int mute=1\nif false\n    strategy.close_all(disable_alert=mute)',5));
 });
}
