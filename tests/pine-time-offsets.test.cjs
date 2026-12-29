'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script'),H=require('../assets/astraea-htf');
const bars=[0,900,1800,2700,3600,4500,10800,11700,12600,13500].map((time,i)=>({
 time,open:100+i,high:101+i,low:99+i,close:100+i,...(i===5?{end:4800}:{})
}));
function run(v,open,body){
 const src='//@version='+v+'\nstrategy("Short session")\n'+body;
 const opts={baseSec:900,market:'btcusd',scriptFirst:true,executionModel:'tradingview-ohlc',mintick:.01,pointValue:1,preserveOpenPositions:true};
 return open?H.runScript(src,bars,MS,900,{},opts):MS.run('pine',src,bars,opts);
}
for(const v of [5,6])for(const open of [false,true]){
 test('matching timeframe closes and bars_back v'+v+' editor='+open,()=>{
  const r=run(v,open,['finish=time_close(timeframe.period)','plot(time_close)','plot(finish)','plot(time_close(""))',
   'plot(time_close("15",bars_back=1))','plot(time("15",bars_back=1))',
   'if finish-time<900000','    strategy.entry("S",strategy.short,qty=2)',
   'if bar_index==7','    strategy.close_all()'].join('\n'));
  const close=bars.map(b=>(b.end??b.time+900)*1000);
  assert.deepEqual(r.plots.map(p=>p.v),[close,close,close,[null,...close.slice(0,-1)],[null,...bars.slice(0,-1).map(b=>b.time*1000)]]);
  assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.qty,t.pnl]),[[6,8,2,-4]]);
 });
}
for(const open of [false,true])test('matching timeframe offset counts actual candles after chart offset editor='+open,()=>{
 const r=run(6,open,'plot(time("15",timeframe_bars_back=1))\nplot(time_close("15",bars_back=1,timeframe_bars_back=1))');
 assert.deepEqual(r.plots[0].v,[null,...bars.slice(0,-1).map(b=>b.time*1000)]);
 assert.deepEqual(r.plots[1].v,[null,null,...bars.slice(0,-2).map(b=>(b.end??b.time+900)*1000)]);
});
for(const open of [false,true])test('time offset boundaries and future projection editor='+open,()=>{
 for(const key of ['bars_back','timeframe_bars_back']){
  const call=n=>'plot(time_close("15",'+key+'='+n+'))';
  const r=run(6,open,[call(5000),call(-500),call(0)].join('\n'));
  assert.ok(r.plots[0].v.every(x=>x===null));
  assert.equal(r.plots[1].v.at(-1),(13500+501*900)*1000);
  assert.equal(r.plots[2].v[5],4800000);
  for(const n of [-501,5001,1.5])assert.throws(()=>run(6,open,call(n)),new RegExp(key));
 }
});
for(const open of [false,true]){
 test('HTF historical offset follows chart offset and skips closed hours editor='+open,()=>{
  const r=run(6,open,[
   'prev=time("60",timeframe_bars_back=1)',
   'finish=time_close("60",timeframe_bars_back=1)',
   'plot(prev)','plot(finish)','plot(time("60",bars_back=1,timeframe_bars_back=1))',
   'if finish-prev==1200000 and strategy.closedtrades==0','    strategy.entry("R",strategy.long,qty=3)',
   'if bar_index==8','    strategy.close_all()'].join('\n'));
  const starts=[null,null,null,null,0,0,3600000,3600000,3600000,3600000];
  assert.deepEqual(r.plots.map(p=>p.v),[starts,[null,null,null,null,3600000,3600000,4800000,4800000,4800000,4800000],[null,...starts.slice(0,-1)]]);
  assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.qty,t.pnl]),[[7,9,3,6]]);
 });
 test('HTF offsets beyond 500 count requested bars editor='+open,()=>{
  const src='//@version=6\nindicator("Offsets")\nplot(time("2",timeframe_bars_back=501))\nplot(time_close("2",timeframe_bars_back=5000))\nplot(time("2",timeframe_bars_back=-2))';
  const data=Array.from({length:10004},(_,i)=>({...bars[0],time:i*60}));
  const r=MS.run('pine',src,data,{baseSec:60,openScripts:open});
  assert.deepEqual(r.plots[0].v.slice(1001,1005),[null,0,0,120000]);
  assert.deepEqual(r.plots[1].v.slice(-5),[null,120000,120000,240000,240000]);
  assert.deepEqual(r.plots[2].v.slice(0,4),[240000,240000,360000,360000]);
 });
}
test('seeded hourly history with varying offsets, skipped hours and short closes',()=>{
 let seed=298325;
 const rand=n=>(seed=seed*16807%2147483647)%n;
 const data=[],periods=[],slots=[];
 for(let hour=0;hour<350;hour++){
  if(rand(5)===0)continue;
  const count=rand(4)+1,start=hour*3600,finish=start+(count===4?3600:count*900-120);
  periods.push([start*1000,finish*1000]);
  for(let j=0;j<count;j++){
   data.push({...bars[0],time:start+j*900,...(j===count-1?{end:finish}:{})});
   slots.push(periods.length-1);
  }
 }
 for(const openScripts of [true,false]){
  const src='//@version=6\nindicator("Dynamic offsets")\nb=bar_index%9\nf=1+bar_index%17\nplot(time("60",bars_back=b,timeframe_bars_back=f))\nplot(time_close("60",bars_back=b,timeframe_bars_back=f))';
  const r=MS.run('pine',src,data,{baseSec:900,openScripts});
  for(let i=0;i<data.length;i++){
   const target=slots[i-i%9]-1-i%17;
   assert.deepEqual(r.plots.map(p=>p.v[i]),periods[target]??[null,null]);
  }
 }
});
test('a late first offset lookup can index more than 5000 chart bars',()=>{
 const data=Array.from({length:10003},(_,i)=>({...bars[0],time:i*60}));
 const src='//@version=6\nindicator("Late offset")\nplot(bar_index==10002 ? time("2",timeframe_bars_back=5000) : na)';
 assert.equal(MS.run('pine',src,data,{baseSec:60}).plots[0].v.at(-1),120000);
});
