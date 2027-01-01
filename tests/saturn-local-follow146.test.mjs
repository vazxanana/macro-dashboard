import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function afterApproval(first='mark all demand retests'){
  const p=historyPage();
  p.close=(low=7,close=10)=>{
    const b=p.bars.at(-1);
    Object.assign(b,{open:9,low,close});
    p.bars.push({time:b.time+3600,open:10,high:11,low:9,close:10});
  };
  p.say=async(q,re)=>assert.match((await p.ask(q)).text,re,q);
  await p.ask('show a trade oppurtunity');
  p.close();p.close(9);p.close(8);
  await p.say('what changed since the scan',/Candle 3 of 3/);
  await p.say(first,/Preview/);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,1);
  p.close();p.close(9);p.close();p.close(8);
  // Put the high and low on different candles so the Fibonacci order is observable.
  p.bars.at(-2).high=11.5;
  return p;
}
test('a numbered post-approval match is bound to its own preview and leaves the parent intact',async()=>{
  const p=await afterApproval();
  await p.say('any new matches?',/3 new matches/);
  await p.say('mark new match two',/Since approval of drawing 1.*candles 6 •/s);
  await p.say('approve drawing?',/seconds left/);
  assert.equal(p.layers.length,1);
  await p.say('use a body box',/Changed labels to body box/);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,2);
  await p.say('review scan drawing 2',/candles 6 •/);
  await p.say('why candle 1?',/before the original drawing was approved/);
  await p.say('review scan drawing 1',/candles 1, 3/);
});
test('a changed selection clears approval and can be marked by reference',async()=>{
  const p=await afterApproval();
  await p.say('explain the first new match',/New match 1/);
  await p.say('box that candle',/candles 4 •/);
  const old=tasks.planContext('approve drawing',p.env);
  await p.say('next new match',/New match 2.*preview cleared/s);
  assert.equal((await tasks.run(old,p.env)).ok,false);
  await p.say('mark that match',/candles 6 •/);
  await p.ask('cancel preview');
  assert.equal(p.layers.length,1);
});
test('sparse selection retains the original candle numbers across drawing tools',async()=>{
  const p=await afterApproval();
  await p.say('draw a channel through the first two new matches',/candles 4, 6 •/);
  await p.say('draw a fib across new matches 2 to 3',/candles 6, 7 •/);
  await p.say('connect the highs of all new matches',/candles 4, 6, 7 •/);
  await p.say('mark the zones on the last two new matches',/candles 6, 7 .*Original zones for demand/s);
  await p.say('add candle 3',/after the original approval/);
  await p.say('approve drawing',/last edit failed/);
  await p.say('use all demand retests',/candles 4, 6, 7 •/);
  assert.equal(p.layers.length,1);
});
test('refresh is explicit and an invalidation cannot create later matches',async()=>{
  const p=await afterApproval();
  await p.say('any new matches?',/3 new matches/);
  p.close();p.close(3,4);p.close();p.close();
  await p.say('box all new matches',/Later candles are available/);
  await p.say('what changed since then?',/4 new matches.*broken after approval/s);
  await p.say('box all new matches',/candles 4, 6, 7, 8 •/);
  p.bars.at(-2).high=14;
  await p.ask('approve drawing');
  assert.equal(p.layers.length,1);
});
test('a manual selection cannot invent a saved rule',async()=>{
  const p=await afterApproval('box candles 1 to 3');
  await p.say('mark all new matches',/no saved match rule/);
  assert.equal(p.layers.length,1);
});
