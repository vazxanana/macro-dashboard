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
test('distinguishes closes, touches and crossings, including the prior close before the sample',async()=>{
  const p=chart();
  await p.ask('scan for breakouts');
  await p.say('did it close above the range high?',/2 of 10 matched.*close above 13.*Candle 1/s);
  await p.say('did it cross above that level?',/1 of 10 matched.*Previous close 10/s);
  await p.say('did it close at 13?',/0 of 10 matched/);
  await p.say('did it touch that price?',/2 of 10 matched/);
  await p.say('next price match',/Match 2 of 2.*Candle 2/);
  await p.say('what happened after that match?',/Candle 3.*change -4/);
  await p.say('next price match',/kept your selection/);
  await p.say('box that match?',/No drawing was queued/);
  await p.say('box that match',/Preview.*candle 2 after/s);
  assert.equal(p.layers.length,0);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,1);
});
test('formatting, replacement levels, exact prices and nearest misses',async()=>{
  const p=chart();
  Object.assign(p.bars.at(-8),{high:27302,close:27301});
  await p.ask('scan for breakouts');
  await p.say('did it close above 27,300.50?',/1 of 10 matched.*27300.5/);
  await p.say('what about 27,301?',/0 of 10 matched/);
  await p.say('which close was closest?',/Nearest close.*27301.*did not match/s);
  await p.say('box that match',/no selected match/);
  await p.say('did it close at 27,30?',/positive price/);
  await p.say('did it close above 0?',/positive price/);
  assert.equal(p.layers.length,0);
});
test('time gaps and forming prices cannot establish crossings',async()=>{
  const p=chart();
  for(const b of p.bars.slice(-11))b.time+=3600;
  await p.ask('scan for breakouts');
  await p.say('did price cross above 13?',/0 of 9 matched.*Skipped 1/s);
  await p.say('did it close above 500?',/0 of 10 matched/);
  await p.say('did it close above 13?',/2 of 10 matched/);
  p.bars.at(-10).low--;
  await p.say('next price match',/saved candles changed/);
});
test('the update scope uses the prior recorded close while excluding subsequent data',async()=>{
  const p=chart();
  await p.ask('scan for breakouts');
  await p.say('did it close above 12 in the new candles?',/First ask/);
  p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600});
  await p.ask('what changed since you checked?');
  await p.say('did it cross above 12 in the new candles?',/1 of 1 matched.*closed at 600\.\nPrevious close 10/);
  await p.say('use the whole scan',/2 of 11 matched/);
  await p.say('only the new candles',/1 of 1 matched/);
  const old=tasks.planContext('box that match',p.env);
  await p.ask('what about 650?');
  assert.equal((await tasks.run(old,p.env)).ok,false);
});
