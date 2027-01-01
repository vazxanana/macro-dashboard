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
test('direction correction retains the price, compares matches and restores the selected result',async()=>{
  const p=chart();
  await p.say('did price close above 13 over ten candles?',/2 of 10 matched/);
  await p.say('next price match',/Match 2 of 2/);
  await p.say('no, I meant below',/8 of 10 matched.*close below 13.*Previously checked close above 13/s);
  await p.say('which matches changed?',/8 added, 2 lost, 0 shared/);
  await p.say('first lost match',/Candle 1.*close above 13.*matched.*close below 13.*did not match/s);
  await p.say('next lost match',/Candle 2/);
  await p.say('undo price correction',/Restored close above 13/);
  await p.say('box that match',/candle 2 after|Saved xau 1h scan.*candle 2/s);
  await p.ask('cancel preview');
});
test('spoken replacement, switching between closes and crossings, and choosing a new branch',async()=>{
  const p=chart();
  await p.ask('did price close above 13 over ten candles?');
  await p.say('actually, I meant a cross',/1 of 10 matched.*cross above 13/);
  await p.say('no, below',/cross below 13/);
  await p.say('I meant twelve point five',/cross below 12.5/);
  await p.say('undo price correction',/Restored cross below 13/);
  await p.say('redo price correction',/Restored cross below 12.5/);
  await p.ask('undo price correction');
  await p.say('I meant a touch',/touch 13/);
  await p.say('redo price correction',/No price correction/);
  await p.say('I meant a cross',/Above or below/);
  await p.say('what did you check?',/touch 13/);
});
test('a missing transition cannot become a lost match',async()=>{
  const p=chart();
  for(const b of p.bars.slice(-11))b.time+=3600;
  await p.ask('did it close above 13 over ten candles?');
  await p.ask('I meant cross above');
  await p.say('which matches changed?',/0 added, 1 lost.*Excluded 1 missing transition/s);
  await p.say('first lost match',/Candle 2/);
});
test('adjust one band edge without changing the other and reject stale selections',async()=>{
  const p=chart();
  await p.ask('check the zone 14 to 12 over ten candles');
  await p.say('no, I meant the lower edge is eleven',/Band 11 to 14/);
  await p.say('compare the last two zone checks',/8 added, 0 lost, 2 shared/);
  await p.say('change the top to 10',/kept the previous check/);
  const old=tasks.planContext('first added match',p.env);
  await p.say('undo zone correction',/Restored range overlap with 12 to 14/);
  assert.equal((await tasks.run(old,p.env)).ok,false);
  p.bars.at(-2).high++;
  await p.say('redo zone correction',/saved candles changed/);
  assert.equal(p.layers.length,0);
});
