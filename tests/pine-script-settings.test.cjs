'use strict';
// What a script asks for beside its numbers: its settings, number format, level lines and candle colours (24 Dec 2026).
const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../assets/astraea-htf.js'),M=require('../assets/ms-script.js'),D=require('../assets/cp-pine-draw.js');
const B=Array.from({length:30},(_,i)=>({time:1700000000+i*3600,open:100+i,high:103+i,low:98+i,close:101+i-(i%3)*2,volume:10}));
const run=(code,inputs)=>H.runScript('//@version=6\n'+code,B,M,3600,{},{scriptFirst:true,market:'xau',mintick:.01,...(inputs?{inputs}:{})});

test('the settings are read without real candles, also from a script that stops later',()=>{
  const src='//@version=6\nindicator("x")\na=input.int(5,"Len",minval=1)\nb=input.text_area("hey","Note")\nplot(a)\nif bar_index==2\n    runtime.error("stop")';
  assert.deepEqual(H.scriptInputs(src,M,{market:'xau'}).map(q=>[q.k,q.kind,q.def]),[['Len','int',5],['Note','string','hey']]);
  assert.deepEqual(H.scriptInputs('//@version=6\nindicator("x"\n',M,{}),[]);
});
test('a text area takes the value given to it',()=>{
  const src='indicator("x")\nt=input.text_area("a","Note")\nplot(str.length(t))';assert.equal(run(src).plots[0].v[5],1);assert.equal(run(src,{Note:'four'}).plots[0].v[5],4);
});
test('number format, precision and level lines',()=>{
  const r=run('indicator("x",format=format.percent,precision=3)\nplot(close)\nhline(105,"H",color.red,hline.style_dotted,3)\nhline(100)\nhline(90,display=display.none)');
  assert.deepEqual([r.format,r.precision],['percent',3]);assert.deepEqual(r.hlines.map(h=>[h.dash,h.w,!!h.hidden]),[['dotted',3,false],['dashed',1,false],['dashed',1,true]]);
  const plain=run('indicator("x")\nplot(close)');assert.deepEqual([plain.format,plain.precision],[undefined,undefined]);
});
test('candles keep their wick and border colours; bars are bars',()=>{
  const r=run('indicator("x",overlay=true)\nplotcandle(open,high,low,close,"c",color.green,wickcolor=color.red,bordercolor=color.blue)\nplotbar(open,high,low,close,"b",color.green)'),rows=D.rowsOf(r,B);
  assert.deepEqual(rows.map(q=>[!!q.bars,q.wick?.[4],q.edge?.[4]]),[[false,'#f23645','#2962ff'],[true,undefined,undefined]]);
  const fills=[],ctx=new Proxy({},{get:(t,k)=>k in t?t[k]:(...a)=>{if(k==='fillRect')fills.push(t.fillStyle);},set:(t,k,v)=>{t[k]=v;return true;}});
  D.paint(ctx,600,300,[rows[0]],B,{logicalToCoordinate:j=>j*12+6},{priceToCoordinate:v=>300-v},undefined);assert.ok(fills.includes('#f23645')&&fills.includes('#089981'));
});
