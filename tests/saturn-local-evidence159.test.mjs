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
test('approved recovery preserves shared reasons and only follows matching closes',async()=>{
 const p=await approved();
 await p.say('why those candles?',/Approved candles 3.*outcome candles.*1 → 3.*2 → 3/s);
 await p.say('first marked candle',/included.*touch, recovered/s);
 p.append();
 await p.say('what changed since then?',/2-candle window.*missed touch.*0 new matches/s);
 p.append({low:7});
 await p.say('any new matches?',/1 new match for recoveries on demand/);
 await p.say('explain the first new match',/Candle 5.*4 → 5/s);
 await p.say('mark that new match',/Preview.*candles 5 .*4 → 5/s);
 assert.equal(p.layers.length,1);
 await p.ask('approve drawing');
 assert.equal(p.layers.length,2);
 await p.say('why those candles?',/Approved candles 5.*4 → 5/s);
});
test('approval snapshot stays historical as an incomplete miss resolves',async()=>{
 const p=await review();
 await p.say('mark incomplete near misses',/Preview/);
 await p.ask('approve drawing');
 p.append();
 await p.say('what changed since then?',/miss 1 .*still incomplete, 1 more closed candle needed/s);
 p.append({low:7});
 await p.say('what changed since then?',/miss 1 .*incomplete → recovered at candle 3/s);
 await p.say('why those candles?',/original misses.*touch, incomplete/s);
});
test('updates distinguish broken zones, gaps and full windows',async()=>{
 for(const [end,pattern] of [['gap',/incomplete → interrupted/],['broken',/incomplete → invalidated/],['window',/incomplete → unresolved/]]){
  const p=await review();
  await p.ask('mark incomplete near misses');
  await p.ask('approve drawing');
  if(end==='gap')p.append({},7200);
  else p.append();
  p.append(end==='broken'?{low:4,close:4}:{});
  await p.say('what changed since then?',pattern);
 }
});
test('follow-up preview rejects a stale sample and edited source bars',async()=>{
 const p=await approved();
 p.append();p.append({low:7});
 await p.say('any new matches?',/1 new match/);
 p.append();
 await p.say('mark all new matches',/Later candles are available/);
 p.bars.at(-5).high+=1;
 await p.say('why those candles?',/original candles changed/);
 assert.equal(p.layers.length,1);
});
test('ask about the marked misses independently of matching new incomplete starts',async()=>{
 const p=await review();
 await p.ask('mark incomplete near misses');
 await p.ask('approve drawing');
 p.append();p.append({low:7});
 await p.say('did those misses recover?',/miss 1 .*recovered at candle 3.*1 distinct recovery candle.*0 new matches/s);
});
