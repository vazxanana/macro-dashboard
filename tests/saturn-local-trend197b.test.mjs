import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function edited(gap=false){
 const p=historyPage();
 for(const [i,[close,low,high]] of [[10,9,11],[10.5,10,11],[11.5,11.4,11.8],[12.1,11.5,12.5],[10,9.5,10.5],[10,9.5,10.5],[10,9,14]].entries()){
  Object.assign(p.bars.at(-8+i),{open:close,close,high,low});
 }
 if(gap)for(const b of p.bars.slice(-6))b.time+=3600;
 p.bars.at(-1).high=999;
 p.ok=async q=>{const result=await p.ask(q);assert.ok(result.ok,q+' • '+result.text);return result.text;};
 await p.ok('draw a trend line from close 7 candles ago to close 1 candle ago');
 await p.ok('move point two to high 1 candle ago');
 return p;
}
test('compare on the same interior candles and separate touches from closing changes',async()=>{
 const p=await edited();
 assert.match(await p.ok('what changed when I moved that trend line?'),/5 shared interior candles.*1 added touch, 2 lost touches, 3 changed close positions, 2 changed crossings/s);
 assert.match(await p.ok('show added touches'),/1 match.*close 12.1.*no contact.*wick only/s);
 assert.match(await p.ok('show lost touches'),/2 matches.*line 10, close on.*close below/s);
 assert.match(await p.ok('show changed crossings'),/none → upward/);
 assert.match(await p.ok('next changed candle'),/none → downward/);
 assert.match(await p.ok('show changed wick touches'),/1 match/);
 assert.match(await p.ok('what changed 4 candles ago?'),/close 12.1/);
 assert.match((await p.ask('what changed 1 candle ago?')).text,/anchor/);
 assert.match((await p.ask('what changed 0 candles ago?')).text,/forming candle/);
 assert.doesNotMatch(await p.ok('show shared trend candles'),/999/);
 assert.deepEqual(p.layers,[]);
});
test('preserve the filter after an invalid choice and refuse stale references',async()=>{
 const p=await edited();await p.ok('compare trend edits');
 await p.ok('show changed touches');
 const delayed=tasks.planContext('next changed candle',p.env);
 assert.match(await p.ok('show changed candle 2'),/Candle 2 of 3/);
 assert.equal((await tasks.run(delayed,p.env)).ok,false);
 assert.equal((await p.ask('show changed candle 4')).ok,false);
 assert.match(await p.ok('current changed candle'),/Candle 2 of 3/);
 assert.match(await p.ok('previous changed candle'),/Candle 1 of 3/);
 p.cx.series.priceToCoordinate=Math.log;p.cx.series.coordinateToPrice=Math.exp;
 assert.equal((await p.ask('next changed candle')).ok,false);
});
test('compare prior, original and redo geometry without consuming undo history',async()=>{
 const p=await edited();
 await p.ok('move point one to close 6 candles ago');
 assert.match(await p.ok('compare trend edits'),/previous → current.*4 shared.*1 only in the baseline/s);
 assert.match(await p.ok('compare trend with original'),/original → current.*4 shared/);
 await p.ok('undo edit');
 assert.match(await p.ok('compare trend with redo'),/redo → current.*4 shared.*1 only in the current/s);
 await p.ok('redo edit');
 await p.ok('approve drawing');assert.equal(p.layers.length,1);
});
test('skip gaps and retain the original deadline even while reading comparisons',async()=>{
 const p=await edited(true);p.setNow(29000);
 assert.match(await p.ok('compare trend edits'),/1 changed crossing across 3 eligible pairs/);
 assert.match(await p.ok('which candles were excluded?'),/3 valid pairs, 1 interval gap/);
 assert.match(await p.ok('show largest line shift'),/Absolute line shift 3.333/);
 p.setNow(31000);assert.equal((await p.ask('current changed candle')).ok,false);
 assert.deepEqual(p.layers,[]);
});
