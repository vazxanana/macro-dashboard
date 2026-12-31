'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const H=require('../assets/astraea-htf'),MS=require('../assets/ms-script');
const {solve}=require('../assets/astraea-pine-run-worker');
const candles=start=>Array.from({length:60},(_,i)=>({time:start+i*900,open:100+i,high:101+i,low:99+i,close:100+i}));
function replay(options,start,frame,version,open){
 const source=['//@version='+version,'strategy("Session")',
  '[stamp,c]=request.security(syminfo.tickerid,"'+frame+'",[time,close],gaps=barmerge.gaps_on)',
  'p=request.security(syminfo.tickerid,"'+frame+'",close[1],lookahead=barmerge.lookahead_on)',
  'if not na(c) and strategy.closedtrades==0','    strategy.entry("E",strategy.long,qty=3)',
  'if bar_index==7','    strategy.close_all()','plot(stamp)','plot(c)','plot(p)'].join('\n');
 return solve({source,bars:candles(start),baseSec:900,open,options:{...options,scriptFirst:true,executionModel:'tradingview-ohlc',mintick:.01,pointValue:1}},MS,H);
}
for(const [name,opts,hour,frame] of [
 ['stock',{syminfo:{dayOpen:9.5,timezone:'America/New_York',ticker:'TEST',tickerid:'TEST',type:'stock'}},9.5,60],
 ['FX',{market:'eurusd'},17,45],
 ['UTC',{},0,45]
]){
 test('strict and editor intraday confirmation from '+name+' session',()=>{
  for(const [month,offset] of [[0,5],[6,4]])for(const v of [5,6]){
   const start=Date.UTC(2026,month,14)/1000+(hour?hour+offset:0)*3600,n=frame/15;
   for(const open of [true,false]){
    const r=replay(opts,start,frame,v,open);
    for(let i=0;i<60;i++){
     const slot=Math.floor(i/n),confirmed=(i+1)%n===0;
     assert.deepEqual(r.plots.map(p=>p.v[i]),[confirmed?(start+slot*frame*60)*1000:null,confirmed?100+i:null,slot?99+slot*n:null]);
    }
    assert.deepEqual(r.strategy.trades.map(t=>[t.i,t.j,t.qty,t.pnl]),[[n,8,3,(8-n)*3]]);
   }
  }
 });
}
test('session alignment still rejects off-grid base candles',()=>{
 assert.throws(()=>replay({market:'eurusd'},Date.UTC(2026,0,14,22)/1000+1,45,6,false),/Unaligned candle/);
});
