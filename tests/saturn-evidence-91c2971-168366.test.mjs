import {test} from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-strategy.js';

const hour=3600, now=Date.UTC(2026,1,11,15)/1000;
const bar=(ago,close=11)=>({time:now-ago*hour,open:10,high:Math.max(10,close),low:Math.min(10,close),close});
const series=n=>Array.from({length:n},(_,i)=>bar(n-i,10+i));
const bullish='Buy when the candle closes bullish.';
const cross='Buy when price crosses above the 2 SMA.';
function check(text,data){
  const study=S.study('1h.\n'+text);
  assert.deepEqual(study.asks,[]);
  assert.ok(study.rules.length);
  return S.check(study,{now:()=>now*1000,candles:typeof data==='function'?data:async()=>data},{market:'btc'});
}
const row=async (...args)=>(await check(...args)).rows[0];

test('a single closed candle proves colour, while a forming candle proves nothing',async()=>{
  const r=await row(bullish,[bar(0,9),bar(1)]);
  assert.equal(r.status,'met');
  assert.equal(r.at,now-hour);
  assert.match(r.parts[0].why,/open 10.*close 11/);
});

test('a cross from equality and a continuing move have different evidence',async()=>{
  const r=await row(cross,[bar(1,12),bar(3,10),bar(2,10),bar(0,4)]);
  assert.equal(r.status,'met');
  assert.match(r.parts[0].why,/previous close 10.*2 SMA 10.*now close 12.*2 SMA 11/);
  assert.equal((await row(cross,series(3))).status,'not met');
});

test('each warm-up reports the required and available count at the boundary',async()=>{
  for(const [text,n] of [[cross,3],['Buy when price is above the 9 HMA.',11],
    ['Buy when the 2 EMA crosses above the 4 EMA.',5],['Buy when RSI 14 crosses above 50.',42],
    ['Buy when the MACD line crosses above the signal line.',105],['Buy when price closes above the 20-candle high.',21]]){
    const short=await row(text,series(n-1));
    assert.equal(short.status,'unknown',text);
    assert.equal(short.parts[0].why,'need '+n+' closed candles, have '+(n-1),text);
    const ready=await row(text,series(n));
    assert.equal(typeof ready.parts[0].met,'boolean',text);
    if(text.includes('crosses'))assert.match(ready.parts[0].why,/previous .*now /);
  }
});

test('duplicates cannot fill missing history or select a convenient close',async()=>{
  const a=bar(1),b=bar(1,9);
  const r=await row(cross,[bar(2),a,{...a}]);
  assert.equal(r.status,'unknown');
  assert.match(r.parts[0].why,/have 2/);
  for(const data of [[a,b],[b,a],[{...a,high:8}],[{...a,low:NaN}]]){
    const result=await row(bullish,[bar(2),...data]);
    assert.equal(result.status,'unknown');
    assert.match(result.parts[0].why,/invalid or conflicting/);
  }
  const gap=await row(cross,[bar(4),bar(3),{...bar(2),open:null},a]);
  assert.match(gap.parts[0].why,/have 1 after an invalid/);
});

test('unavailable data stays unknown and private, with one read per frame',async()=>{
  for(const [data,reason] of [[[],/no candles returned/],[null,/data unavailable/],
    [[null,{}],/no valid candle timestamps/],[[bar(0)],/no candles have closed/],
    [new Error('PRIVATE_FEED_DETAIL'),/request failed/]]){
    let reads=0;
    const r=await check(bullish+'\n'+cross,async()=>{reads++;if(data instanceof Error)throw data;return data;});
    assert.equal(reads,1);
    assert.deepEqual(r.rows.map(x=>x.status),['unknown','unknown']);
    assert.match(S.report(r),reason);
    assert.doesNotMatch(S.report(r),/PRIVATE_FEED_DETAIL/);
  }
});

test('stale closes cannot count as current matches, and clocks need no feed',async()=>{
  assert.equal((await row(bullish,[bar(4)])).status,'met');
  const r=await check(bullish,[bar(6),bar(5)]);
  assert.equal(r.rows[0].stale,true);
  assert.equal(r.rows[0].status,'unknown');
  assert.match(S.report(r),/0 of 1 rules fully met/);
  let calls=0;
  const clock=await row('Only trade between 15:00 and 16:00 UTC.',()=>{calls++;return [];});
  assert.equal(calls,0);
  assert.equal(clock.status,'met');
  assert.equal(clock.at,null);
});

test('a failed timeframe leaves independent chart evidence intact',async()=>{
  const study=S.study('Buy when the 1h candle closes bullish.\nSell when the 4h candle closes bearish.');
  const result=await S.check(study,{now:()=>now*1000,candles:async (_,frame)=>{
    if(frame==='4h')throw Error('unavailable');
    return [bar(1)];
  }},{market:'btc'});
  assert.deepEqual(result.rows.map(r=>[r.frame,r.status,r.at]),[['1h','met',now-hour],['4h','unknown',null]]);
  assert.match(S.report(result),/UNKNOWN on 4h.*request failed/);
});
