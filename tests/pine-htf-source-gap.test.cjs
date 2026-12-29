'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script'),H=require('../assets/astraea-htf');
// https://www.tradingview.com/pine-script-docs/concepts/other-timeframes-and-data/
const chart=Array.from({length:18},(_,i)=>({time:i*900,open:100+i,high:101+i,low:99+i,close:100+i}));
const source=[0,1,3,4].map(i=>({time:i*3600,open:200+i,high:201+i,low:199+i,close:200+i}));
function replay(body,rows,editor,v=6,input=chart,sec=3600){
 const src='//@version='+v+'\nstrategy("Source gap")\n'+body;
 const opts={market:'btcusd',scriptFirst:true,executionModel:'tradingview-ohlc',mintick:.01,pointValue:1,preserveOpenPositions:true};
 const ext={['eurusd:'+sec]:rows};
 if(editor)return H.runScript(src,input,MS,900,ext,opts);
 const p=H.prepare(src,input,MS,900,ext);
 return MS.run('pine',p.source,p.bars,{...opts,baseSec:900,externalSeries:p.externalSeries});
}
const request=(prev,gaps)=>'request.security("OANDA:EURUSD","60",close'+(prev?'[1]':'')+',gaps=barmerge.gaps_'+(gaps?'on':'off')+',lookahead=barmerge.lookahead_'+(prev?'on':'off')+')';
for(const editor of [false,true])for(const previous of [false,true])for(const gaps of [false,true]){
 test('external source gap editor='+editor+' offset='+previous+' sparse='+gaps,()=>{
  const body='plot('+request(previous,gaps)+')';
  for(const rows of [source,source.slice(0,3)]){
   const releases=previous?{4:200,12:201,...(rows.length===4?{16:203}:{})}:{3:200,7:201,15:203};
   let last=null;
   const expected=chart.map((_,i)=>{if(i in releases)last=releases[i];return gaps?releases[i]??null:last;});
   assert.deepEqual(replay(body,rows,editor).plots[0].v,expected);
   const changed=rows.map((b,i)=>i===3?{...b,high:999,close:999}:b);
   assert.deepEqual(replay(body,changed,editor).plots[0].v,expected);
  }
 });
}
test('the first actual source reopening gates a trade on the following chart open',()=>{
 const body=['signal='+request(true,true),'if signal==201','    strategy.entry("Gap",strategy.long,qty=2)','if bar_index==14','    strategy.close("Gap")','plot(signal)'].join('\n');
 for(const editor of [false,true])for(const v of [5,6]){
  const r=replay(body,source,editor,v);
  assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.entry,t.exit,t.qty,t.pnl]),[[13,15,113,115,2,4]]);
 }
});
for(const prev of [false,true])for(const sparse of [false,true]){
 test('same-timeframe cross-market history offset='+prev+' sparse='+sparse,()=>{
  const rows=chart.filter((_,i)=>i!==3&&i!==4);
  const body='plot('+request(prev,sparse).replace('"60"','"15"')+')';
  const expected=prev?[null,100,101,sparse?null:101,sparse?null:101,102,105]:
    [100,101,102,sparse?null:102,sparse?null:102,105,106];
  for(const editor of [true,false]){
   assert.deepEqual(replay(body,rows,editor,6,chart,900).plots[0].v.slice(0,7),expected);
  }
 });
}
test('a shortened source session releases a value at its explicit close',()=>{
 const rows=[source[0],{...source[1],end:5400},source[2]];
 const body='plot('+request(false,true)+')';
 for(const editor of [true,false])for(const input of [chart,chart.slice(0,6)]){
  const r=replay(body,rows,editor,6,input);
  assert.deepEqual(r.plots[0].v.slice(0,8),[null,null,null,200,null,201,null,null].slice(0,input.length));
 }
});
test('a shortened chart bar cannot read a later foreign close',()=>{
 const input=chart.map((b,i)=>i===7?{...b,end:6900}:b);
 const body='plot('+request(false,true)+')';
 for(const editor of [true,false])for(const data of [input,input.slice(0,8)]){
  const r=replay(body,source,editor,6,data);
  assert.deepEqual(r.plots[0].v.slice(6,10),[null,null,201,null].slice(0,data.length-6));
 }
});
test('a later foreign close delays the trade until after confirmation',()=>{
 const input=chart.map((b,i)=>i===7?{...b,end:6900}:b);
 const body=['signal='+request(false,true),'if signal==201','    strategy.entry("E",strategy.long,qty=3)','if bar_index==11','    strategy.close("E")','plot(signal)'].join('\n');
 for(const editor of [false,true])for(const v of [5,6]){
  const r=replay(body,source,editor,v,input);
  assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.entry,t.exit,t.qty,t.pnl]),[[9,12,109,112,3,9]]);
 }
});
test('invalid supplied close timestamps cannot advance confirmation',()=>{
 for(const end of [0,-1,1.5,3601]){
  assert.throws(()=>replay('plot('+request(false,false)+')',[{...source[0],end}],false),/closing time/);
 }
});

for(const editor of [false,true])for(const version of [5,6]){
 test('short final chart candle closes the local hourly request v'+version+' editor='+editor,()=>{
  const early=[...chart.slice(0,5),{...chart[5],end:4800},...chart.slice(12)];
  const body=['[o,h,l,c]=request.security(syminfo.tickerid,"60",[open,high,low,close], gaps=barmerge.gaps_on)',
   'if c==105','    strategy.entry("S",strategy.short,qty=2)','if bar_index==7','    strategy.close("S")',
   'plot(o)','plot(h)','plot(l)','plot(c)'].join('\n');
  const run=data=>replay(body,[],editor,version,data);
  for(const data of [early,early.slice(0,6)]){
   const r=run(data);
   assert.deepEqual(r.plots.map(p=>p.v[5]),[104,106,103,105]);
   assert.equal(r.plots[3].v[4],null);
   if(data.length>6){
    assert.equal(r.plots[3].v[6],null);
    assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.entry,t.exit,t.pnl]),[[6,8,112,114,-4]]);
   }
  }
  for(const end of [undefined,5400]){
   const prefix=early.slice(0,6);
   prefix[5]={...prefix[5],end};
   assert.equal(run(prefix).plots[3].v[5],null);
  }
  const prev='plot(request.security(syminfo.tickerid,"60",close[1],lookahead=barmerge.lookahead_on))';
  assert.deepEqual(replay(prev,[],editor,version,early).plots[0].v.slice(4,8),[103,103,105,105]);
 });
}
for(const editor of [false,true]){
 test('a short constituent cannot release future prices or close a daily request editor='+editor,()=>{
  const data=chart.map((b,i)=>i===5?{...b,end:4800}:b);
  const sparse=tf=>'plot(request.security(syminfo.tickerid,"'+tf+'",close,gaps=barmerge.gaps_on))';
  for(const close of [107,999]){
   const rows=data.map((b,i)=>i===7?{...b,high:close+1,close}:b);
   assert.deepEqual(replay(sparse('60'),[],editor,6,rows).plots[0].v.slice(4,8),[null,null,null,close]);
  }
  assert.deepEqual(replay(sparse('D'),[],editor,6,data.slice(0,6)).plots[0].v,Array(6).fill(null));
 });
}
test('strict mode does not invent an opening or a missing middle candle at a short close',()=>{
 const rows=chart.slice(0,7).filter((_,i)=>i!==5).map((b,i)=>i===5?{...b,end:5700}:b);
 const body='plot(request.security(syminfo.tickerid,"60",close))';
 assert.deepEqual(replay(body,[],false,6,rows).plots[0].v,[null,null,null,103,103,103]);
});
