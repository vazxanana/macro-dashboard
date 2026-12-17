'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),MS=require('../assets/ms-script.js');
const B=Array.from({length:6},(_,i)=>({time:i*60,open:100+i*4,high:102+i*4,low:99+i*4,close:101+i*4}));
test('true range handles missing previous close explicitly without changing ATR seed',()=>{
 const p=MS.run('pine','//@version=6\nindicator("TR")\nplot(ta.tr)\nplot(ta.tr(false))\nplot(ta.tr(true))\nplot(ta.atr(2))',B).plots.map(x=>x.v);
 assert.deepEqual(p[0],[null,5,5,5,5,5]);assert.deepEqual(p[1],p[0]);assert.deepEqual(p[2],[3,5,5,5,5,5]);assert.deepEqual(p[3],[null,4,4.5,4.75,4.875,4.9375]);
});
test('math.sum skips missing observations and historical last-confirmed state is explicit',()=>{
 const p=MS.run('pine','//@version=6\nindicator("Sum")\ns = bar_index % 2 == 0 ? close : na\nplot(math.sum(s,2))\nplot(barstate.islastconfirmedhistory ? 1 : 0)',B).plots.map(x=>x.v);
 assert.deepEqual(p[0],[null,null,210,210,226,226]);assert.deepEqual(p[1],[0,0,0,0,0,1]);
});
const study=(code,bars,opts={})=>MS.run('pine','//@version=6\nindicator("Anchors")\n'+code,bars,opts).plots.map(p=>p.v);
const weighted=B.map((b,i)=>({...b,close:[1,10,14,1000,16,30][i],volume:[9,1,3,0,2,1][i]}));
test('VWAP waits for an anchor and returns volume-weighted deviation bands',()=>{
 const [avg,hi,lo]=study('[v,h,l] = ta.vwap(close, bar_index == 1 or bar_index == 5, 2)\nplot(v)\nplot(h)\nplot(l)',weighted);
 assert.deepEqual(avg,[null,10,13,13,14,30]);
 assert.equal(hi[0],null);assert.equal(lo[5],30);
 assert.ok(Math.abs(hi[2]-13-2*Math.sqrt(3))<1e-10);
 assert.ok(Math.abs(lo[2]-13+2*Math.sqrt(3))<1e-10);
});
test('explicit VWAP reset is independent of midnight, empty volume and other call sites',()=>{
 const bars=weighted.map((b,i)=>({...b,time:86280+i*60,volume:i===0?0:b.volume}));
 const [a,b]=study('plot(ta.vwap(source=close,anchor=bar_index==0))\nplot(ta.vwap(close))',bars);
 assert.deepEqual(a.slice(0,4),[null,10,13,13]);assert.deepEqual(b.slice(0,4),[null,10,14,14]);
});
test('calendar and intraday anchors handle gaps and local dates',()=>{
 const bars=B.map((b,i)=>({...b,time:Date.UTC(2024,2,31,23,58)/1000+[0,60,120,180,360,7200][i]}));
 const [d,w,m,t]=study(['D','1W','3M','5'].map(f=>'plot(timeframe.change("'+f+'") ? 1 : 0)').join('\n'),bars);
 for(const x of [d,w,m,t])assert.deepEqual(x,[1,0,1,0,0,x===t?1:0]);
 assert.deepEqual(study('plot(timeframe.change("1D") ? 1 : 0)',bars,{timezone:'America/New_York'})[0],[1,0,0,0,0,0]);
 assert.throws(()=>study('plot(timeframe.change("1H") ? 1 : 0)',bars),/Unsupported/);
});
test('boolean change detects both transitions and numeric change preserves sign',()=>{
 const [a,b]=study('plot(ta.change(bar_index >= 2 and bar_index < 4) ? 1 : 0)\nplot(ta.change(close))',weighted);
 assert.deepEqual(a,[0,0,1,0,1,0]);assert.deepEqual(b,[null,9,4,986,-984,14]);
});
test('Astraea allows reported chart volume only, with missing data rejected before execution',()=>{
 const H=require('../assets/astraea-htf');
 const code='indicator("Volume")\nplot(ta.vwap(close,bar_index == 0))\nplot(volume)\nplot(ta.vwma(close,2))';
 assert.deepEqual(H.requirements(code,60),[]);
 assert.throws(()=>H.prepare(code,B,MS,60),/Volume data/);
 for(const volume of [-1,undefined,NaN])assert.throws(()=>H.prepare(code,[...weighted,{...B[5],volume}],MS,60),/Volume data/);
 assert.throws(()=>H.prepare(code,B.map(b=>({...b,volume:0})),MS,60),/Volume data/);
 const x=H.prepare(code,weighted,MS,60);
 const v=MS.run('pine',x.source,x.bars).plots.map(p=>p.v);
 assert.deepEqual(v[1],[9,1,3,0,2,1]);assert.equal(v[2][3],14);assert.equal(v[2][4],16);
});
