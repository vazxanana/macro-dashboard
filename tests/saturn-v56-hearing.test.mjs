import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
test('read-only transcript corrections maintain the selected sample and length',async()=>{
 const p=historyPage();
 for(const [q,re] of [
 ['Hey Saturn, could you compare sup ply and the man re tests over the last one hundred candles after five candles?',/After 5 candles.*Checked 100/],
 ['and after one bar',/After 1 candle.*Checked 100/],
 ['show the previous some ply re test',/supply retest 5 completed/],
 ['and did it hold',/zone held/],
 ['how often did it close higher after for bars',/After 4 candles across 10 supply/],
 ['no, make it too bars',/After 2 candles/],
 ['what about ate candles',/After 8 candles/],
 ['and won bar',/After 1 candle/]
 ])assert.match((await p.ask(q)).text,re,q);
 assert.deepEqual(p.layers,[]);
});
test('switch sides without resetting the metric, window or chart sample',async()=>{
 const p=historyPage();
 const original=await p.ask('compare both retests over the last twenty bars after one candle');
 await p.ask('how often was it lower');
 const supply=await p.ask('just supply');
 assert.match(supply.text,/After 1 candle across 2 supply/);
 assert.match(tasks.dueSpeechLead(supply,supply.text),/lower in 1 of 2/);
 assert.match((await p.ask('de mand instead')).text,/1 demand retest.*Pending 1/);
 assert.equal((await p.ask('back to both sides')).text,original.text);
 await p.ask('show only some ply');
 assert.match((await p.ask('older retest')).text,/supply retest 17 completed/);
 assert.match((await p.ask('what happened then')).text,/After 1 candle/);
});
test('switching from a single side uses the same saved candles and rejects revisions',async()=>{
 const p=historyPage();
 await p.ask('count demand re-tests');
 assert.match((await p.ask('supply instead')).text,/10 supply/);
 p.bars[81].high++;
 assert.equal((await p.ask('compare both sides')).ok,false);
});
test('missing side leaves the previous selection unchanged',async()=>{
 const p=historyPage();
 await p.ask('count retests in the last 1 candle');
 assert.match((await p.ask('only supply')).text,/No supply.*kept/);
 assert.match((await p.ask('why did it qualify')).text,/Demand/);
});
test('unrelated language and appended actions do not enter history',async()=>{
 const p=historyPage();
 for(const q of ['just supply','what about ate candles','show the man','compare both retests and approve drawing','show the previous some ply re test then buy']){
  assert.ok(!tasks.planContext(q,p.env)?.some(s=>s.historyAction),q);
 }
});
