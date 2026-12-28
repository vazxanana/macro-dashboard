import tasks from '../assets/pet-tasks.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

const request='which side had stronger retests';
async function expected(p){
 // Each match comes from a standalone review ending at that candle.
 const hits=await p.expected(100);
 return ['supply','demand'].map(side=>{
  const rows=hits.filter(hit=>hit.side===side);
  const moves=[];
  for(const {index} of rows){
   const after=p.bars.slice(0,-1).slice(index+1,index+6);
   if(after.length<5)continue;
   const start=p.bars[index].close;
   moves.push(Math.max(0,...after.map(bar=>side==='supply'?start-bar.low:bar.high-start)));
  }
  assert.ok(moves.length>1);
  moves.sort((a,b)=>a-b);
  const middle=Math.floor(moves.length/2);
  const median=moves.length%2?moves[middle]:(moves[middle-1]+moves[middle])/2;
  return {side,complete:moves.length,pending:rows.length-moves.length,median};
 });
}
async function check(p,stats){
 const before=structuredClone(p.bars);
 const answer=await p.ask(request);
 assert.equal(answer.ok,true,answer.text);
 for(const {side,complete,pending,median} of stats){
  const found=answer.text.match(new RegExp(side+': (\\d+) complete, (\\d+) pending, median ([0-9]+(?:\\.[0-9]+)?)','i'));
  assert.ok(found,answer.text);
  assert.deepEqual(found.slice(1).map(Number),[complete,pending,median],answer.text);
 }
 assert.deepEqual(p.bars,before);
 assert.equal(p.layers.length,0);
 return answer.text;
}
test('strength uses the next five closed candles for every qualifying retest, including overlapping windows',async()=>{
 const p=historyPage();
 const stats=await expected(p);
 assert.ok(stats.some(x=>x.pending));
 await check(p,stats);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('extreme changes inside the forming candle cannot change retest strength or complete a pending result',async()=>{
 const p=historyPage();
 p.bars.splice(-2,1);
 const stats=await expected(p);
 const before=await check(p,stats);
 Object.assign(p.bars.at(-1),{high:100000,low:0.01,close:99999});
 assert.equal(await check(p,stats),before);
});
test('strength medians use price units after a change of scale',async()=>{
 const p=historyPage();
 for(const bar of p.bars)for(const field of ['open','high','low','close'])bar[field]*=2.5;
 await check(p,await expected(p));
});
test('strength separates overlap sensitivity from hold rates and closing moves',async()=>{
 const p=historyPage();
 assert.match((await p.ask(request)).text,/Supply had the higher median/);
 const split=await p.ask('exclude overlaps');
 assert.match(split.text,/Demand had the higher median.*Supply: 6 complete.*median 3 price.*Demand: 8 complete.*median 3.5 price.*Excluded 5/);
 assert.match((await p.ask('compare holds instead')).text,/tied on hold rate.*6 held.*8 held/);
 assert.match((await p.ask('compare closes instead')).text,/tied on median directional closing move/);
 assert.match((await p.ask('what about ten bars')).text,/Supply had the higher.*median 1 price.*median 0.5 price/);
 assert.match((await p.ask('how did you measure that')).text,/final close.*10 completed candles.*earliest/);
 assert.match((await p.ask('include overlaps')).text,/Windows may overlap/);
 assert.match((await p.ask('compare moves instead')).text,/favorable move/);
 assert.equal(p.layers.length,0);
});
test('repeating a question resets edits and rescans when data or sample changes',async()=>{
 const p=historyPage();
 const first=await p.ask(request);
 await p.ask('exclude overlaps');
 assert.equal((await p.ask(request)).text,first.text);
 p.bars[114].open=10;
 const fresh=historyPage();
 fresh.bars[114].open=10;
 const updated=await p.ask(request);
 assert.notEqual(updated.text,first.text);
 assert.equal(updated.text,(await fresh.ask(request)).text);
 const small=await p.ask(request+' over the last 10 candles after 6 bars');
 assert.match(small.text,/need completed retests on both sides.*Checked 10 completed candles.*6 completed candles/i);
 assert.match((await p.ask(request+' after 51 candles')).text,/1 to 50/);
});
test('a queued strength edit cannot change a different review',async()=>{
 const p=historyPage();
 await p.ask(request);
 const stale=tasks.planContext('exclude overlaps',p.env);
 await p.ask(request);
 assert.equal((await tasks.run(stale,p.env)).ok,false);
 assert.match((await p.ask('compare holds instead')).text,/Windows may overlap/);
});
