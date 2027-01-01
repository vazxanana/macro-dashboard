import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';
const base=1800000000;
const row=(f,extra={})=>({f,closed:[{time:base},{time:base+3600}],r:{
 asOf:base,way:1,prot:98,brokeAt:base-7200,levels:{support:{price:99,touches:2}},
 relevant:{demand:{low:98,high:99,time:base-3600,visits:0}},...extra
}});
const data=(reads,extra={})=>({market:'xau',ref:base+7200,panel:1,replay:false,price:100,fmt:String,reads,...extra});
test('separate new candles, invalidation and a shift in support from direction changes',()=>{
 const before=data([row('1h')]);
 const now=data([row('1h',{asOf:base+3600,prot:99,brokeAt:base,levels:{support:{price:100,touches:2}}})]);
 const reply=M.changesSince(before,now);
 assert.match(reply,/no direction changed/);
 assert.match(reply,/1 newer closed candle/);
 assert.match(reply,/invalidation 98 → 99/);
 assert.match(reply,/nearest support 99 → 100/);
 assert.match(reply,/new structure break/);
});
test('a visit to the same zone differs from replacement of the zone',()=>{
 const prev=data([row('1h')]);
 const changed=(time)=>data([row('1h',{relevant:{demand:{low:98,high:99,time,visits:1}}})],{price:98.5});
 const visit=M.changesSince(prev,changed(base-3600));
 assert.match(visit,/entered demand/);
 assert.match(visit,/return visits 0 → 1/);
 assert.match(M.changesSince(prev,changed(base)),/different base candle/);
});
test('unavailable comparisons cannot be called unchanged',()=>{
 const prev=data([row('1h'),row('4h')]);
 const now=data([row('1h',{delayed:true}),row('4h',{asOf:base-1})]);
 const reply=M.changesSince(prev,now);
 assert.match(reply,/no comparable frames/);
 assert.match(reply,/delayed/);
 assert.match(reply,/backwards/);
 assert.doesNotMatch(reply,/no direction changed/);
 for(const difference of [{panel:2},{replay:true},{market:'xag'},{ref:base}]){
  assert.match(M.changesSince(prev,{...now,...difference}),/new comparison/);
 }
});
test('a comparison recap uses the same closed candles and expires after a panel change',async()=>{
 const st={activeChart:1,ready:true},calls=[];
 const bars=step=>Array.from({length:90},(_,i)=>({time:base-(90-i)*step,open:100,high:101,low:99,close:100}));
 const env={now:()=>base*1000,engine:()=>({last:null}),chartState:()=>st,
  drawingChart:()=>({market:()=> 'xau',interval:()=> '1h',bars:()=>bars(3600)}),
  candles:async(k,f)=>{calls.push(f);return bars(14400);}};
 const ask=q=>M.turn(q,env).run();
 await ask('analyse gold h1 h4');
 const result=await ask('what changed on H1?');
 assert.match(result.text,/H1/);
 assert.doesNotMatch(result.text,/H4/);
 const reads=calls.length;
 assert.match((await ask('and demand?')).text,/same comparison/);
 assert.equal(calls.length,reads);
 const pending=M.turn('repeat the comparison',env);
 st.activeChart=2;
 assert.equal((await pending.run()).ok,false);
});
