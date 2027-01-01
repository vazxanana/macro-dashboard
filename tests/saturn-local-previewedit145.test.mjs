import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function preview(q='box candles 1 to 4'){
  const p=historyPage();
  await p.ask('show a trade oppurtunity');
  for(const low of [7,9,7,8,9,7]){
    const b=p.bars.at(-1);
    Object.assign(b,{open:9,low,high:low===8?11.5:11});
    p.bars.push({time:b.time+3600,open:10,high:11,low:9,close:10});
  }
  p.say=async(s,re)=>assert.match((await p.ask(s)).text,re,s);
  await p.say('what changed since the opportunity scan',/Candle 6 of 6/);
  await p.say(q,/Preview/);
  return p;
}
test('change style, compare edits and undo without attaching anything',async()=>{
  const p=await preview();
  await p.say('keep only the endpoints',/candles 1, 4 .*Removed 2, 3/s);
  await p.say('use a body box instead',/Changed box to body box/);
  await p.say('compare the last two previews',/Changed box to body box/);
  await p.say('undo preview edit',/Changed body box to box/);
  await p.say('redo preview edit',/Changed box to body box/);
  assert.equal(p.layers.length,0);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,1);
});
test('manual additions lose the search label until undo',async()=>{
  const p=await preview('mark all demand retests');
  await p.say('include the candles between',/candles 1, 2, 3, 4, 5, 6.*manual selection/s);
  await p.say('undo preview edit',/demand full retest only/);
  await p.say('remove candles one and three',/candles 4, 6 .*demand full retest only/s);
  await p.say('redo preview edit',/No preview edit to redo/);
  await p.say('add candle two',/manual selection/);
});
test('moving a sparse span keeps holes, rejects invalid corrections and protects newer drafts',async()=>{
  const p=await preview();
  const queued=tasks.setupReviewTurn('switch to a channel',p.env);
  await p.say('exclude candle 2',/candles 1, 3, 4/);
  assert.match((await tasks.run(queued,p.env)).text,/pending drawing changed/);
  await p.say('shift it forward by two bars',/candles 3, 5, 6/);
  await p.say('start at candle 2',/candles 2, 3, 5, 6/);
  await p.say('end on candle 5',/candles 2, 3, 5 •/);
  await p.say('remove candle 4',/Previous preview unchanged/);
  await p.say('keep only candles 2 and 5',/candles 2, 5 •/);
  await p.say('shift it back by 2 candles',/Previous preview unchanged/);
  await p.say('review the preview',/candles 2, 5 •/);
});
test('a readback does not renew approval or resurrect a stale selection',async()=>{
  const p=await preview();
  await p.say('switch to a fib',/Changed box to fib/);
  await p.say('reverse the fib',/Changed fib to reverse fib/);
  p.setNow(30999);
  await p.say('review the drawing preview',/1 seconds? left/);
  p.setNow(31000);
  await p.say('undo preview edit',/expired/);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,0);
});
test('a geometry error leaves the last usable draft available',async()=>{
  const p=await preview('box candles 1 to 1');
  await p.say('use a high line',/Previous preview unchanged/);
  await p.say('add candle 2',/candles 1, 2/);
  await p.say('use a high line',/Changed box to high line/);
  p.bars.at(-2).high=15;
  await p.say('review the preview',/recorded candles changed/);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,0);
});
test('approval only applies to the exact displayed version',async()=>{
  const p=await preview();
  const approve=tasks.planContext('approve drawing',p.env);
  await p.say('remove candle 2',/Removed 2/);
  assert.match((await tasks.run(approve,p.env)).text,/comparison preview changed/);
  assert.equal(p.layers.length,0);
  await p.say('remove candle 2',/Previous preview unchanged/);
  await p.say('approve drawing',/last edit failed/);
  await p.say('keep previous preview',/candles 1, 3, 4/);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,1);
});
