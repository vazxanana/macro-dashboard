import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
async function session(gap=false){
 const p=historyPage();
 // The first segment climbs one price unit at each bar position.
 const offsets=[[0,0],[-2,-2],[-1,-1],[1,1],[2,2],[1,1],[2,2],[0,0],[-2,-2],[0,0]];
 offsets.forEach(([open,close],i)=>{
  const b=p.bars.at(i-11),line=10+i;
  Object.assign(b,{open:line+open,close:line+close,low:line+close-1,high:line+close+1});
 });
 if(gap)for(const bar of p.bars.slice(-8))bar.time+=3600;
 p.bars.at(-1).high=999;
 p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;};
 await p.ok('draw a trend line from close 10 candles ago to close 3 candles ago to close 1 candle ago');
 return p;
}
test('separate grouped visits from crossings and wick-only touches',async()=>{
 const p=await session();
 assert.match(await p.ok('show reactions on segment 1'),/6 interior candles.*2 visits, 3 wick-only touches, 1 strict close crossing/);
 assert.match(await p.ok('show first visit'),/2 touching candles.*changed sides/);
 assert.match(await p.ok('what happened before that visit'),/close 9, line 11.*below/);
 assert.match(await p.ok('what happened after that visit'),/close 16, line 14.*above/);
 assert.match(await p.ok('next visit'),/same side/);
 assert.match(await p.ok('which visit lasted longest'),/Matching visits • 1/);
 assert.match(await p.ok('which visits stayed on the same side'),/Matching visits • 2/);
 assert.match(await p.ok('first close crossing'),/upward/);
 assert.match(await p.ok('last wick touch'),/line 15.*Open 16/);
 assert.deepEqual(p.layers,[]);
});
test('gaps split visits and never manufacture a crossing',async()=>{
 const p=await session(true);
 assert.match(await p.ok('inspect visits on first segment'),/3 visits.*0 strict close crossings, 1 interval gap/);
 assert.match(await p.ok('which visits are uncertain'),/Matching visits • 1, 2/);
 assert.match(await p.ok('show first gap'),/No crossing inferred/);
 assert.match(await p.ok('show first visit'),/uncertain/);
 assert.match(await p.ok('what happened after this visit'),/No adjacent interior candle/);
 assert.match(await p.ok('what about the next segment'),/Segment 2/);
 assert.equal((await p.ask('next visit')).ok,false);
});
test('the series scale maps line values and changed prices invalidate prior event references',async()=>{
 const p=await session();
 p.cx.series.priceToCoordinate=Math.log;
 p.cx.series.coordinateToPrice=Math.exp;
 assert.match(await p.ok('review reactions on segment one'),/Segment 1/);
 p.cx.series.priceToCoordinate=x=>x;
 p.cx.series.coordinateToPrice=x=>x;
 assert.match((await p.ask('first visit')).text,/projected prices changed/);
 await p.ok('review visits on segment one');
 assert.match(await p.ok('first visit'),/line 12/);
});
test('queued follow-ups, forming candles and expired previews remain separate',async()=>{
 const p=await session();await p.ok('review visits on segment 1');
 const late=tasks.planContext('first visit',p.env);
 await p.ok('last visit');
 assert.equal((await tasks.run(late,p.env)).ok,false);
 p.bars.at(-1).high=1001;
 assert.doesNotMatch(await p.ok('current visit'),/999|1001/);
 p.setNow(31000);
 assert.equal((await p.ask('current visit')).ok,false);
 assert.deepEqual(p.layers,[]);
});
