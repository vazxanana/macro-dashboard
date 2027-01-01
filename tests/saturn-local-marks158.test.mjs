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
test('one shared recovery can be inspected from both original misses before approval',async()=>{
 const p=await review();
 p.append();p.append({low:7});
 await p.say('refresh the recovery review',/recovered/);
 await p.say('mark new recoveries',/Preview.*candles 3 .*1 → 3.*2 → 3/s);
 await p.say('why candle 3',/included.*1 → 3.*2 → 3/s);
 await p.say('mark recovered near misses?',/Would select candles 1, 2.*No preview changed/s);
 await p.say('review the preview',/candles 3 .*outcome candles/s);
 assert.equal(p.layers.length,0);
 await p.ask('approve drawing');
 assert.ok(p.layers.length);
});
test('select by check, side, chronology and original or updated start',async()=>{
 const p=await review();
 await p.say('mark new recoveries',/Refresh the recovery review first/);
 await p.say('mark supply recoveries',/covers demand only/);
 p.append();p.append({low:7});
 await p.say('mark recoveries',/New candles closed/);
 await p.ask('refresh the recovery review');
 await p.say('mark the last one demand recovered near misses with a failed touch check',/candles 2 .*1 of 2 distinct/s);
 await p.say('mark new near misses',/candles 2 .*original misses/s);
 await p.say('mark updated misses',/candles 1 .*original misses/s);
 await p.say('mark the first 31 recoveries',/between 1 and 30/);
});
test('differentiate incomplete, expired, invalidated and interrupted paths',async()=>{
 const p=await review();
 await p.say('mark incomplete near misses?',/Would select candles 1/);
 p.append();p.append();
 await p.ask('refresh the recovery review');
 await p.say('mark unresolved near misses?',/Would select candles 1 /);
 p.append({low:4,close:4});
 await p.ask('refresh the recovery review');
 await p.say('mark new invalidations',/candles 4 .*2 → 4.*3 → 4/s);
 const f=await review();
 f.bars.at(-1).time+=3600;
 f.append({low:7});
 await f.ask('refresh the recovery review');
 await f.say('mark interrupted near misses',/candles 1 .*interrupted/s);
 await f.say('mark recoveries',/No matching/);
});
