import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

function chart(){
  const p=historyPage();
  for(const b of p.bars.slice(-31))Object.assign(b,{open:10,high:11,low:9,close:10});
  Object.assign(p.bars.at(-25),{high:13,low:8});
  Object.assign(p.bars.at(-11),{high:14,close:14});
  Object.assign(p.bars.at(-10),{open:14,high:15,low:13,close:14});
  Object.assign(p.bars.at(-1),{high:700,close:600});
  p.say=async(q,re)=>assert.match((await p.ask(q)).text,re,q);
  return p;
}
async function scan(){
  const p=chart();
  p.close=(value,options={})=>{
    const b=p.bars.at(-1);
    Object.assign(b,{open:value,high:value+1,low:value-1,close:value,...options});
    p.bars.push({time:b.time+3600,open:10,high:11,low:9,close:10});
  };
  await p.say('scan for breakouts',/20-candle range 8 to 13/);
  return p;
}
test('apply the original edges, distinguish continuation from a new break and compare the original scan',async()=>{
  const p=await scan();
  await p.say('what changed since you checked?',/No new completed/);
  p.close(14);
  await p.say('any new breakouts?',/1 new breakout run.*Original levels 8 to 13.*Breakout 2 above/s);
  p.close(15,{low:13});
  p.close(13);
  await p.say('check those levels again',/2 new completed candles, 0 new breakout runs.*1 additional outside close,.*closed back/s);
  await p.say('first new retest',/Breakout 2, retest 1 closed above/);
  await p.say('next new retest',/retest 2 closed on the edge/);
  await p.say('compare with the original breakout scan',/3 new completed candles, 1 new breakout run/);
  await p.say('refresh the breakout scan',/10 of 10/);
});
test('retain independent cursors, freeze new bars until asked and draw only the update',async()=>{
  const p=await scan();
  p.close(14);p.close(10,{high:14});p.close(7);
  await p.say('what changed since then?',/3 new completed candles, 2 new breakout runs/);
  await p.say('first new breakout',/Breakout 2 closed above/);
  await p.say('first new probe',/Probe above/);
  await p.say('next new breakout',/Breakout 3 closed below/);
  p.close(15);
  await p.say('repeat the last breakout update',/3 new completed candles/);
  await p.say('box the new candles',/candles 11 to 13.*Later candles excluded/s);
  await p.say('what changed since then?',/Approve or cancel/);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,1);
  await p.say('what changed since then?',/1 new completed candle/);
});
test('a gap cuts a continuing run and stale inspections cannot consume new data',async()=>{
  const p=await scan();
  p.close(14);
  await p.ask('any new breakouts?');
  const pending=tasks.planContext('first new candle',p.env);
  p.bars.at(-1).time+=3600;
  p.close(14);
  await p.say('any new breakouts?',/1 new breakout run.*interrupted by a time gap.*after a gap/s);
  assert.equal((await tasks.run(pending,p.env)).ok,false);
  p.bars.at(-3).high++;
  await p.say('first new candle',/saved range or its candles changed/);
});
test('the panel and the original sample must remain valid',async()=>{
  const p=await scan();
  p.close(10);
  p.state.activeChart=2;
  await p.say('did the range hold?',/chart changed/);
  p.state.activeChart=1;
  await p.say('did the range hold?',/All recorded closes stayed/);
  p.bars.at(-26).high++;
  await p.say('what changed since you checked?',/saved range or its candles changed/);
});
