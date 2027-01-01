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
test('measure from the matched close and navigate by original candle number',async()=>{
  const p=chart();
  await p.ask('did price close above 13 over ten candles?');
  await p.say('what happened after each match?',/2 of 2 complete.*0 higher, 1 lower, 1 unchanged.*Median close change -2/s);
  await p.say('which match had the biggest drop?',/Candle 2 closed at 14.*Candle 3 closed at 10.*Change -4/s);
  await p.say('previous match outcome',/Candle 1 closed at 14.*Following range 13 to 15/s);
  await p.say('explain outcome for candle 8',/kept your selection/);
  await p.say('next outcome',/Outcome 2 of 2/);
  await p.say('what about two bars later?',/2 lower.*Median close change -4/s);
  await p.say('remove overlaps',/1 of 2 complete.*Overlapping windows.*1/s);
  await p.say('include overlapping outcomes',/2 of 2 complete/);
  assert.equal(p.layers.length,0);
});
test('use the saved zone window and reject time gaps',async()=>{
  const p=chart();
  for(const b of p.bars.slice(-9))b.time+=3600;
  await p.ask('check the zone 12 to 14 over ten candles');
  await p.say('what happened one candle after each zone match?',/1 of 2 complete.*Time gaps/s);
  await p.say('show excluded outcomes',/Time gaps.*candles 2/s);
  await p.say('try two candles later',/0 of 2 complete/);
  p.bars.at(-2).low--;
  await p.say('first outcome',/saved candles changed/);
});
test('correction groups and horizon exclusions never use a forming bar',async()=>{
  const p=chart();
  await p.ask('did price close above 13 over ten candles?');
  await p.ask('no, I meant below');
  await p.say('what happened three bars after each added match?',/5 of 8 complete.*5 unchanged/s);
  await p.say('show excluded outcomes',/candles 8, 9, 10/);
  await p.say('what happened after lost matches?',/2 of 2 complete.*1 lower/s);
  await p.say('what happened after shared matches?',/No matching candles/);
});
test('saved requests expire or change when the outcome selection moves',async()=>{
  const p=chart();
  await p.ask('did price close above 13 over ten candles?');
  await p.ask('what happened after each match?');
  const old=tasks.planContext('first outcome',p.env);
  await p.say('last outcome',/Outcome 2 of 2/);
  assert.equal((await tasks.run(old,p.env)).ok,false);
  p.setNow(121001);
  await p.say('first outcome',/expired/);
});
