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
async function bandPage(gap=false){
  const p=chart();
  const rows=p.bars.slice(-11);
  for(const [i,c] of [10,12,13,16,10,15,12,14,10,9].entries()){
    Object.assign(rows[i],{open:c,low:c-1,high:c+1,close:c});
  }
  if(gap)for(const b of rows.slice(6))b.time+=3600;
  await p.ask('scan for breakouts');
  return p;
}
test('separate grouped overlaps, boundary closes and jumps without assuming an intrabar path',async()=>{
  const p=await bandPage();
  await p.say('did price enter the zone from 12 to 14, and where did it close?',/5 of 10 candle ranges overlapped.*4 closed inside.*2 observed visits.*Visit 1.*candle 2.*candle 3.*Last close 13.*fully outside range was above.*1 jump/s);
  await p.say('longest visit',/Visit 2 of 2.*Last close 14 was on the boundary/s);
  await p.say('compare visits two and one',/Visit 2 lasted 1 more completed candle/);
  await p.say('next visit',/kept your position/);
  await p.say('box that visit including the exit?',/candles 6 to 9.*No drawing was queued/s);
  await p.say('draw a channel across that visit',/candles 6 to 8/);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,1);
});
test('time gaps split consecutive ranges and prevent drawing an inferred exit',async()=>{
  const p=await bandPage(true);
  await p.say('check the zone 14 to 12',/Band 12 to 14.*3 observed visits.*Missing intervals/s);
  await p.say('show visit two',/Visit 2 of 3.*Continuity is unknown/s);
  await p.say('box that visit including the exit',/exit needs a consecutive candle/);
  await p.say('longest visit',/Visit 1 of 3.*tied for longest/s);
});
test('revised inputs retire the old selection and stale preview requests fail',async()=>{
  const p=await bandPage();
  await p.ask('check the price band 12 to 14');
  const old=tasks.planContext('box that visit',p.env);
  await p.say('what about 27,300.50 to 27,310?',/Band 27300.5 to 27310.*0 observed visits/s);
  assert.equal((await tasks.run(old,p.env)).ok,false);
  await p.say('check the zone 12 to 12',/two different positive prices/);
  assert.equal(p.layers.length,0);
});
test('saved scope excludes later closes until explicitly updated and respects corrections',async()=>{
  const p=await bandPage();
  p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600});
  await p.say('did it close between 590 and 610?',/0 of 10.*Later closes excluded/s);
  await p.ask('what changed since you checked?');
  await p.say('did it close between 590 and 610 in the new candles?',/1 of 1.*Latest saved update only/s);
  await p.say('use the whole scan',/1 of 11/);
  p.bars.at(-2).high++;
  await p.say('first zone visit',/saved candles changed/);
});
