'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {candleCSV}=require('../assets/bt-replay-evidence.js');
const {compareFeeds}=require('../scripts/pine-feed-check.cjs');
const start=1700006400;
const bars=Array.from({length:8},(_,i)=>({time:start+i*60,open:1970+i,high:1975+i,low:1969+i,close:1972+i,volume:2+i,notes:'private',id:'local'}));
const input={bars,index:6,cursor:start+360,interval:60,symbol:'xau',timeframe:'1m'};
test('valid export feeds the existing conformance preflight without exposing private state or future candles',()=>{
 const out=candleCSV(input);
 assert.equal(out.count,6);
 assert.equal(out.filename,'replayed-candles-xau-1m-1700006400-1700006700.csv');
 assert.doesNotMatch(out.text,/private|local|1700006760/);
 const reference=['time,open,high,low,close,volume',...bars.slice(0,6).map(b=>[b.time,b.open,b.high,b.low,b.close,b.volume].join(','))].join('\n');
 assert.equal(compareFeeds(reference,out.text).aligned,true);
});
test('forming and out-of-cursor candles cannot leak through even if visible-array index includes them',()=>{
 const formed=candleCSV({...input,index:7,partIndex:6,cursor:start+390});
 assert.equal(formed.count,6);
 const held=candleCSV({...input,index:7,cursor:start+330});
 assert.equal(held.count,5);
 assert.throws(()=>candleCSV({...input,index:0}),/at least one completed candle/);
});
