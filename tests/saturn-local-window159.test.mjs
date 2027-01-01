import test from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function review(){
 const p=historyPage();
 p.say=async(q,re)=>assert.match((await p.ask(q)).text,re,q);
 p.append=(values={},spacing=3600)=>{
   const b=p.bars.at(-1);
   Object.assign(b,{open:9,low:9,high:11,close:10},values);
   p.bars.push({time:b.time+spacing,open:10,low:9,high:11,close:10});
 };
 await p.ask('show a trade opportunity');
 p.append();
 await p.say('show near miss recoveries for demand within two candles since the scan',/1 incomplete/);
 await p.say('first incomplete near miss',/candle 1/);
 return p;
}
async function approved(){
 const p=await review();
 p.append();p.append({low:7});
 await p.ask('refresh the recovery review');
 await p.say('mark recoveries with a failed touch check',/Preview.*1 → 3.*2 → 3/s);
 await p.ask('approve drawing');
 assert.equal(p.layers.length,1);
 return p;
}
test('compare identical miss starts and count shared endpoints once',async()=>{
 const p=await approved();
 await p.say('what if we waited one fewer candle?',/2 → 1 candle .*1 changed, 1 unchanged, 0 uncertain.*recoveries 2 → 1.*Distinct recovery candles 1 → 1/s);
 await p.say('first lost recovery',/demand miss 1 .*recovered at candle 3 → unresolved at candle 2/s);
 await p.say('why did it change?',/Candle 2 .*touch.*Candle 3 .*outside the shorter window/s);
 await p.say('next lost recovery',/selection is unchanged/);
 await p.say('first unchanged miss',/demand miss 2/);
 await p.say('try three bars instead',/2 → 3 candles .*0 changed, 2 unchanged/s);
 await p.say('why those candles?',/Approved candles 3/);
 assert.equal(p.layers.length,1);
});
test('timing answers separate misses from distinct confirmations and explain either extreme',async()=>{
 const p=await approved();
 await p.say('how long did those misses take to recover?',/2 of 2.*Median wait.*1.5 candles.*1 distinct recovery candle/s);
 await p.say('which one recovered fastest?',/fastest .*1 candle.*demand miss 2/s);
 await p.say('show the scenario path',/Candle 3 .*all checks passed/);
 await p.say('show the slowest recovery',/slowest .*2 candles.*demand miss 1/s);
});
test('keep a stable comparison while new bars close, support refresh and reject revised evidence',async()=>{
 const p=await review();
 await p.ask('mark incomplete near misses');
 await p.ask('approve drawing');
 p.append();p.append();
 await p.say('what if we waited another candle?',/1 uncertain/);
 p.append({low:7});
 await p.say('first uncertain miss',/incomplete.*Later closes available/s);
 await p.say('refresh the window comparison',/1 changed.*1 extra recover/s);
 await p.say('first extra recovery',/unresolved at candle 3 → recovered at candle 4/);
 p.bars.at(-2).high++;
 await p.say('show the scenario path',/comparison candles changed/);
 assert.equal(p.layers.length,1);
});
test('a gap prevents a definitive comparison even if a later low touches the zone',async()=>{
 const p=await review();
 await p.ask('mark incomplete near misses');
 await p.ask('approve drawing');
 p.append({},7200);p.append({low:7});
 await p.say('what if we waited three more candles?',/0 changed, 0 unchanged, 1 uncertain/);
 await p.say('first uncertain miss',/interrupted at candle 3/);
 await p.say('what about 21 bars?',/1 to 20/);
 p.setNow(121000);
 await p.say('refresh the window comparison',/expired/);
});
