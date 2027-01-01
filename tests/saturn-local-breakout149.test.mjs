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
async function breaks(){
  const p=await marked();
  p.close({high:14,low:9,close:12});
  p.close({high:14,low:9,close:13});
  p.close({high:12,low:6,close:11});
  p.close({high:10,low:3,close:4});
  p.close({high:14,low:8,close:12});
  await p.say('what happened after marker plus three over ten candles',/5 of 10/);
  return p;
}
test('a boundary close ends a run and the next opposite close is distinguished from a return',async()=>{
  const p=await breaks();
  await p.say('show breakouts',/3 observed breakout runs/);
  await p.say('did it hold?',/Breakout 1 above 11.*2 outside closes.*boundary on candle 3/s);
  await p.say('next downside breakout',/Breakout 2 below 7.*opposite edge on candle 5/s);
  await p.say('box that breakout including the return',/No confirmed return/);
  await p.say('next breakout',/Breakout 3.*Still outside/s);
  await p.say('next breakout',/kept your position/);
  await p.say('what ended it?',/Breakout 3/);
  await p.say('which candles only wicked outside?',/candle 3.*both sides/s);
});
test('strongest and longest can differ and a pair comparison leaves drawing focus intact',async()=>{
  const p=await breaks();
  await p.say('strongest breakout',/Breakout 2.*Furthest close 4/s);
  await p.say('longest breakout',/Breakout 1/);
  await p.say('compare breakouts one and two',/Breakout 1 had more.*Breakout 2 closed further/s);
  await p.say('box that breakout including the return',/Preview.*candles 1 to 3.*breakout 1 including return/s);
  await p.say('use a channel instead',/candles 1 to 3/);
  assert.equal(p.layers.length,3);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,4);
});
test('gaps split same-side closes and ties are disclosed',async()=>{
  const p=await marked();
  p.close({high:14,low:9,close:12});
  p.bars.at(-1).time+=3600;
  p.close({high:14,low:9,close:12});
  await p.ask('what happened after marker three');
  await p.say('longest breakout',/gap interrupts.*Tied runs 1, 2/s);
  await p.say('next breakout',/actual start is unknown/);
  await p.say('previous breakout',/Breakout 1/);
  await p.say('box that breakout including the return',/No confirmed return/);
});
test('forming prices and later closes cannot silently replace the selected evidence',async()=>{
  const p=await breaks();
  p.bars.at(-1).high=500;
  await p.say('show breakout three',/Still outside/);
  p.close({close:10});
  await p.say('how far did it go?',/Still outside.*Later candles/s);
  p.bars.at(-3).high++;
  await p.say('box that breakout',/candles after this marker changed/);
  assert.equal(p.layers.length,3);
});
