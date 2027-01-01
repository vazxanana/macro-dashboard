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
test('scan a plain chart, explain the fixed baseline, inspect a retest, and preview without comparison overlays',async()=>{
  const p=chart();
  await p.say('scan for breakouts',/20-candle range 8 to 13.*1 observed breakout run.*2 outside closes/s);
  await p.say('which candles set that range?',/High 13 first.*Low 8 first.*strictly outside/s);
  await p.say('first breakout',/Breakout 1 above 13/);
  await p.say('did it retest?',/Retest 1 on candle 2.*touched the edge exactly/s);
  await p.say('draw a channel from the breakout to the retest',/Preview.*candles 1 to 2/s);
  await p.say('use the highs instead',/Preview.*candles 1 to 2/s);
  assert.equal(p.layers.length,0);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,1);
});
test('one request previews the latest break and a changed preceding candle blocks approval',async()=>{
  const p=chart();
  await p.say('box the latest breakout',/Preview.*20-candle range 8 to 13.*breakout 1/s);
  p.bars.at(-25).high=14;
  assert.equal((await p.ask('approve drawing')).ok,false);
  assert.equal(p.layers.length,0);
});
test('refresh explicitly rolls the window and a stale selection cannot replace it',async()=>{
  const p=chart();
  await p.ask('show me the latest breakout');
  const old=tasks.planContext('box that breakout',p.env);
  p.bars.push({time:p.bars.at(-1).time+3600,open:600,high:601,low:599,close:600});
  await p.say('last breakout',/above 13/);
  await p.say('refresh the breakout scan',/20-candle range 8 to 14.*above 14/s);
  assert.equal((await tasks.run(old,p.env)).ok,false);
});
test('custom windows exclude future bars and respect the active panel and deadline',async()=>{
  const p=chart();
  await p.say('check for breakouts over the last ten candles against the previous five bars',/5-candle range 9 to 11/);
  p.state.activeChart=2;
  await p.say('longest breakout',/chart changed/);
  p.state.activeChart=1;
  p.setNow(121000);
  await p.say('longest breakout',/expired/);
});
test('no fabricated break if only forming prices extend beyond the range',async()=>{
  const p=chart();
  await p.say('scan for breakouts over the last five candles against the previous ten candles',/No completed candle closed outside/);
  await p.say('scan for breakouts over the last 101 bars',/1 to 100/);
  await p.say('scan for breakouts over the last 100 bars against the previous 200 candles',/need 300/);
  assert.equal(p.layers.length,0);
});
