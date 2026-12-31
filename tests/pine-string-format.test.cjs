const test=require('node:test'),assert=require('node:assert/strict'),P=require('../assets/ms-script.js');
const bars=Array.from({length:8},(_,i)=>({time:1700000000+i*60,open:100,high:102,low:98,close:101,volume:100}));
const run=(src,opts={})=>P.run('pine','indicator("Strings")\n'+src,bars,opts);
test('documented numeric formatting, positional placeholders and split',()=>{
 const r=run('if barstate.islast\n    alert(str.tostring(12.3456,"0.00")+"|"+str.tostring(0.125,"0.0%")+"|"+str.tostring(12.345,format.percent)+"|"+str.tostring(12.374,format.mintick)+"|"+str.format("{0}:{1}", "X", 2))\nplot(array.size(str.split("a,b,c",",")))',{mintick:.25});
 assert.equal(r.historicalAlerts[0].message,'12.35|12.5%|12.35%|12.25|X:2');
 assert.deepEqual(r.plots[0].v,Array(8).fill(3));
});
test('formatted arrays and repeated strings',()=>{const r=run('if barstate.islast\n    alert(str.tostring(array.from(1.25,2.5),"0.00")+"|"+str.repeat("ab",3))\nplot(close)');assert.equal(r.historicalAlerts[0].message,'[1.25, 2.50]|ababab');});
test('unsupported formats and unverified ticks fail explicitly',()=>{assert.throws(()=>run('plot(str.length(str.tostring(close,"%d")))'),/numeric format/i);assert.throws(()=>run('plot(str.length(str.tostring(close,format.mintick)))'),/Verified minimum tick/);});

test('str.repeat counts only the separators that appear in its output',()=>{
  const r=run('plot(str.repeat(source="a", repeat=3, separator="::") == "a::a::a" ? 1 : 0)\nplot(str.length(str.repeat("abc",0,"-")))\nplot(str.length(str.repeat("abc",1,"-")))');
  assert.deepEqual(r.plots.map(p=>p.v[0]),[1,0,3]);
  assert.throws(()=>run('plot(str.length(str.repeat("", 500002, "ab")))'),/String size limit exceeded in str.repeat.*line 2/);
});
test('price masks agree with decimal rounding for scientific prices in both Pine runners',()=>{
 const values=[1.5e-8,2.5e-8,-4.5e-8,1.005,-1.005,16391.225,9.999];
 const expected=['0.00000002','0.00000003','-0.00000005','1.01','-1.01','16391.23','10.00'];
 for(const openScripts of [true,false]){
  const body=values.map((v,i)=>'str.tostring('+v+',"'+(i<3?'0.00000000':'0.00')+'")').join('+"|"+');
  const r=run('if barstate.islast\n    alert('+body+')\nplot(close)',{openScripts});
  assert.equal(r.historicalAlerts[0].message,expected.join('|'));
 }
});
test('price label round trips agree with integer units across small and large quotes',()=>{
 let seed=910;
 for(const digits of [2,5,8,10]){
  const scale=10**digits;
  const samples=Array.from({length:90},(_,i)=>{
   seed=seed*16807%2147483647;
   return (i%2?-1:1)*((seed%(i<30?9:50000000)+1)*100+[49,50,51][i%3]);
  });
  const candles=samples.map((v,i)=>{
   const p=v/(scale*100);
   return {time:i*60,open:p,high:p,low:p,close:p};
  });
  const expected=samples.map(v=>Math.sign(v)*Math.floor((Math.abs(v)+50)/100)/scale);
  const src='//@version=6\nindicator("Quotes")\nplot(str.tonumber(str.tostring(close,"0.'+'0'.repeat(digits)+'")))';
  for(const openScripts of [true,false]){
   const r=P.run('pine',src,candles,{baseSec:60,openScripts});
   assert.deepEqual(r.plots[0].v,expected);
  }
 }
});
