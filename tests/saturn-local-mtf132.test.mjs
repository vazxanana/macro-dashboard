import {test} from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

const bar=(time,close=101)=>({time,open:100,low:99,high:105,close});
const record=(closed,price=101)=>({market:'xau',panel:1,replay:false,price,ref:50000,fmt:String,
  reads:[{f:'1h',r:{way:0,asOf:closed.at(-1).time},closed}]});
const audit=closed=>M.changesSince(record([bar(3600)]),record(closed,103),{topic:'continuity'});

test('separates actual closed bars from reference price changes',()=>{
  assert.match(audit([bar(3600)]),/no newer candle closed.*shared reference close moved/);
  assert.match(audit([bar(3600),bar(7200),bar(10800,103)]),/2 new closed candles visible.*close 101 → 103/);
});
test('revisions and missing intervals do not qualify as continuous evidence',()=>{
  assert.match(audit([bar(3600,102),bar(10800)]),/revised — close 101 → 102.*irregular interval[\s\S]*0 timeframes/);
  assert.match(audit([bar(7200)]),/previous last candle is outside/);
  assert.match(audit([bar(3600),bar(3600)]),/duplicate/);
});
test('the source and named candle counts use the same recorded comparison after a refresh',async()=>{
  let now=1800000000,calls=0,panel=1;
  const sec={'1d':86400,'4h':14400,'1h':3600,'15m':900};
  const bars=f=>Array.from({length:101},(_,i)=>bar(Math.floor(now/sec[f])*sec[f]-(100-i)*sec[f]));
  const env={now:()=>now*1000,chartState:()=>({activeChart:panel,ready:true}),
    drawingChart:()=>({interval:()=>'1h',market:()=>'xau',bars:()=>bars('1h'),fmt:String}),
    engine:()=>({last:null}),candles:async(_,f)=>{calls++;return bars(f);}};
  const ask=q=>M.turn(q,env).run();
  await ask('analyse gold');
  const initial=calls;
  assert.match((await ask('which timeframe supplied the reference close?')).text,/M15.*shortest interval/);
  assert.equal(calls,initial);
  now+=900;
  assert.match((await ask('which timeframes had new closes?')).text,/M15 — 1 new closed candle visible/);
  const refreshed=calls;
  assert.match((await ask('did H4 close?')).text,/H4 — no newer candle/);
  const queued=M.turn('show candle gaps',env);
  await ask('how many M15 candles closed?');
  assert.equal((await queued.run()).ok,false);
  const stale=M.turn('show new closes',env);
  panel++;
  assert.equal((await stale.run()).ok,false);
  assert.equal(calls,refreshed);
});
