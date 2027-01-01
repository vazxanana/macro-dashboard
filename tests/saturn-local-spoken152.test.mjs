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
test('large spoken prices, hyphenated tens and fractional zeroes stay in the chart reading',async()=>{
  const p=chart();
  Object.assign(p.bars.at(-4),{high:27301,close:27300.1});
  await p.say('did price close above twenty-seven thousand three hundred point zero five over the last ten candles?',/1 of 10 matched.*27300.05/);
  await p.say('what about two seven three zero zero point one?',/0 of 10 matched.*27300.1/);
  await p.say('did it touch one million and twelve?',/0 of 10 matched.*1000012/);
  assert.equal(p.layers.length,0);
});
test('unclear single price accepts a follow-up with digits while keeping the requested window',async()=>{
  const p=chart();
  await p.say('did price close above twelve thirteen over the last ten bars?',/Which exact price/);
  await p.say('one three',/2 of 10 matched.*13/);
  await p.say('did price close at twelve twelve?',/Which exact price/);
  await p.say('cancel the correction',/correction cancelled/);
});
test('band boundaries with internal and use explicit separators, and incomplete sides are repaired',async()=>{
  const p=chart();
  await p.say('check the zone one hundred and twenty',/repeat both prices/);
  await p.say('check the zone from one hundred and twenty to one hundred and fifty',/Band 120 to 150/);
  await p.say('check the band from twelve to fourteen fifteen',/heard 12.*second price/);
  await p.say('i meant fourteen',/Band 12 to 14/);
  assert.equal(p.layers.length,0);
});
test('spoken preview edits preserve question-only intent and do not approve the old draft',async()=>{
  const p=chart();
  await p.say('draw a zone from twelve to fourteen?',/No drawing was queued/);
  await p.say('draw a zone from twelve to fourteen',/Fixed band 12 to 14/);
  const old=tasks.planContext('approve drawing',p.env);
  await p.say('set the upper edge to thirteen point five',/Fixed band 12 to 13.5/);
  assert.equal((await tasks.run(old,p.env)).ok,false);
  await p.say('set the top to twelve thirteen?',/unchanged/);
  await p.say('set the top to twelve thirteen',/Preview cancelled/);
  assert.equal(p.layers.length,0);
});
test('queued corrections cannot cross a panel change, expiry or a competing request',async()=>{
  for(const action of ['panel','expiry','new']){
    const p=chart();
    await p.say('did it touch twenty twenty?',/Which exact price/);
    const answer=tasks.planContext('thirteen',p.env);
    if(action==='panel')p.state.activeChart=2;
    if(action==='expiry')p.setNow(61000);
    if(action==='new')await p.ask('scan for breakouts');
    assert.equal((await tasks.run(answer,p.env)).ok,false);
    assert.equal(p.layers.length,0);
  }
});
