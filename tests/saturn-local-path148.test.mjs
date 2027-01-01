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
test('path uses only completed bars after the signed marker and detects return after a closing break',async()=>{
  const p=await marked();
  p.close({low:9,high:14,close:12});
  p.close({low:6,high:13,close:10});
  p.bars.at(-1).high=500;
  await p.say('what happened after marker plus three over five candles?',/Marker \+3.*High 14.*low 6.*high came first.*2 of 5/s);
  await p.say('did it break the marker range?',/First close above.*First close back inside/s);
  await p.say('did it touch the marker close?',/First range containing.*First equal close/s);
  await p.say('first candle in the move',/Candle 1 of 2.*change 2/);
  await p.say('next candle after it',/Candle 2 of 2.*change 0/);
  await p.say('next candle after it',/kept your position/);
  await p.say('previous candle after it',/Candle 1 of 2/);
  assert.equal(p.layers.length,3);
});
test('empty and partial paths stay anchored until refresh',async()=>{
  const p=await marked();
  await p.say('what happened after marker 3?',/No later completed candle/);
  p.close({high:13,low:6});
  await p.say('which came first?',/refresh the marker move/);
  await p.say('refresh the marker move',/same candle.*order inside it is unknown/);
  await p.say('which side broke first?',/No close outside.*both sides, order unknown/s);
  p.close();
  await p.say('which came first?',/1 of 10.*Later candles/s);
  await p.say('what about two candles?',/2 of 2/);
  p.bars.at(-2).high=15;
  await p.say('which came first?',/candles after this marker changed/);
});
test('equal windows disclose truncation and overlap without losing the selected marker',async()=>{
  const p=await marked();
  await p.say('explain marker plus two',/Marker \+2/);
  await p.say('compare moves after markers one and three over four candles',/at least one later/);
  p.close();p.close();
  await p.say('compare moves after markers one and two over five candles',/Compared 3 of 5.*shorter history.*share candles/s);
  await p.say('what happened after that marker over five candles?',/Marker \+2.*3 of 5/s);
  await p.say('what happened after marker minus three?',/sign does not match/);
  await p.say('what about 101 candles?',/1 to 100/);
});
test('gap warnings, stale selections and non-increasing candle times',async()=>{
  const p=await marked();
  p.bars.at(-1).time+=3600;
  p.close();
  await p.say('what happened after marker three',/Gaps in recorded candles/);
  const queued=tasks.setupReviewTurn('which came first',p.env);
  await p.say('first marker',/Marker \+1/);
  assert.match((await tasks.run(queued,p.env)).text,/changed or expired/);
  p.bars.at(-1).time=p.bars.at(-2).time;
  await p.say('what happened after marker three',/sequence after this marker is unavailable/);
});
