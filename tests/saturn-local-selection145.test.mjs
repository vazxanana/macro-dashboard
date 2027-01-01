import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function preview(){
  const p=historyPage();
  await p.ask('show a trade oppurtunity');
  for(const low of [7,9,8,3,7]){
    const b=p.bars.at(-1);
    Object.assign(b,{open:9,low,close:low===3?4:10});
    p.bars.push({time:b.time+3600,open:10,high:11,low:9,close:10});
  }
  p.say=async(q,re)=>assert.match((await p.ask(q)).text,re,q);
  await p.say('what changed since the scan',/Candle 5 of 5/);
  await p.say('first complete retest on demand',/Candle 1 of 5/);
  await p.say('mark all matches',/candles 1, 3/);
  return p;
}
test('separate failed checks from a manual exclusion and a retired band',async()=>{
  const p=await preview();
  await p.say('why candle one?',/included.*4 of 4 passed/s);
  await p.say('why did you skip candle 2?',/outside the preview.*touch.*missed the zone/s);
  await p.say('why not candle 5?',/invalidated on candle 4/);
  await p.say('remove candle three',/Removed 3/);
  await p.say('why these candles?',/other matches.*use all retests/);
  await p.say('why was candle 3 excluded?',/matches.*outside the chosen subset/);
  await p.say('use all retests',/candles 1, 3/);
  assert.equal(p.layers.length,0);
});
test('scope a filter to the chosen candles or reselect from the whole scan',async()=>{
  const p=await preview();
  await p.say('keep only demand near misses',/No near miss.*in this selection/);
  await p.say('i meant demand near misses',/candles 2 • demand near miss/);
  await p.say('undo preview edit',/candles 1, 3/);
  await p.say('include candle 2',/manual selection/);
  await p.say('why candle 2',/selection is manual/);
  await p.say('filter the preview to demand missed touches',/candles 2 • demand missed touch/);
});
test('the chat setup route binds cancellation and treats approval questions as readbacks',async()=>{
  const p=await preview();
  const route=q=>tasks.chartRequest(q,p.env).setup();
  const stale=route('cancel preview');
  await p.say('remove candle 3',/Removed 3/);
  assert.match((await tasks.run(stale,p.env)).text,/preview changed/);
  assert.match((await tasks.run(route('approve drawing?'),p.env)).text,/seconds left/);
  assert.equal(p.layers.length,0);
  assert.match((await tasks.run(route('cancel preview'),p.env)).text,/Cancelled/);
  await p.say('box that candle',/Preview.*candles 1 /s);
});
test('an unsuccessful edit can be corrected through the same chat route',async()=>{
  const p=await preview();
  const chat=q=>tasks.run(tasks.chartRequest(q,p.env).setup(),p.env);
  await chat('remove candle 5');
  assert.match((await chat('approve drawing')).text,/last edit failed/);
  assert.match((await chat('keep previous preview')).text,/candles 1, 3/);
  await chat('approve drawing');
  assert.equal(p.layers.length,1);
});
