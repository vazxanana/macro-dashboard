import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const scan='compare both retests over the last twenty candles after one candle';
const save='remember this comparison',run='run my saved comparison';
const spoken=r=>tasks.dueSpeechLead(r,r.text);
async function ok(p,q){
 const result=await p.ask(q);
 assert.equal(result.ok,true,q+' — '+result.text);
 return result;
}

test('The saved comparison keeps a 20-candle sample and one-candle horizon beyond the original review',async()=>{
 const p=historyPage();
 await ok(p,scan);
 await ok(p,save);
 await ok(p,'compare both retests over the last fifty candles after five candles');
 p.setNow(121000);
 const replay=await ok(p,run);
 assert.match(replay.text,/After 1 candle.*Demand.*Pending 1.*Supply.*Checked 20 completed candles.*Windows may overlap/i);
 assert.deepEqual(p.layers,[]);
});

test('Rerunning uses fresh completed candles and the saved side and spoken metric',async()=>{
 const p=historyPage();
 await ok(p,scan);
 await ok(p,'how often was it lower');
 const prior=await ok(p,'just supply');
 assert.match(spoken(prior),/lower in 1 of 2/i);
 await ok(p,save);
 p.setNow(61000);
 // The candle immediately after the last supply retest now closes below it.
 p.bars[195].close=9;
 const replay=await ok(p,run);
 assert.match(replay.text,/After 1 candle across 2 supply retests.*lower 2, unchanged 0/i);
 assert.match(spoken(replay),/supply.*lower in 2 of 2/i);
 assert.doesNotMatch(replay.text,/demand/i);
 assert.deepEqual(p.layers,[]);
});

test('The saved overlap rule excludes real intersections even after changing the active comparison',async()=>{
 const p=historyPage();
 await ok(p,'compare both retests over the last one hundred candles after thirteen candles');
 await ok(p,'how often was it lower');
 await ok(p,'just supply');
 const prior=await ok(p,'exclude overlaps');
 assert.match(prior.text,/Excluded 4 overlapping windows/i);
 await ok(p,save);
 await ok(p,scan);
 p.setNow(31000);
 const replay=await ok(p,run);
 assert.match(replay.text,/After 13 candles across 5 supply retests.*Pending 1.*Excluded 4 overlapping windows/i);
 assert.match(spoken(replay),/lower in 5 of 5.*overlaps excluded/i);
 assert.deepEqual(p.layers,[]);
});
