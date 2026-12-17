import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const CT=createRequire(import.meta.url)('../assets/astraea-chart-tools.js');
test('settings have safe defaults and support custom ratios, colours, line widths and periods',()=>{
 const d=CT.defaults();
 assert.equal(d.fib,false);assert.equal(d.ma,false);
 const p=CT.normalize({fib:true,ma:true,maType:'sma',period:'9',levels:'1, .618, 0, 1.618, .618',fibWidth:'3',fibColor:'#123abc',maColor:'invalid'});
 assert.equal(p.period,9);assert.equal(p.maType,'sma');assert.equal(p.fibWidth,3);assert.equal(p.fibColor,'#123abc');assert.equal(p.maColor,d.maColor);
 assert.deepEqual(p.levels,[0,.618,1,1.618]);assert.equal(CT.normalize({period:900}).period,500);
 assert.throws(()=>CT.levels('oops'));assert.throws(()=>CT.levels('Infinity'));assert.throws(()=>CT.levels('5'));assert.throws(()=>CT.levels(''));
 assert.throws(()=>CT.levels(Array(25).fill(0)));
 assert.deepEqual(CT.normalize(JSON.parse(JSON.stringify(p))),p);
});
test('automatic swing never sees the future and respects chronological extremes',()=>{
 const b=[{low:10,high:13},{low:8,high:12},{low:9,high:20},{low:1,high:200}];
 assert.deepEqual(CT.autoAnchors(b,2,2),[{index:1,price:8},{index:2,price:20}]);
 assert.deepEqual(CT.autoAnchors(b,1,2),[{index:0,price:13},{index:1,price:8}]);
 assert.equal(CT.autoAnchors(b,4,2),null);
});
test('Fibonacci levels are exact for up/down swings, reversal and extension',()=>{
 const a=[{index:1,price:100},{index:2,price:200}];
 assert.deepEqual(CT.retracements(a,[0,.5,1,1.5]),[{level:0,price:200},{level:.5,price:150},{level:1,price:100},{level:1.5,price:50}]);
 assert.deepEqual(CT.retracements(a,[0,.5,1],true),[{level:0,price:100},{level:.5,price:150},{level:1,price:200}]);
 assert.deepEqual(CT.retracements(a.slice(0,1),[0,1]),[]);
});
test('moving averages have warm-up, preserve input and match historical prefixes',()=>{
 const bars=[1,2,3,5,7].map(close=>({close}));
 const before=JSON.stringify(bars);
 assert.deepEqual(CT.average(bars,'sma',3),[null,null,2,10/3,5]);
 assert.deepEqual(CT.average(bars,'ema',3),[null,null,2,3.5,5.25]);
 for(const type of ['ema','sma'])for(let n=1;n<=bars.length;n++)assert.deepEqual(CT.average(bars.slice(0,n),type,3),CT.average(bars,type,3).slice(0,n));
 assert.equal(JSON.stringify(bars),before);
});