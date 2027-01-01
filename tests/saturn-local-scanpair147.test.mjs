import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function chart(){
  const p=historyPage();
  p.close=(low=7)=>{
    const b=p.bars.at(-1);
    Object.assign(b,{open:9,low,close:10});
    p.bars.push({time:b.time+3600,open:10,high:11,low:9,close:10});
  };
  p.say=async(q,re)=>assert.match((await p.ask(q)).text,re,q);
  await p.ask('show a trade oppurtunity');
  p.close();p.close(9);p.close(8);
  await p.say('what changed since the scan',/Candle 3 of 3/);
  await p.say('mark all demand retests',/candles 1, 3/);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,1);
  return p;
}
async function second(count=2){
  const p=await chart();
  for(let i=0;i<count;i++)p.close();
  await p.say('box all new matches',/Preview/);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,2);
  return p;
}

test('compare two visible selections, inspect both sources and switch focus',async()=>{
  const p=await second(3),layers=p.layers.slice();
  await p.say('compare scan drawings one and two',/0 shared, 3 added and 2 removed/);
  await p.say('show removed candles',/#1 → —.*#3 → —/s);
  await p.say('next comparison candle',/Drawing 1.*Candle 1 is included.*Drawing 2.*before the original drawing was approved/s);
  await p.say('compare the original zones',/demand 5 to 8.*Same boundaries/s);
  await p.say('reverse the drawing comparison',/0 shared, 2 added and 3 removed/);
  await p.say('open the second drawing',/Drawing 1/);
  await p.say('first marked candle',/Candle 1 is included/);
  assert.deepEqual(p.layers,layers);
});
test('an approved revision is compared to its retained predecessor without restoring it',async()=>{
  const p=await chart();
  await p.say('add candle two to the approved drawing',/Approval replaces/);
  await p.say('approve drawing',/Updated the approved scan drawing/);
  await p.say('compare drawing versions',/2 shared, 1 added and 0 removed/);
  await p.say('first added candle',/Previous version.*outside the drawing.*Drawing 1.*Candle 2 is included/s);
  await p.say('open the first drawing',/historical version/);
  assert.equal(p.layers.length,1);
});
test('page and ordinal navigation preserve the comparison when a request is out of bounds',async()=>{
  const p=await second(8);
  await p.say('compare the last two scan drawings',/8 added/);
  await p.say('show added candles',/Page 1 of 2/);
  await p.say('next comparison page',/Page 2 of 2.*7\..*8\./s);
  await p.say('next comparison page',/kept your place/);
  await p.say('next comparison candle',/Candle 7 of 8/);
  await p.say('previous comparison candle',/Candle 6 of 8/);
  await p.say('show shared candles',/No shared candles/);
  await p.say('next comparison candle',/Candle 7 of 8/);
});
test('queued followups cannot use a changed pair or revised chart history',async()=>{
  const p=await second();
  await p.say('compare scan drawings 1 and 1',/two different/);
  await p.say('compare scan drawings 1 vs 2',/2 added/);
  const queued=tasks.setupReviewTurn('first different candle',p.env);
  await p.say('show added candles',/Page 1/);
  assert.match((await tasks.run(queued,p.env)).text,/changed or expired/);
  p.bars.at(-2).low=6;
  await p.say('next comparison candle',/recorded candles for drawing 2 changed/);
  p.setNow(121000);
  await p.say('repeat the drawing comparison',/expired/);
});
test('reused numbers on another panel cannot redirect the question',async()=>{
  const p=await second();
  await p.say('compare scan drawings 1 and 2',/2 removed/);
  p.state.activeChart=2;
  await p.say('first added candle',/source drawing changed/);
});
test('equal candle numbers from different scans are compared by time',async()=>{
  const p=await chart();
  await p.ask('show a trade oppurtunity');
  p.close();p.close();
  await p.say('what changed since the scan',/Candle 2 of 2/);
  await p.say('box candles 1 to 2',/Preview/);
  await p.ask('approve drawing');
  await p.say('compare scan drawings one and two',/0 shared, 2 added and 2 removed.*Different scan times/s);
  await p.say('first removed candle',/Drawing 2.*Outside this drawing/s);
});
