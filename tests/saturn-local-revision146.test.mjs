import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function approved(){
  const p=historyPage();
  p.close=(low=7)=>{
    const b=p.bars.at(-1);
    Object.assign(b,{open:9,low});
    p.bars.push({time:b.time+3600,open:10,high:11,low:9,close:10});
  };
  p.say=async(q,re)=>assert.match((await p.ask(q)).text,re,q);
  await p.ask('show a trade oppurtunity');
  p.close();p.close(9);p.close(8);
  await p.say('what changed since the scan',/Candle 3 of 3/);
  await p.say('mark all demand retests',/candles 1, 3/);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,1);
  p.original=p.layers[0];
  return p;
}
test('replacing an approved scan drawing requires approval and can be undone',async()=>{
  const p=await approved();
  await p.say('change the approved drawing to a box',/candles 1, 3.*Approval replaces drawing 1/s);
  assert.deepEqual(p.layers,[p.original]);
  await p.say('use a body box',/Changed box to body box/);
  await p.say('approve drawing?',/seconds left/);
  assert.deepEqual(p.layers,[p.original]);
  await p.say('approve drawing',/Updated the approved scan drawing/);
  assert.equal(p.layers.length,1);
  assert.notEqual(p.layers[0],p.original);
  await p.say('undo Saturn drawing',/Restored scan drawing 1/);
  assert.deepEqual(p.layers,[p.original]);
  await p.say('why those candles?',/Approved candles 1, 3/);
});
test('cancel or stale history leaves the approved layer in place',async()=>{
  const p=await approved();
  await p.say('remove candle one from the approved drawing',/candles 3 .*Approval replaces/s);
  await p.say('cancel preview',/Cancelled/);
  await p.say('add candle two to the approved drawing',/manual selection/);
  p.close();
  await p.ask('approve drawing');
  assert.deepEqual(p.layers,[p.original]);
});
test('bad range retains the previous draft but approval needs explicit recovery',async()=>{
  const p=await approved();
  p.close();p.close();p.close();
  await p.say('mark all new matches',/candles 4, 5, 6/);
  const queued=tasks.planContext('approve drawing',p.env);
  await p.say('box new matches 3 to 2',/Previous preview unchanged/);
  assert.equal((await tasks.run(queued,p.env)).ok,false);
  await p.say('approve drawing',/last edit failed/);
  await p.say('keep previous preview',/candles 4, 5, 6/);
  await p.say('draw a channel through the first new match',/Previous preview unchanged/);
  assert.deepEqual(p.layers,[p.original]);
});
test('multi-selection removes stale singular references and permits undo',async()=>{
  const p=await approved();
  p.close();p.close();p.close();
  await p.say('mark the first new match',/candles 4 •/);
  await p.say('box the last two new matches',/candles 5, 6/);
  await p.say('mark that match',/Select a match first/);
  await p.say('undo preview edit',/candles 4 •/);
  await p.say('box that match',/candles 4 •/);
  assert.deepEqual(p.layers,[p.original]);
});
test('a pending preview can still be read near the end of a comparison',async()=>{
  const p=await approved();
  p.close();
  p.setNow(120000);
  await p.say('box the first new match',/Preview/);
  p.setNow(122000);
  await p.say('review the preview',/28 seconds left/);
  p.setNow(150000);
  await p.ask('approve drawing');
  assert.deepEqual(p.layers,[p.original]);
});
