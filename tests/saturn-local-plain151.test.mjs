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
test('numeric price checks start on a plain chart and reuse the same condition at a new horizon',async()=>{
  const p=chart();
  await p.say('did price close above 13 over the last ten completed candles?',/xau 1h.*last 10 completed.*2 of 10 matched/s);
  await p.say('what about the last five bars?',/last 5 completed.*0 of 5 matched/s);
  await p.say('what about 9?',/5 of 5 matched/);
  await p.say('box that match',/Preview.*candle 1/s);
  assert.equal(p.layers.length,0);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,1);
});
test('draw a zone directly, retain the actual typed edges, and keep questions read-only',async()=>{
  const p=chart();
  await p.say('draw a price zone from 12 to 14?',/last 20 completed.*Fixed band 12 to 14.*No drawing was queued/s);
  await p.say('shade the band 12 to 14 across the last ten candles',/last 10 completed.*Fixed band 12 to 14/s);
  await p.say('set the upper edge to 13.5',/Fixed band 12 to 13.5/);
  await p.say('undo preview edit',/Fixed band 12 to 14/);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,1);
  await p.say('first visit',/Visit 1 of 1/);
});
test('price check works without prior history but excludes the first unsupported crossing',async()=>{
  const p=chart();
  p.bars.splice(0,p.bars.length-11);
  await p.say('did price cross above 13 in the last 10 bars?',/0 of 9 matched.*missing prior closes/s);
  await p.say('did it close above 13?',/2 of 10 matched/);
  await p.say('did it touch 13 in the last 201 candles?',/1 to 200/);
  await p.say('check the zone 10 to 15 over 11 candles',/need 11 completed/);
});
test('new candles and rolling refresh use different windows, never the forming candle',async()=>{
  const p=chart();
  await p.say('check the zone from 590 to 610 over five candles',/0 of 5 candle ranges/);
  await p.say('any new visits?',/No new completed/);
  p.bars.push({time:p.bars.at(-1).time+3600,open:10,high:11,low:9,close:10});
  await p.say('any new visits?',/1 of 1 candle ranges.*Latest saved update/s);
  await p.say('use the whole scan',/1 of 6 candle ranges/);
  await p.say('refresh the zone check',/last 5 completed.*1 of 5 candle ranges/s);
  p.state.activeChart=2;
  await p.say('first visit',/chart changed/);
});
test('historical corrections and queued panel changes invalidate price selection',async()=>{
  const p=chart();
  const scan=tasks.planContext('check the band 11 to 15',p.env);
  p.state.activeChart=2;
  assert.equal((await tasks.run(scan,p.env)).ok,false);
  await p.ask('did it close above 13?');
  p.bars.at(-10).high++;
  await p.say('any new matches?',/sample changed/);
  assert.equal(p.layers.length,0);
});
