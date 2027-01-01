import test from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function sample(){
  const p=historyPage();
  await p.ask('show a trade oppurtunity');
  const append=values=>{
    const b=p.bars.at(-1);
    Object.assign(b,values);
    p.bars.push({time:b.time+3600,open:10,high:11,low:9,close:10});
  };
  append({open:9,low:7});
  append({open:9});
  append({open:9,low:8});
  append({low:4,close:4});
  append({open:9,low:7});
  return {p,append};
}
test('inspect a confirmed later retest and preview only its measured window',async()=>{
 const {p}=await sample();
 const say=async(q,re)=>assert.match((await p.ask(q)).text,re,q);
 await say('did any near misses recover for demand since the scan?',/1 near miss.*1 recovered/);
 await say('show recovery by check',/touch.*1 recovered among 1 known/);
 await say('first recovery',/candle 2.*touch failed.*recovered at candle 3/);
 await say('show the recovery path',/Candle 3.*all four checks passed/);
 await say('select the recovery candle',/Selected candle 3/);
 await say('box that candle',/Preview.*candles 3/s);
 await say('box the recovery path?',/candles 2 through 3.*No preview changed/);
 await say('review the preview',/candles 3/);
 await p.ask('cancel preview');
 await say('box the recovery path',/Preview.*candles 2, 3/s);
 assert.equal(p.layers.length,0);
});
test('exclude missing previous closes from counts, recovery paths and selection',async()=>{
 const {p}=await sample();
 for(const b of p.bars.slice(-4))b.time+=3600;
 assert.match((await p.ask('summarise the retest checks for demand since the scan')).text,/1 of 2 passed.*Missing previous interval at candle 3.*Invalidated on candle 4/);
 assert.match((await p.ask('show the last full retest')).text,/Candle 1 of 5/);
 assert.match((await p.ask('show the third candle')).text,/approach unverified/);
 assert.match((await p.ask('show near miss recoveries for demand')).text,/1 interrupted/);
 assert.match((await p.ask('first interrupted near miss')).text,/interrupted at candle 3/);
 assert.match((await p.ask('show the recovery path')).text,/missing previous interval/);
 assert.match((await p.ask('select the recovery candle')).text,/no confirmed recovery/);
});
test('unknown outcomes stay distinct from completed failures and invalidated zones',async()=>{
 const {p}=await sample();
 Object.assign(p.bars.at(-4),{low:9});
 assert.match((await p.ask('which near misses recovered for demand within one candle since the scan')).text,/1 invalidated, 1 unresolved/);
 assert.match((await p.ask('first invalidated near miss')).text,/candle 3.*invalidated at candle 4/);
 assert.match((await p.ask('open the invalidation candle')).text,/Selected candle 4/);
 assert.match((await p.ask('try three bars to recover')).text,/2 invalidated/);
 assert.match((await p.ask('first recovery')).text,/No matching near miss/);
});
test('several misses may share one recovery, but later closes require a fresh sample',async()=>{
 const {p,append}=await sample();
 p.bars.splice(-4,3);
 p.bars.at(-1).time=p.bars.at(-2).time+3600;
 append({open:9});
 assert.match((await p.ask('show near miss recoveries for demand since the scan')).text,/2 incomplete/);
 append({open:9,low:7});
 assert.match((await p.ask('show recovery by check')).text,/2 unknown.*Later candles/s);
 assert.match((await p.ask('show near miss recoveries for demand since the scan')).text,/2 recovered.*Distinct recovery candles .*1/s);
 assert.match((await p.ask('fastest recovery')).text,/candle 3.*after 1 closed candle/);
 assert.match((await p.ask('slowest recovery')).text,/candle 2.*after 2 closed candles/);
 p.setNow(121000);
 assert.match((await p.ask('first recovery')).text,/expired/);
});
