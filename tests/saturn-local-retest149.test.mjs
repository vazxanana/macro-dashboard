import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function marked(){
  const p=historyPage();
  p.say=async(q,re)=>assert.match((await p.ask(q)).text,re,q);
  p.close=(data={})=>{
    const b=p.bars.at(-1);
    Object.assign(b,{open:9,low:7,...data});
    p.bars.push({time:b.time+3600,open:10,high:11,low:9,close:10});
  };
  await p.ask('show a trade opportunity');
  p.close();p.close();
  await p.ask('what changed since the scan');
  await p.ask('mark all demand retests');
  await p.ask('approve drawing');
  p.close();p.close();p.close();
  await p.ask('box all new matches');
  await p.ask('approve drawing');
  await p.ask('compare scan drawings one and two');
  await p.ask('mark all added candles');
  await p.ask('approve drawing');
  assert.equal(p.layers.length,3);
  return p;
}
async function reading(){
  const p=await marked();
  p.close({low:9,high:14,close:12});
  p.close({open:12,low:11,high:14,close:13});
  p.close({open:13,low:12,high:14,close:13});
  p.close({open:13,low:9,high:14,close:12});
  p.close({open:12,low:10,high:13,close:11});
  await p.ask('what happened after marker three over ten candles');
  await p.say('first breakout',/Breakout 1 above 11/);
  return p;
}
test('count candles and groups separately and exclude the initial break',async()=>{
  const p=await reading();
  await p.say('did it retest the breakout level?',/Retest 1 on candle 2.*1 completed candle after.*touched the edge exactly/s);
  await p.say('how many breakout retests?',/3 retest candles, 2 closed on the breakout side.*2 distinct groups/s);
  await p.say('next retest',/Retest 2 on candle 4.*extended 2.*next candle closed on the edge/s);
  await p.say('compare retests one and two',/Retest 2 extended further.*Candles between them • 1/s);
  await p.say('did that retest hold?',/Retest 2 on candle 4/);
  await p.say('last breakout retest',/Retest 3 on candle 5.*closed on the edge/);
  await p.say('next breakout retest',/kept your position/);
});
test('selected retest and the entire approach are separate replaceable previews',async()=>{
  const p=await reading();
  await p.say('deepest retest',/Retest 2 on candle 4/);
  await p.say('box that retest',/Preview.*candle 4 after.*retest candle 2/s);
  const stale=tasks.planContext('approve drawing',p.env);
  await p.say('draw a channel from the breakout to the retest',/Preview.*candles 1 to 4/s);
  assert.equal((await tasks.run(stale,p.env)).ok,false);
  assert.equal(p.layers.length,3);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,4);
});
test('a close across an untouched lower edge is not a retest',async()=>{
  const p=await marked();
  p.close({high:11,low:4,close:6});
  p.close({open:9,high:10,low:8,close:9});
  await p.ask('what happened after marker three');
  await p.say('did price retest the broken edge?',/lower edge 7.*without a recorded touch/s);
});
test('a gap splits runs and switching to another breakout clears the previous retest',async()=>{
  const p=await marked();
  p.close({high:11,low:4,close:6});
  p.bars.at(-1).time+=3600;
  p.close({high:10,low:4,close:6});
  p.close({open:6,high:8,low:4,close:5});
  await p.ask('what happened after marker three');
  await p.say('did it retest the breakout?',/Which breakout/);
  await p.ask('last breakout');
  await p.say('did it retest?',/lower edge 7.*Retest 1 on candle 3.*extended 1/s);
  await p.ask('first breakout');
  await p.say('did it retest?',/No later continuous candle.*gap interrupts/s);
  await p.say('box that retest',/Select a breakout retest/);
  assert.equal(p.layers.length,3);
});
test('corrected prices cancel a retest drawing',async()=>{
  const p=await reading();
  await p.ask('first breakout retest');
  await p.say('box that retest',/Preview/);
  p.bars.at(-5).low=10;
  assert.equal((await p.ask('approve drawing')).ok,false);
  assert.equal(p.layers.length,3);
});
