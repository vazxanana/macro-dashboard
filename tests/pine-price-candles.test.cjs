'use strict';
// request.security on Renko, line break, Kagi and point & figure candles (24 Dec 2026).
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../assets/ms-script.js'),H=require('../assets/astraea-htf.js');
const bars=L=>L.map((c,i)=>({time:1704067200+i*3600,open:i?L[i-1]:c,high:Math.max(c,i?L[i-1]:c)+.2,low:Math.min(c,i?L[i-1]:c)-.2,close:c,volume:1}));
const run=(L,body,o={})=>H.runScript('//@version=6\nindicator("t")\n'+body,Array.isArray(L[0]?.time)?L:bars(L),M,3600,{},{scriptFirst:true,market:'btc',mintick:.01,...o});
const pair=(L,t)=>{const r=run(L,`[o,c]=request.security(${t},timeframe.period,[open,close])\nplot(o)\nplot(c)`);return r.plots[0].v.map((v,i)=>[v,r.plots[1].v[i]]);};
test('Renko: one brick a full step, two steps to turn, several in one candle',()=>{
  const p=pair([10,10.9,11,12.5,11.5,10.99,10.0,13],'ticker.renko(syminfo.tickerid,"Traditional",1)');
  assert.deepEqual(p,[[null,null],[null,null],[10,11],[11,12],[11,12],[11,12],[11,10],[12,13]]);
  const n=run([10,10,10,10,14],'plot(request.security(ticker.renko(syminfo.tickerid,"Traditional",1),timeframe.period,bar_index))');assert.equal(n.plots[0].v.at(-1),3,'four bricks in one candle');
  const w=run([10,10,11,10.5,12],'plot(request.security(ticker.renko(syminfo.tickerid,"Traditional",1,request_wicks=true),timeframe.period,low))');assert.ok(Math.abs(w.plots[0].v.at(-1)-10.3)<1e-9,'the wick shows the dip');
});
test('line break: a new extreme goes on, a turn must pass the last three lines',()=>{
  assert.deepEqual(pair([10,11,12,13,12.5,10.5,9.9],'ticker.linebreak(syminfo.tickerid,3)'),[[null,null],[10,11],[11,12],[12,13],[12,13],[12,13],[12,9.9]]);
});
test('Kagi and point & figure hand out a line once the price has turned',()=>{
  assert.deepEqual(pair([10,12,13,12.5,11,10,12.5],'ticker.kagi(syminfo.tickerid,2)'),[[null,null],[null,null],[null,null],[null,null],[10,13],[10,13],[13,10]]);
  assert.deepEqual(pair([10,12,15.5,13,12,11,14],'ticker.pointfigure(syminfo.tickerid,"close","Traditional",1,3)'),[[null,null],[null,null],[null,null],[null,null],[10,15],[10,15],[14,11]]);
});
test('no candle knows what comes later: a shorter history gives the same past',()=>{
  const L=Array.from({length:300},(_,i)=>100+8*Math.sin(i/7)+3*Math.sin(i/2.3)+i/40);
  for(const t of ['ticker.renko(syminfo.tickerid,"ATR",14)','ticker.renko(syminfo.tickerid,"PercentageLTP",1)','ticker.renko(syminfo.tickerid,"ATR",14,true,"OHLC")','ticker.kagi(syminfo.tickerid,3)','ticker.linebreak(syminfo.tickerid,3)','ticker.pointfigure(syminfo.tickerid,"hl","ATR",14,3)','ticker.renko(ticker.heikinashi(syminfo.tickerid),"ATR",14)'])for(const tf of ['60','240']){
    const code=`plot(request.security(${t},"${tf}",ta.ema(close,3),lookahead=barmerge.lookahead_on))`,a=run(L,code).plots[0].v,b=run(L.slice(0,200),code).plots[0].v;
    assert.ok(a.filter(x=>x!==null).length>50,t+tf);assert.deepEqual(a.slice(0,196),b.slice(0,196),t+tf);
  }
});
test('a market that never moves a whole brick reads na, and one or two bricks are enough',()=>{
  const t='plot(request.security(ticker.renko(syminfo.tickerid,"Traditional",5),timeframe.period,close))';
  assert.deepEqual(run([10,11,12,11,10,11],t).plots[0].v,[null,null,null,null,null,null]);assert.equal(run([10,11,12,11,15,11],t).plots[0].v.at(-1),15);
});
test('two chart types in one script keep apart, and a wrong style is named',()=>{
  const r=run([10,11,12,13,12.4,11,10],'a=request.security(ticker.renko(syminfo.tickerid,"Traditional",1),timeframe.period,close)\nb=request.security(syminfo.tickerid,timeframe.period,close)\nc=request.security(ticker.heikinashi(syminfo.tickerid),timeframe.period,open)\nplot(a)\nplot(b)\nplot(c)');
  assert.deepEqual(r.plots.slice(0,2).map(p=>p.v.at(-2)),[11,11]);assert.notEqual(r.plots[2].v.at(-2),11);
  assert.throws(()=>run([1,2,3,4,5,6],'plot(request.security(ticker.renko(syminfo.tickerid,"Atr",1),timeframe.period,close))'),/style is/);
});
