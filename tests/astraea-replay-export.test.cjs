'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const ST=require('../assets/cp-strategy.js');
const SCRIPT=require('../assets/ms-script.js');
const { build,capture,preview }=require('../assets/astraea-replay-export.js');
const T0=1760000000;
const bars=(n=120)=>Array.from({length:n},(_,i)=>({time:T0+i*900,open:100+i/20,high:101+i/20,low:99+i/20,close:100.2+i/20}));
const tr=(i,j,fields={})=>({i,j,dir:1,entry:101.75,exit:106.25,t0:T0+i*900,t1:T0+j*900,R:0.5,...fields});
const run=(fields={})=>({market:'Pine · nas100',frame:'15m',bars:bars(),trades:[tr(8,10)],...fields});

test('generates one offline chart per short window, with both numbered trade markers',()=>{
  const {html,filename,tradeCount}=build(run());
  assert.equal(filename,'astraea-trade-replay.html'); assert.equal(tradeCount,1);
  assert.match(html,/Nasdaq 100 · 15m · 1 closed trade</);
  assert.match(html,/href="#trade-1"/);
  assert.equal((html.match(/<svg /g)||[]).length,1);
  assert.match(html,/class="entry"><title>Entry candle .*; fill 101\.75/);
  assert.match(html,/class="exit"><title>Exit candle .*; fill 106\.25/);
  assert.match(html,/Content-Security-Policy.*default-src 'none'/);
  assert.doesNotMatch(html,/<script\b|\bsrc=|https?:|<form\b/i);
  assert.match(html,/Candle-mode timestamps identify recorded bars/);
});

test('two distant windows preserve their respective fills and explicitly disclose the omitted middle',()=>{
  const {html}=build(run({trades:[tr(8,105)]}));
  assert.equal((html.match(/<svg /g)||[]).length,2);
  assert.match(html,/Middle candles omitted/);
  assert.match(html,/Entry window · 13 candles/); assert.match(html,/Exit window · 13 candles/);
  assert.equal((html.match(/class="entry"/g)||[]).length,1);
  assert.equal((html.match(/class="exit"/g)||[]).length,1);
});

test('all closed trades are kept, including same-candle, stopless and precise quote timestamps',()=>{
  const {html,tradeCount}=build(run({tickSource:true,trades:[tr(20,21)],unratedTrades:[tr(4,4,{R:4,dir:-1,t0:T0+3600.25,t1:T0+3600.75})]}));
  assert.equal(tradeCount,2);
  const first=html.match(/<section id="trade-1">.*?<\/section>/)[0];
  assert.match(first,/Short/); assert.match(first,/Not rated/); assert.match(first,/\.250 UTC/); assert.match(first,/\.750 UTC/);
  assert.match(first,/class="entry"/); assert.match(first,/class="exit"/);
  assert.match(html,/Quote-replay fill times/);
});

test('does not serialize or render source, entry IDs, user labels, arbitrary fields, account equity or volume',()=>{
  const marker='PRIVATE_643ad12';
  const base=run({market:'<img onerror='+marker+'>',frame:'<script>'+marker,source:marker,name:marker,account:{id:marker,ret:987654321},spec:{startBal:987654321}});
  base.bars[5].volume=987654321;
  base.bars[5].note=marker;
  Object.assign(base.trades[0],{read:marker,why:marker,entryId:marker,pnl:987654321});
  const html=build(base).html;
  assert.match(html,/Market not disclosed · Timeframe not disclosed/);
  assert.doesNotMatch(html,/PRIVATE_643ad12|987654321|onerror|<script/);
});

test('rejects invalid data and oversized results instead of silently omitting trades',()=>{
  assert.throws(()=>build(null),/Run a backtest/);
  assert.throws(()=>build(run({trades:[]})),/no closed trades/);
  assert.throws(()=>build(run({trades:[tr(2,121)]})),/Trade 1 lacks valid/);
  assert.throws(()=>build(run({trades:[tr(2,1)]})),/Trade 1 lacks valid/);
  assert.throws(()=>build(run({trades:[tr(2,3,{entry:NaN})]})),/Trade 1 lacks valid/);
  assert.throws(()=>build(run({trades:Array(501).fill(tr(2,3))})),/smaller run/);
  const B=bars();B[3].time=B[2].time;
  assert.throws(()=>build(run({bars:B})),/Candle 4 is missing or invalid/);
  B[3].time=B[2].time+900;B[3].high=0;
  assert.throws(()=>build(run({bars:B})),/Candle 4 is missing or invalid/);
});

test('matches the actual Pine tester result shape and exports through the browser global',()=>{
  const source='//@version=6\nstrategy("Synthetic replay", process_orders_on_close=true, margin_long=0, margin_short=0)\nif bar_index == 3\n    strategy.entry("synthetic", strategy.long)\nif bar_index == 8\n    strategy.close("synthetic")';
  const B=bars(), data=SCRIPT.run('pine',source,B,{scriptFirst:true,pointValue:2,mintick:.25});
  const r={...ST.fromScript(B,{},data),bars:B,market:'Pine · nas100',frame:'15m'};
  assert.equal(r.unratedTrades.length,1);
  const context={}; vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../assets/astraea-replay-export.js'),'utf8'),context);
  const {html,tradeCount}=context.AstraeaReplayExport.build(r);
  assert.equal(tradeCount,1); assert.match(html,/Nasdaq 100/); assert.match(html,/Not rated/);
  assert.doesNotMatch(html,/Synthetic replay/);
});

test('private capture is a deeply frozen canonical snapshot, with no arbitrary report fields',()=>{
  const base=run({market:'Pine · nas100',name:'PRIVATE ID',source:'secret',account:{equity:999999999},companionRun:{market:'nas100'}});
  base.trades[0].qty=2;
  base.bars[8].volume=123456;
  const P=capture(base);
  assert.deepEqual(Object.keys(P),['market','timeframe','candles','fills']);
  assert.deepEqual(P.fills,[{entryTime:T0+8*900,exitTime:T0+10*900,side:'buy',quantity:2,entryPrice:101.75,exitPrice:106.25}]);
  assert.deepEqual(Object.keys(P.candles[0]),['time','open','high','low','close']);
  assert.ok(Object.isFrozen(P)&&Object.isFrozen(P.candles)&&Object.isFrozen(P.candles[0])&&Object.isFrozen(P.fills)&&Object.isFrozen(P.fills[0]));
  const before=JSON.stringify(P);
  base.trades[0].qty=17;
  assert.equal(JSON.stringify(P),before);
  assert.doesNotMatch(before,/PRIVATE ID|secret|999999999|123456/);
});

test('private preview needs no browser URL, input source or external assets; gaps remain explicit',()=>{
  const P=capture(run({trades:[tr(8,105)],unratedTrades:[tr(16,16,{R:4.2,dir:-1,units:1.75})]}));
  const split=preview(JSON.parse(JSON.stringify(P)));
  assert.equal(split.tradeCount,2);
  assert.match(split.html,/Middle candles omitted/);
  assert.match(split.html,/breaks are not filled or interpolated/);
  assert.match(split.html,/Recorded quantity<\/dt><dd>Not recorded/);
  assert.match(split.html,/Recorded quantity<\/dt><dd>1\.75/);
  assert.equal((split.html.match(/<svg /g)||[]).length,3);
  assert.doesNotMatch(split.html,/<script\b|\bsrc=|https?:|<form\b|4\.200 R/i);
});

test('private capture squeezes context rather than silently dropping distant fills',()=>{
  const distant=bars(5000), many=Array.from({length:100},(_,i)=>tr(i*48+6,i*48+26,{qty:1}));
  const P=capture(run({bars:distant,trades:many}));
  assert.equal(P.fills.length,100);
  assert.ok(P.candles.length<=1000);
  assert.ok(JSON.stringify(P).length<=128*1024);
  assert.equal(preview(P).tradeCount,100);
  assert.throws(()=>capture(run({bars:distant,trades:[...many,tr(4900,4901)]})),/no more than 100/);
});

test('private capture refuses missing, fractional, and wrong-window timestamps without estimating',()=>{
  assert.throws(()=>capture(run({trades:[tr(8,10,{t0:null})]})),/whole-second fill times/);
  assert.throws(()=>capture(run({trades:[tr(8,10,{t0:T0+8*900+.5})]})),/whole-second fill times/);
  assert.throws(()=>capture(run({trades:[tr(8,10,{t0:T0+7*900})]})),/does not match its candle/);
  const P=capture(run({trades:[tr(8,10,{t0:T0+8*900+31,t1:T0+10*900+29})]}));
  assert.equal(P.fills[0].entryTime,T0+8*900+31);
  assert.match(preview(P).html,/class="entry"><title>Entry candle/);
});

test('private preview rejects altered chronological ordering and missing candle windows',()=>{
  const P=JSON.parse(JSON.stringify(capture(run())));
  const copy={...P,candles:[...P.candles].reverse()};
  assert.throws(()=>preview(copy),/strictly ascending/);
  assert.throws(()=>preview({...P,fills:[{...P.fills[0],entryTime:1}]}),/outside its captured candle windows/);
  assert.throws(()=>preview({...P,candles:[,P.candles[1]]}),/invalid time or OHLC/);
  assert.throws(()=>preview({...P,fills:[{...P.fills[0],quantity:0}]}),/invalid or unrecorded/);
});
