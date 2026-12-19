'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const H=require('../assets/astraea-htf'),MS=require('../assets/ms-script');
const preflight=require('../assets/astraea-pine-preflight');
const start=1704067200,sec=300;
const bars=Array.from({length:24},(_,i)=>({time:start+sec*i,open:100+i,high:102+i,low:99+i,close:101+i,volume:1}));
const feed=(step,level)=>Array.from({length:7200/step},(_,i)=>({time:start+step*i,open:level+i,high:level+2+i,low:level-1+i,close:level+1+i}));
const external={'eurusd:900':feed(900,200),'eurusd:1800':feed(1800,300)};
const input='tf = input.timeframe("15","Comparison resolution",options=["15","30"])';
const code='//@version=6\nindicator("Fixed timeframe selection")\n'+input+'\nx = request.security(expression=close,symbol="OANDA:EURUSD",timeframe=tf)\nplot(x)\nplot(tf == "30" ? 30 : 15)';
function project(src,values,feeds=external){
 const p=H.prepare(src,bars,MS,sec,feeds,values);
 return MS.run('pine',p.source,p.bars,{baseSec:sec,externalSeries:p.externalSeries}).plots.map(o=>o.v);
}
test('selected literal reaches both foreign data planning and the Pine runtime',()=>{
 assert.deepEqual(H.inputTimeframes(code),[{name:'tf',defaultValue:'15',title:'Comparison resolution',options:['15','30']}]);
 assert.deepEqual(H.requirements(code,sec),[{symbol:'eurusd',sec:900}]);
 assert.deepEqual(H.requirements(code,sec,{tf:'30'}),[{symbol:'eurusd',sec:1800}]);
 assert.deepEqual(H.requirements(code.replace(/\n/g,'\r\n'),sec,{tf:'30'}),[{symbol:'eurusd',sec:1800}]);
 assert.deepEqual(project(code)[0].slice(0,7),[null,null,201,201,201,202,202]);
 assert.deepEqual(project(code,{tf:'30'})[0].slice(0,7),[null,null,null,null,null,301,301]);
 assert.ok(project(code,{tf:'30'})[1].every(v=>v===30));
 assert.throws(()=>project(code,{tf:'30'},{'eurusd:900':external['eurusd:900']}),/Load comparison candles for eurusd at 1800 seconds/);
});
test('unknown, dynamic, late, shadowed, reassigned, local and unsupported bindings are explicit',()=>{
 for(const bad of [{tf:'60'},{tf:30},{other:'30'}]){
  assert.throws(()=>H.requirements(code,sec,bad),/Invalid or unavailable Pine timeframe selection/);
  assert.throws(()=>project(code,bad),/Invalid or unavailable Pine timeframe selection/);
 }
 for(const src of [
   code.replace(input,'tf = someVariable'),
   code.replace(input,input+'\ntf := "30"'),
   code.replace(input,input+'\nif false\n    string tf = "15"'),
   code.replace(input,'')+'\n'+input,
   code.replace('x = request.security','f() => request.security'),
   code.replace('x = request.security','if true\n    x = request.security'),
   code.replace('x = request.security','f() =>\n    plot(\nrequest.security').replace('timeframe=tf)','timeframe=tf))'),
   code.replace(input,'tf = input.timeframe("W")'),
   code.replace(input,'tf = input.timeframe("30",options=["15"])'),
   code.replace(input,'tf = input.timeframe("15",options=["15","15"])'),
   code.replace('timeframe=tf','timeframe=tf + "0"'),
 ]) assert.throws(()=>H.requirements(src,sec),/top-level input.timeframe|supported market ID/);
});
test('normal standalone inputs and worker preflight use exactly the selected value',()=>{
 const src='//@version=6\nindicator("Local choice")\nclock=input.timeframe(defval="15",options=["15","30"],title="Clock")\nplot(clock=="30"?close:na)';
 const values=project(src,{clock:'30'});
 assert.deepEqual(values[0],bars.map(b=>b.close));
 assert.equal(preflight.check({code:src,kind:'indicator'},MS,H).finitePlots,0);
 assert.equal(preflight.check({code:src,kind:'indicator',timeframeInputs:{clock:'30'}},MS,H).finitePlots,2);
 assert.throws(()=>preflight.check({code,kind:'indicator',timeframeInputs:{tf:'30'}},MS,H),e=>e.missingData===true);
});
