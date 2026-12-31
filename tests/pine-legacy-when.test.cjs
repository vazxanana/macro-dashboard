'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),P=require('../assets/ms-script');
const bars=Array.from({length:8},(_,i)=>({time:i*60,open:100+i,close:100+i,low:99+i,high:101+i}));
const run=(v,body,openScripts=false)=>P.run('pine','//@version='+v+'\nstrategy("Legacy")\n'+body,bars,{baseSec:60,pointValue:1,mintick:1,scriptFirst:true,executionModel:'tradingview-ohlc',openScripts}).strategy.trades;
const start='if bar_index==0\n    strategy.entry("A",strategy.long,qty=4)\n';
for(const v of [4,5])for(const editor of [false,true]){
 const suffix=' v'+v+' editor='+editor;
 for(const kind of ['entry','order'])test('conditional '+kind+' preserves the earlier comment'+suffix,()=>{
  const t=run(v,'strategy.'+kind+'("A",strategy.long,4,na,na,"",strategy.oca.none,"Open",bar_index==2,"alert")\nif bar_index==4\n    strategy.close_all()',editor);
  assert.deepEqual(t.map(x=>[x.i,x.j,x.entryComment]),[[3,5,'Open']]);
 });
 test('positional close shifts comment and partial quantity'+suffix,()=>{
  const t=run(v,start+'strategy.close("A",bar_index==3,"Trim",1,100,"notice")\nif bar_index==5\n    strategy.close_all()',editor);
  assert.deepEqual(t.map(x=>[x.i,x.j,x.qty,x.exitComment]),[[1,4,1,'Trim'],[1,6,3,null]]);
  const mixed=run(v,start+'strategy.close("A",bar_index==3,comment="Late")',editor);
  assert.deepEqual(mixed.map(x=>[x.j,x.exitComment]),[[4,'Late']]);
 });
 test('conditional close_all skips false bars'+suffix,()=>{
  const t=run(v,start+'strategy.close_all(bar_index==3,"Flat","alert")',editor);
  assert.deepEqual(t.map(x=>[x.j,x.exitComment]),[[4,'Flat']]);
 });
 test('conditional bracket ignores early targets and keeps comment'+suffix,()=>{
  const t=run(v,start+'strategy.exit("X","A",na,100,1,na,na,na,na,na,na,"","Take",bar_index==3,"alert")',editor);
  assert.deepEqual(t.map(x=>[x.j,x.exitComment]),[[4,'Take']]);
 });
}
for(const v of [5,6])test('modern string positional close remains independent v'+v,()=>{
 const t=run(v,start+'if bar_index==3\n    strategy.close("A","Trim",1,100,"alert",true)\nif bar_index==5\n    strategy.close_all("Flat","alert",true)');
 assert.deepEqual(t.map(x=>[x.j,x.qty,x.exitComment]),[[3,1,'Trim'],[5,3,'Flat']]);
});
test('direction constants stop acting as close conditions in v5',()=>{
 const body=start+'if bar_index==2\n    strategy.close("A",strategy.long)';
 assert.equal(run(4,body)[0].j,3);
 assert.throws(()=>run(5,body),/strategy.close.*when.*bool.*line 6/i);
});
for(const kind of ['entry','order'])test('v6 rejects legacy conditions in '+kind+' alert text',()=>{
 const call='strategy.'+kind+'("A",strategy.long,4,na,na,"",strategy.oca.none,"Open",false)';
 assert.throws(()=>run(6,call),/alert_message.*string.*line 3/i);
 assert.equal(run(6,call.replace('false','"ok"'))[0].i,1);
});
const Help=require('../assets/pine-help');
for(const name of ['entry','order','exit','close','close_all']){
 const head={entry:'"B",strategy.long,',order:'"B",strategy.long,',exit:'"X","A",profit=3,',close:'"A",',close_all:''}[name];
 const script=arg=>start+'if bar_index==1\n    strategy.'+name+'('+head+arg+')';
 test(name+' v6 checks series alert flags and messages',()=>{
  for(const editor of [false,true]){
   assert.throws(()=>run(6,script('disable_alert=1'),editor),/disable_alert.*bool.*line 6/i);
   assert.throws(()=>run(6,script('disable_alert=na'),editor),/disable_alert.*bool.*line 6/i);
   assert.throws(()=>run(6,script('alert_message=false'),editor),/alert_message.*string.*line 6/i);
   assert.deepEqual(run(6,script('disable_alert=close>0,alert_message=str.tostring(close)'),editor),run(6,script('disable_alert=false'),editor));
  }
 });
 test(name+' editor hints respect versioned order parameters',()=>{
  const sig=(v)=>{const s='//@version='+v+'\nstrategy.'+name+'(';return Help.signature(s,s.length).params.map(p=>p.replace(/[\[\]]/g,''))};
  assert.equal(sig(4).indexOf('when'),{entry:8,order:8,exit:13,close:1,close_all:0}[name]);
  assert.equal(sig(4).includes('disable_alert'),false);
  assert.equal(sig(6).at(-1),'disable_alert');
  assert.equal(sig(6).includes('when'),false);
 });
}
test('v6 leg messages require strings, including positional exit flags',()=>{
 for(const leg of ['alert_profit','alert_loss','alert_trailing'])
  assert.throws(()=>run(6,start+'strategy.exit("X","A",profit=2,'+leg+'=12)'),new RegExp(leg+'.*string'));
 assert.throws(()=>run(6,start+'strategy.exit("X","A",na,100,2,na,na,na,na,na,na,"","","","","","","","","",1)'),/disable_alert.*bool/);
});
test('v5 a missing typed boolean disables the order while a missing string comment does not',()=>{
 const src='bool go=na\n'+start+'strategy.close("A",go)\nif bar_index==5\n    strategy.close_all()';
 assert.equal(run(5,src)[0].j,6);
 assert.equal(run(5,src.replace('bool go','string go'))[0].j,2);
});
test('v5 offers deprecated named when without inventing a final positional parameter',()=>{
 const src='//@version=5\nstrategy.close("A", wh';
 assert.ok(Help.suggest(src,src.length,true).items.some(q=>q.n==='when='));
 assert.equal(Help.signature(src,src.length).params.at(-1),'[disable_alert]');
});
for(const editor of [false,true]){
 test('v5 missing local booleans defer closes without hiding a string comment, editor='+editor,()=>{
  for(const decl of ['bool trigger=na','var bool trigger=na','bool trigger=if close>0\n        na\n    else\n        false']){
   const src='string trigger="outer"\n'+start+'if bar_index==2\n    '+decl+'\n    strategy.close("A",trigger)\nif bar_index==5\n    strategy.close("A",trigger)';
   assert.deepEqual(run(5,src,editor).map(t=>[t.j,t.exitComment]),[[6,'outer']],decl);
  }
  const shadow='bool trigger=na\n'+start+'if bar_index==2\n    string trigger=na\n    strategy.close("A",trigger)';
  assert.equal(run(5,shadow,editor)[0].j,3);
 });
 test('inactive v6 orders validate literal argument types, editor='+editor,()=>{
  const invalid=[
   ['strategy.entry("B",strategy.long,disable_alert=1)','disable_alert'],
   ['strategy.order("B",strategy.long,alert_message=true)','alert_message'],
   ['strategy.exit("X","A",profit=3,alert_loss=2)','alert_loss'],
   ['strategy.exit("X","A",profit=3,comment_trailing=false)','comment_trailing'],
   ['strategy.close("A","OK",1,50,"alert",na)','immediately'],
   ['strategy.close_all("OK","notice",false,2)','disable_alert']];
  for(const [call,key] of invalid)assert.throws(()=>run(6,'if false\n    '+call+'\nplot(close)',editor),new RegExp(key+'.*line 4'),call);
  assert.doesNotThrow(()=>run(6,'if false\n    strategy.close_all("flat","notice",false,true)\nplot(close)',editor));
 });
}
